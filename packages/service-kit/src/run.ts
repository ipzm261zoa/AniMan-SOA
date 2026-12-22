import type {FastifyInstance} from "fastify";
import type {ServiceConfig} from "./config";

export async function runService(app: FastifyInstance, config: Pick<ServiceConfig, "host" | "port">): Promise<void> {
    for (const signal of ["SIGINT", "SIGTERM"] as const) {
        process.once(signal, () => void app.close().then(() => process.exit(0)));
    }

    await app.listen({port: config.port, host: config.host});
}
