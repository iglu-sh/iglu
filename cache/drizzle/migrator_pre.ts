import { writeFileSync } from "node:fs";
import { configuration } from "../lib/startup_modules/modules/configuration.module";
import { environment } from "../lib/startup_modules/modules/environment.module";

const current_environment = await environment.start({
    signal: new AbortController().signal,
    get: <T>(_module_name: string): T => {
        // Environment does not rely on any other module's output
        return undefined as T;
    },
});

const config = await configuration.start({
    signal: new AbortController().signal,
    get: <T>(_module_name: string): T => {
        // Environment does not rely on any other module's output
        return current_environment as T;
    },
});

const file_content = `
DB_HOST=${config.database.host}
DB_USER=${config.database.user}
DB_PASSWORD=${config.database.password}
DB_TYPE=${config.database.database_type}
DB_FILE_LOCATION=${config.database.database_file_location}
DB_PORT=${config.database.port}
DB_NAME=${config.database.name}
`;

writeFileSync("./.env", file_content);
