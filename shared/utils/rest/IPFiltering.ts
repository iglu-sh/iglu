import type { NextFunction, Request, Response } from "express";
import z from "zod";
import { Access_Rules, Tenants } from "../../db";
import { Logger } from "../../logger";
import { Configuration } from "../cache";
import { cidr_to_range, convert_IP_to_number } from "../ip";
import MakeRestResponse from "./MakeResponse";

export default () => async (req: Request, res: Response, next: NextFunction) => {
    // Get the IP address, if there is no IP deny
    var ip = req.socket?.remoteAddress;

    // TODO: Check if this actually works behind a reverse proxy.
    // Check if the req.socket.remoteAddress is a trusted proxy if it is configured
    const trusted_proxy_ranges = Configuration.getConfig().server.trusted_proxies;
    if (trusted_proxy_ranges.length === 0 && Configuration.getConfig().server.use_reverse_proxy) {
        Logger.warn(`No trusted proxies configured, falling back to pure TCP Peer Address.`);
    }
    if (trusted_proxy_ranges.length > 0 && Configuration.getConfig().server.use_reverse_proxy) {
        let ip_in_x_forwarded_for = req.headers["x-forwarded-for"];
        if (!ip_in_x_forwarded_for) {
            Logger.warn(
                "Received request in reverse proxy mode but x-forwarded-for was not set. Discarding this request as I cannot reliably determine the IP Address of this request.",
            );
            return res.status(403).json(
                MakeRestResponse(403, "Access Forbidden", true, {
                    error_details: "You are not allowed to access this cache",
                }),
            );
        }
        const peerAddress = req.socket?.remoteAddress;
        if (!peerAddress) {
            Logger.error(
                "Unable to determine peer address in IP Filtering Middleware: The Iglu Server was unable to determine if an incoming request was proxied through your reverse proxy and will reject this request",
            );
            return res.status(403).json(
                MakeRestResponse(403, "Access Forbidden", true, {
                    error_details: "You are not allowed to access this cache",
                }),
            );
        }

        let was_proxied_through_proxy: boolean = false;
        const ip_as_number = convert_IP_to_number(peerAddress);
        for (const range of trusted_proxy_ranges) {
            const { range_start, range_end } = cidr_to_range(range);
            if (range_start <= ip_as_number && ip_as_number <= range_end) {
                was_proxied_through_proxy = true;
                break;
            }
        }

        if (!was_proxied_through_proxy) {
            Logger.error(`Received request from untrusted proxy. Address: ${peerAddress}`);
            return res.status(403).json(
                MakeRestResponse(403, "Access Forbidden", true, {
                    error_details: "You are not allowed to access this cache",
                }),
            );
        }

        // Make sure we only pass a string to the next part
        if (Array.isArray(ip_in_x_forwarded_for)) {
            ip_in_x_forwarded_for = ip_in_x_forwarded_for.join(",");
        }

        if (ip_in_x_forwarded_for) {
            // an x-forwarded-for header is usually a comma-seperated list of IPs:
            // client, proxy1, proxy2, ..., proxyN
            // This means we need to check up the chain if we trust **all** proxies in the chain.
            const split_ip = ip_in_x_forwarded_for.split(",").map((x) => x.trim());

            if (!z.array(z.ipv4()).safeParse(split_ip).success) {
                Logger.debug(
                    `Received x-forwarded-for header that isn't a comma-seperated list of IPv4 addresses`,
                );
                return res.status(403).json(
                    MakeRestResponse(403, "Access Forbidden", true, {
                        error_details: "You are not allowed to access this cache",
                    }),
                );
            }

            if (!split_ip[0]) {
                Logger.debug(
                    "BUG: Iglu tried splitting an IP Address at , but didn't receive at least one Array element back.",
                );
                return res.status(403).json(
                    MakeRestResponse(403, "Access Forbidden", true, {
                        error_details: "You are not allowed to access this cache",
                    }),
                );
            }

            // If the length of the split array is 1, only the client IP is in there, the last proxy does not append their own IP to this chain as we can see that from socket.remoteAddress
            if (split_ip.length === 1) {
                ip = split_ip[0];
            }
            // If the request was proxied through more than 10 proxies we can be pretty certain that something fishy is going on
            else if (split_ip.length > 10) {
                Logger.debug(
                    `Received request that was proxied through more than 10 Proxies, dropping...`,
                );
                return res.status(403).json(
                    MakeRestResponse(403, "Access Forbidden", true, {
                        error_details: "You are not allowed to access this cache",
                    }),
                );
            } else {
                const client_ip = split_ip[0];
                // Remove first element from Array
                // FIXME: This is very inefficient but it works for now. We should find a way to do this with just one IP
                let all_ips_in_chain_trusted = true;
                for (const ip of split_ip.slice(1)) {
                    const ip_as_number = convert_IP_to_number(ip);
                    let ip_is_trusted = false;
                    for (const range of trusted_proxy_ranges) {
                        const { range_start, range_end } = cidr_to_range(range);
                        if (range_start <= ip_as_number && ip_as_number <= range_end) {
                            ip_is_trusted = true;
                            break;
                        }
                    }
                    if (!ip_is_trusted) {
                        all_ips_in_chain_trusted = false;
                        break;
                    }
                }

                if (!all_ips_in_chain_trusted) {
                    Logger.debug(
                        `Received request but not all proxies it was proxied through are trusted, dropping...`,
                    );
                    return res.status(403).json(
                        MakeRestResponse(403, "Access Forbidden", true, {
                            error_details: "You are not allowed to access this cache",
                        }),
                    );
                }

                ip = client_ip;
            }
        }
    }
    if (!ip || typeof ip !== "string") {
        Logger.warn(
            `Could not determine IP Address for request, consider configuring the x-forwarded-for header if you are using a reverse proxy`,
        );
        return res.status(403).json(
            MakeRestResponse(403, "Access Forbidden", true, {
                error_details: "You are not allowed to access this cache",
            }),
        );
    }

    const tenant_name = req.params.tenant;
    if (!tenant_name || typeof tenant_name !== "string") {
        Logger.debug(`IPFiltering: No rule applied to route without tenant`);
        return next();
    }

    const tenant = await new Tenants().getByName(tenant_name);
    if (tenant.length !== 1 || !tenant[0]) {
        Logger.debug(`IPFiltering: Tenant wasn't found, chaining to next middleware`);
        return next();
    }

    // Check the IP Rule
    try {
        const access_rules = await new Access_Rules().getByIP(ip, tenant[0].id);

        if (access_rules === null || access_rules.length === 0 || !access_rules[0]) {
            // If there's no rule, then we deny
            return res.status(403).json(
                MakeRestResponse(403, "Access Forbidden", true, {
                    error_details: "You are not allowed to access this cache",
                }),
            );
        }

        // The first rule is the one we are interested in as that is the one we are actually respecting
        if (access_rules[0].action === "drop") {
            return res.status(403).json(
                MakeRestResponse(403, "Access Forbidden", true, {
                    error_details: "You are not allowed to access this cache",
                }),
            );
        }
    } catch (e) {
        Logger.debug(
            `Caught error whilst retrieving Access Rules in IP Filtering Middleware (Malformed IP provided?) ${e}`,
        );
        return res.status(403).json(
            MakeRestResponse(403, "Access Forbidden", true, {
                error_details: "You are not allowed to access this cache",
            }),
        );
    }

    return next();
};
