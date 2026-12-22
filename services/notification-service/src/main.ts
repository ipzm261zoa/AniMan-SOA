import {buildApp} from "./app";
import {loadConfig} from "./config";
import {createPrismaRepository} from "./repository";

const config = loadConfig();
const app = buildApp({
    repository: createPrismaRepository(config.databaseUrl),
    serviceToken: config.serviceToken,
    logger: true,
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => void app.close().then(() => process.exit(0)));
}

await app.listen({port: config.port, host: config.host});
