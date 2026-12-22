import {loadConfig, runService} from "@animan/service-kit";
import {buildApp} from "./app";
import {createSources} from "./sources";
import {createDatabase} from "./storage/database";

const config = loadConfig(4002);
const db = createDatabase(config.databaseUrl);
const app = buildApp({
    sources: createSources(db),
    serviceToken: config.serviceToken,
    onClose: () => db.$disconnect(),
    logger: true,
});

await runService(app, config);
