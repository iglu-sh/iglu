/**
 * This file sets up the test environment and is run before every test
 * */
import Logger from "../../shared/logger/Logger";
import { Configuration } from "../../shared/utils/cache/Configuration";
import { setupDatabase } from "./daos/utils";

Logger.setJsonLogging(false);
Logger.setPrefix("Test");
Logger.setLogLevel("WARN");

new Configuration({
    database: {
        database_type: "sqlite",
        database_file_location: ":memory:",
        user: "",
        host: "",
        password: "",
        port: 0,
        name: "",
    },
    logger: {
        logging_format: "pretty",
        log_level: "warn",
        logging_prefix: "Test",
        logging_prefix_color: "blue",
        should_log_requests: true,
    },
    server: {
        hostname: "https://iglu.example.com",
        hashing_secret: "something_secure",
        interface: "0.0.0.0",
        port: 80,
        enable_rest: true,
        enable_info: true,
        enable_deployments: true,
        use_reverse_proxy: true,
        trusted_proxies: ["1.2.3.4/32"],
        encryption: {
            secret: "NaPGjYm1acs6B1dLBURbIa6H4HZffZB1XneHpizBYCKgsKbsMgXMBmS/zt/lQ8HB",
        },
        observability: {
            skywalking: {
                enabled: false,
                service_instance: "iglu-cache-1",
                service_name: "iglu-cache",
                secure: false,
                collector_address: "",
                authorization: "",
            },
        },
    },
    storage: {
        storage_type: "fs",
        binary_storage_directory: "/tmp/iglu",
    },
    config: {
        reconcile: {
            mode: "off",
        },
    },
    tenants: {},
    api_keys: {},
    public_keys: {},
    deployment_keys: {},
    keypairs: {},
});
await setupDatabase("SQLite");
