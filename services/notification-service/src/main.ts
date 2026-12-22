import {loadConfig, runService} from "@animan/service-kit";
import {buildApp} from "./app";
import {createPrismaRepository} from "./repository";

const config = loadConfig(4001);
const app = buildApp({
    repository: createPrismaRepository(config.databaseUrl),
    serviceToken: config.serviceToken,
    logger: true,
});

await runService(app, config);
