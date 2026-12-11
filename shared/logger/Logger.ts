import * as fs from "node:fs";
import chalk, { Chalk, type ChalkInstance } from "chalk";

type LogLevel = "DEBUG" | "INFO" | "WARN" | "ERROR";
type JSONLog = {
    prefix: string;
    level: LogLevel;
    message: string;
    timestamp: string;
    calling_function: string;
};
export type AvailablePrefixColors =
    | "GRAY"
    | "GREEN"
    | "YELLOW"
    | "RED"
    | "BLUE"
    | "MAGENTA"
    | "CYAN"
    | "WHITE";

export default class Logger {
    private makeBiomeHappy: boolean = false;
    private static customChalk: typeof chalk = new Chalk({ level: 3 });
    private static logLevelMap: { [key: string]: number } = {
        DEBUG: 1,
        INFO: 2,
        WARN: 3,
        ERROR: 4,
    };
    private static prefixColors: { [key: string]: ChalkInstance } = {
        GRAY: Logger.customChalk.bgGray,
        GREEN: Logger.customChalk.bgGreen,
        YELLOW: Logger.customChalk.bgYellow,
        RED: Logger.customChalk.bgRed,
        BLUE: Logger.customChalk.bgBlue,
        MAGENTA: Logger.customChalk.bgMagenta,
        CYAN: Logger.customChalk.bgCyan,
        WHITE: Logger.customChalk.bgWhite,
    };

    private static should_log_requests: boolean = true;

    // If this is set to true, the logger will use environment variables to determine everything
    public static useEnvVars: boolean = !!(
        process.env.LOGGER_USE_ENV && process.env.LOGGER_USE_ENV === "true"
    );
    private static prefixText: string =
        Logger.useEnvVars && process.env.LOGGER_PREFIX ? process.env.LOGGER_PREFIX : "";
    private static prefix = Logger.useEnvVars
        ? (
              Logger.prefixColors[
                  process.env.LOGGER_USE_ENV && process.env.LOGGER_PREFIX_COLOR
                      ? process.env.LOGGER_PREFIX_COLOR
                      : "BLUE"
              ] as ChalkInstance
          )(Logger.prefixText)
        : "";
    private static logLevel: number =
        Logger.useEnvVars && process.env.LOG_LEVEL
            ? (Logger.logLevelMap[process.env.LOG_LEVEL] as number)
            : 1;
    private static jsonLogging: boolean =
        Logger.useEnvVars && process.env.LOGGER_JSON ? process.env.LOGGER_JSON === "true" : true;
    private static logLevelColorMap: { [key: string]: ChalkInstance } = {
        DEBUG: Logger.customChalk.bgGray,
        INFO: Logger.customChalk.bgGreen,
        WARN: Logger.customChalk.bgYellow,
        ERROR: Logger.customChalk.bgRed,
    };
    private static verbColorMap: { [key: string]: ChalkInstance } = {
        GET: Logger.customChalk.bgGreenBright,
        POST: Logger.customChalk.bgYellowBright,
        PUT: Logger.customChalk.bgCyanBright,
        PATCH: Logger.customChalk.bgMagentaBright,
        DELETE: Logger.customChalk.bgRedBright,
        HEAD: Logger.customChalk.bgBlackBright,
        OPTIONS: Logger.customChalk.bgCyanBright,
        WS: Logger.customChalk.bgCyan,
    };
    private static statusCodeColorMap: { [key: string]: ChalkInstance } = {
        "1xx": Logger.customChalk.gray,
        "2xx": Logger.customChalk.green,
        "3xx": Logger.customChalk.blue,
        "4xx": Logger.customChalk.yellow,
        "5xx": Logger.customChalk.red,
        default: Logger.customChalk.white,
    };

