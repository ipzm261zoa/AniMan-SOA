import {SERVICE_TOKEN_HEADER} from "@animan/contracts";

const DEFAULT_TIMEOUT_MS = 3000;

/// Сервіс не відповів, відповів помилкою або не налаштований.
export class ServiceError extends Error {
    constructor(
        readonly service: string,
        message: string,
        readonly status?: number,
        options?: ErrorOptions,
    ) {
        super(`${service}: ${message}`, options);
        this.name = "ServiceError";
    }
}

export type ServiceClientConfig = {
    name: string;
    url: string | undefined;
    token: string | undefined;
    timeoutMs?: number;
};

export type ServiceClient = {
    request<T>(method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", path: string, body?: unknown): Promise<T>;
};

/// Спільна основа HTTP-клієнтів: адреса, внутрішній токен, тайм-аут і єдиний тип помилки.
/// Налаштування читаються під час запиту, щоб збірка не вимагала змінних оточення.
export function createServiceClient(getConfig: () => ServiceClientConfig): ServiceClient {
    return {
        async request<T>(method: string, path: string, body?: unknown): Promise<T> {
            const {name, url, token, timeoutMs = DEFAULT_TIMEOUT_MS} = getConfig();

            if (!url || !token) {
                throw new ServiceError(name, "не задано адресу або токен");
            }

            let response: Response;

            try {
                response = await fetch(new URL(path, url), {
                    method,
                    cache: "no-store",
                    headers: {
                        [SERVICE_TOKEN_HEADER]: token,
                        ...(body === undefined ? {} : {"content-type": "application/json"}),
                    },
                    body: body === undefined ? undefined : JSON.stringify(body),
                    signal: AbortSignal.timeout(timeoutMs),
                });
            } catch (error) {
                throw new ServiceError(name, "сервіс недоступний", undefined, {cause: error});
            }

            if (!response.ok) {
                throw new ServiceError(name, `відповідь ${response.status}`, response.status);
            }

            if (response.status === 204) {
                return undefined as T;
            }

            try {
                return (await response.json()) as T;
            } catch (error) {
                throw new ServiceError(name, "некоректна відповідь", response.status, {cause: error});
            }
        },
    };
}
