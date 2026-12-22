import {SERVICE_TOKEN_HEADER} from "@animan/contracts";
import {afterEach, describe, expect, it, vi} from "vitest";
import {createServiceClient, ServiceError} from "@/lib/services/serviceClient";
import {withServiceErrors} from "@/lib/services/serviceErrorResponse";

const config = {name: "test-service", url: "http://service.test", token: "secret"};
const client = createServiceClient(() => config);

function stubFetch(implementation: typeof fetch) {
    const mock = vi.fn(implementation);
    vi.stubGlobal("fetch", mock);

    return mock;
}

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe("createServiceClient", () => {
    it("додає токен і тіло запиту", async () => {
        const mock = stubFetch(async () => Response.json({created: 1}));

        await expect(client.request("POST", "/v1/events", {a: 1})).resolves.toEqual({created: 1});
        const [url, init] = mock.mock.calls[0];
        expect(String(url)).toBe("http://service.test/v1/events");
        expect(init).toMatchObject({
            method: "POST",
            body: '{"a":1}',
            headers: {[SERVICE_TOKEN_HEADER]: "secret", "content-type": "application/json"},
        });
    });

    it("відповідь 204 не має тіла", async () => {
        stubFetch(async () => new Response(null, {status: 204}));
        await expect(client.request("DELETE", "/v1/x")).resolves.toBeUndefined();
    });

    it("збій мережі і код помилки перетворює на ServiceError", async () => {
        stubFetch(async () => {
            throw new TypeError("fetch failed");
        });
        await expect(client.request("GET", "/v1/x")).rejects.toBeInstanceOf(ServiceError);

        stubFetch(async () => new Response("{}", {status: 500}));
        await expect(client.request("GET", "/v1/x")).rejects.toMatchObject({name: "ServiceError", status: 500});
    });

    it("перериває запит за тайм-аутом", async () => {
        stubFetch((_url, init) => new Promise((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
        }));
        const slow = createServiceClient(() => ({...config, timeoutMs: 10}));
        await expect(slow.request("GET", "/v1/x")).rejects.toBeInstanceOf(ServiceError);
    });

    it("без адреси або токена запит не надсилає", async () => {
        const mock = stubFetch(async () => Response.json({}));
        const empty = createServiceClient(() => ({...config, token: undefined}));
        await expect(empty.request("GET", "/v1/x")).rejects.toBeInstanceOf(ServiceError);
        expect(mock).not.toHaveBeenCalled();
    });
});

describe("withServiceErrors", () => {
    it("збій сервісу стає відповіддю 503, інші помилки не приховуються", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        const response = await withServiceErrors(async () => {
            throw new ServiceError("test-service", "сервіс недоступний");
        });
        expect(response.status).toBe(503);
        await expect(withServiceErrors(async () => {
            throw new Error("bug");
        })).rejects.toThrow("bug");
    });
});