    public static logStream: ((data: string) => void) | undefined = process.env.LOGGER_LOG_FILE
        ? (data: string) => {
              fs.appendFileSync(`./${Logger.prefixText}.log`, data, undefined);
          }
        : undefined;
    public static setLogLevel(level: LogLevel) {
        if (!Logger.logLevelMap[level]) {
            throw new Error(`${chalk.bgRed("ERROR:")} Invalid log level: ${level}`);
        }
        Logger.logLevel = Logger.logLevelMap[level];
    }
    public static setJsonLogging(jsonLogging: boolean) {
        Logger.jsonLogging = jsonLogging;
    }
    public static setPrefix(prefix: string, color: AvailablePrefixColors = "BLUE") {
        if (!Logger.prefixColors[color]) {
            throw new Error(`${chalk.bgRed("ERROR:")} Invalid prefix color: ${color}`);
        }
        Logger.prefix = Logger.prefixColors[color](prefix);
        Logger.prefixText = prefix;
    }
    public static setLogFile() {
        Logger.logStream = (data: string) => {
            fs.appendFileSync(`./${Logger.prefixText}.log`, data, undefined);
        };
    }
    public static setShouldLogRequests(new_state: boolean) {
        Logger.should_log_requests = new_state;
    }
    static log(level: LogLevel, message: string) {
        if ((Logger.logLevelMap[level] as number) < Logger.logLevel) {
            return;
        }

        if (!Logger.logLevelMap[level] || !Logger.logLevelColorMap[level]) {
            throw new Error("panic(Logger): Invalid use of Logger.log (no such log level)");
        }

        // Fetches stack information about the line the log was called on
        const call_stack = new Error().stack?.split("\n") ?? [];
        let calling_function: string | undefined = call_stack[3]?.trim();

        if (!calling_function) {
            for (const stack_element of call_stack) {
                const trimmed_stack_element = stack_element.trim();
                // Skip elements that are irrelevant to us
                if (
                    trimmed_stack_element.startsWith("Error") ||
                    trimmed_stack_element.includes("Logger.ts")
                ) {
                    continue;
                }
                calling_function = trimmed_stack_element;
                break;
            }
            if (!calling_function) {
                calling_function = "(Unknown Function)";
            }
        }

        if (calling_function !== "(Unknown Function)") {
            calling_function = calling_function.split("(")[1] ?? calling_function;
            calling_function = calling_function.replace(")", "");
        }
        if (Logger.jsonLogging) {
            console.log(
                JSON.stringify({
                    prefix: Logger.prefixText,
                    level,
                    message,
                    timestamp: new Date().toISOString(),
                    calling_function: calling_function,
                } as JSONLog),
            );
            if (Logger.logStream) {
                Logger.logStream(
                    `${JSON.stringify({
                        prefix: Logger.prefixText,
                        level,
                        message,
                        timestamp: new Date().toISOString(),
                        calling_function: calling_function,
                    } as JSONLog)} "\n"`,
                );
            }
        } else {
            console.log(
                Logger.prefix,
                Logger.customChalk.grey(`${new Date().toISOString()}`),
                Logger.customChalk.grey(`${calling_function}: `),
                Logger.logLevelColorMap[level](`${level}`),
                message,
            );
            if (Logger.logStream) {
                Logger.logStream(
                    `${Logger.prefixText} ${new Date().toISOString()} [${level}] ${message}\n`,
                );
            }
        }
    }

    public static debug(message: string) {
        Logger.log("DEBUG", message);
    }
    public static info(message: string) {
        Logger.log("INFO", message);
    }
    public static warn(message: string) {
        Logger.log("WARN", message);
    }
    public static error(message: string) {
        Logger.log("ERROR", message);
    }
    static logRequest(endpoint: string, method: string) {
        if (!Logger.should_log_requests) return;
        if (Logger.jsonLogging) {
            Logger.log("DEBUG", `${method} ${endpoint}`);
        } else {
            if (!Logger.verbColorMap[method]) {
                throw new Error(
                    "panic(Logger): Invalid use of Logger.logRequest (no such log method)",
                );
            }

            console.log(
                Logger.customChalk.grey(`${new Date().toISOString()}`),
                `${Logger.verbColorMap[method](method)} `,
                endpoint,
            );
        }
    }
    static logResponse(endpoint: string, method: string, statusCode: number) {
        if (!Logger.should_log_requests) return;
        if (Logger.jsonLogging) {
            Logger.log("DEBUG", `${Logger.prefixText} ${method} ${endpoint} - ${statusCode}`);
        } else {
            if (!Logger.verbColorMap[method]) {
                throw new Error(
                    "panic(Logger): Invalid use of Logger.logRequest (no such log method)",
                );
            }
            const statusCodeGroup = Math.floor(statusCode / 100);
            const statusCodeColor = Logger.statusCodeColorMap[`${statusCodeGroup}xx`]
                ? Logger.statusCodeColorMap[`${statusCodeGroup}xx`]
                : Logger.statusCodeColorMap.default;
            if (!statusCodeColor) {
                throw new Error(
                    `panic(Logger): Invalid use of logResponse (no such Status Code Color)`,
                );
            }
            console.log(
                Logger.customChalk.grey(`${Logger.prefix} ${new Date().toISOString()}`),
                statusCodeColor(statusCode),
                `${Logger.verbColorMap[method](method)} `,
                endpoint,
            );
        }
    }
}
