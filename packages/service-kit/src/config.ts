export type ServiceConfig = {databaseUrl: string; serviceToken: string; host: string; port: number};

function required(env: NodeJS.ProcessEnv, name: string): string {
    const value = env[name]?.trim();

    if (!value) {
        throw new Error(`Не задано змінну оточення ${name}`);
    }

    return value;
}

export function loadConfig(defaultPort: number, env: NodeJS.ProcessEnv = process.env): ServiceConfig {
    const port = Number(env.PORT || defaultPort);

    if (!Number.isInteger(port) || port < 0 || port > 65535) {
        throw new Error("PORT має бути цілим числом від 0 до 65535");
    }

    return {
        databaseUrl: required(env, "DATABASE_URL"),
        serviceToken: required(env, "SERVICE_TOKEN"),
        // Назовні сервіс не відкривається, доки це не вказано явно (наприклад, у контейнері).
        host: env.HOST?.trim() || "127.0.0.1",
        port,
    };
}
