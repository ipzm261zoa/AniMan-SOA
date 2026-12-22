import {createHash, timingSafeEqual} from "node:crypto";
import {SERVICE_TOKEN_HEADER} from "@animan/contracts";
import Fastify, {type FastifyInstance} from "fastify";

function sameToken(received: unknown, expected: string): boolean {
    if (typeof received !== "string") {
        return false;
    }

    const digest = (value: string) => createHash("sha256").update(value).digest();

    return timingSafeEqual(digest(received), digest(expected));
}

/// Застосунок сервісу: перевірка стану без токена, решта маршрутів під /v1 лише з токеном,
/// внутрішні помилки йдуть у журнал, а не у відповідь.
export function createServiceApp(options: {
    name: string;
    serviceToken: string;
    routes: (api: FastifyInstance) => void;
    onClose: () => Promise<void>;
    logger?: boolean;
}): FastifyInstance {
    const app = Fastify({logger: options.logger ?? false});

    app.setErrorHandler((error: Error & {statusCode?: number}, request, reply) => {
        const status = error.statusCode ?? 500;

        if (status >= 500) {
            request.log.error(error);
        }

        return reply.status(status).send({error: status >= 500 ? "Внутрішня помилка сервісу" : error.message});
    });

    app.get("/health", async () => ({status: "ok", service: options.name}));

    app.register(
        async (api) => {
            api.addHook("onRequest", async (request, reply) => {
                if (!sameToken(request.headers[SERVICE_TOKEN_HEADER], options.serviceToken)) {
                    return reply.status(401).send({error: "Невірний токен сервісу"});
                }
            });

            options.routes(api);
        },
        {prefix: "/v1"},
    );

    app.addHook("onClose", options.onClose);

    return app;
}
