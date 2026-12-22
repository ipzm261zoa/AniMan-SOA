import {MAX_EVENT_RECIPIENTS, SERVICE_TOKEN_HEADER} from "@animan/contracts";
import {loadConfig} from "@animan/service-kit";
import {beforeEach, describe, expect, it} from "vitest";
import {buildApp} from "../src/app";
import {createMemoryRepository} from "./memoryRepository";

const TOKEN = "test-token";
let repository = createMemoryRepository();
let app = buildApp({repository, serviceToken: TOKEN});

beforeEach(() => {
    repository = createMemoryRepository();
    app = buildApp({repository, serviceToken: TOKEN});
});

async function call(method: "GET" | "POST" | "PATCH" | "DELETE", url: string, payload?: object) {
    const response = await app.inject({method, url, payload, headers: {[SERVICE_TOKEN_HEADER]: TOKEN}});

    return {status: response.statusCode, body: response.body ? response.json() : null};
}

const announce = (recipientIds: string[], title = "Новини") =>
    call("POST", "/v1/events/announcement", {recipientIds, title, body: "Текст"});

const reply = (overrides: object = {}) =>
    call("POST", "/v1/events/comment-reply", {
        recipientId: "u1",
        actor: {id: "u2", nickname: "Naruto"},
        commentId: 7,
        targetType: "ANIME",
        targetId: 139,
        content: "Згоден",
        ...overrides,
    });

const episode = (recipientIds: string[], number = 5) =>
    call("POST", "/v1/events/new-episode", {recipientIds, animeId: 139, animeTitle: "Наруто", episode: number});

describe("доступ", () => {
    it("перевірка стану працює без токена", async () => {
        const response = await app.inject({method: "GET", url: "/health"});
        expect(response.json()).toEqual({status: "ok", service: "notification-service"});
    });

    it.each([undefined, "wrong-token"])("відхиляє запит із токеном %s", async (token) => {
        const response = await app.inject({
            method: "GET",
            url: "/v1/users/u1/notifications",
            headers: token ? {[SERVICE_TOKEN_HEADER]: token} : {},
        });
        expect(response.statusCode).toBe(401);
    });
});

describe("читання", () => {
    it("ділить список на сторінки за курсором, від нових до старих", async () => {
        for (let index = 0; index < 21; index++) {
            await announce(["u1"], `№${index}`);
        }

        const first = await call("GET", "/v1/users/u1/notifications");
        expect(first.body.items).toHaveLength(20);
        expect(first.body.hasMore).toBe(true);
        expect(first.body.items[0].title).toBe("№20");

        const second = await call("GET", `/v1/users/u1/notifications?cursorId=${first.body.items.at(-1).id}`);
        expect(second.body.items.map((item: {title: string}) => item.title)).toEqual(["№0"]);
        expect(second.body.hasMore).toBe(false);
    });

    it("фільтрує за вкладкою і рахує непрочитані", async () => {
        await reply();
        await episode(["u1"]);
        await announce(["u1"]);

        const list = await call("GET", "/v1/users/u1/notifications?tab=reply");
        expect(list.body.items.map((item: {type: string}) => item.type)).toEqual(["COMMENT_REPLY"]);
        expect((await call("GET", "/v1/users/u1/notifications/counts")).body).toEqual({all: 3, episode: 1, reply: 1, system: 1});
    });

    it("відхиляє невідому вкладку", async () => {
        expect((await call("GET", "/v1/users/u1/notifications?tab=other")).status).toBe(400);
    });
});

describe("зміни", () => {
    it("не дає змінити або видалити чуже сповіщення", async () => {
        await announce(["u1"]);
        const id = repository.rows[0].id;

        await call("PATCH", `/v1/users/u2/notifications/${id}`, {isRead: true});
        await call("DELETE", `/v1/users/u2/notifications/${id}`);
        expect(repository.rows).toMatchObject([{id, isRead: false}]);
    });

    it("позначає прочитаним і повертає в непрочитані", async () => {
        await announce(["u1"]);
        const id = repository.rows[0].id;

        expect((await call("PATCH", `/v1/users/u1/notifications/${id}`, {isRead: true})).status).toBe(204);
        expect(repository.rows[0].isRead).toBe(true);
        await call("PATCH", `/v1/users/u1/notifications/${id}`, {isRead: false});
        expect(repository.rows[0].isRead).toBe(false);
    });

    it("масові дії стосуються лише одного користувача", async () => {
        await announce(["u1", "u2"]);
        await call("POST", "/v1/users/u1/notifications/read-all");
        expect(repository.rows.map((row) => row.isRead)).toEqual([true, false]);

        await call("DELETE", "/v1/users/u1/notifications");
        expect(repository.rows.map((row) => row.userId)).toEqual(["u2"]);
    });
});

describe("події", () => {
    it("відповідь на коментар зберігає автора і скорочує довгий текст", async () => {
        expect(await reply({content: ` ${"а".repeat(130)} `})).toEqual({status: 201, body: {created: 1}});
        expect(repository.rows[0]).toMatchObject({userId: "u1", actorId: "u2", commentId: 7, title: "Naruto", body: `${"а".repeat(120)}…`});
    });

    it("відповідь самому собі не створює сповіщення", async () => {
        expect((await reply({recipientId: "u2"})).body).toEqual({created: 0});
        expect(repository.rows).toHaveLength(0);
    });

    it("повторна подія про епізод не дублює сповіщення", async () => {
        expect((await episode(["u1", "u1"])).body).toEqual({created: 1});
        expect((await episode(["u1", "u2"])).body).toEqual({created: 1});
        expect((await episode(["u1"], 6)).body).toEqual({created: 1});
        expect(repository.rows.map((row) => [row.userId, row.body])).toEqual([["u1", "Епізод 5"], ["u2", "Епізод 5"], ["u1", "Епізод 6"]]);
    });

    it("порожній список отримувачів допустимий, завеликий відхиляється", async () => {
        expect((await announce([])).body).toEqual({created: 0});
        expect((await announce(Array.from({length: MAX_EVENT_RECIPIENTS + 1}, (_, index) => `u${index}`))).status).toBe(400);
    });

    it("відхиляє неповну подію", async () => {
        expect((await call("POST", "/v1/events/comment-reply", {recipientId: "u1"})).status).toBe(400);
    });
});

describe("збої і налаштування", () => {
    it("не розкриває подробиць внутрішньої помилки", async () => {
        repository.countUnreadByType = async () => {
            throw new Error("password=secret");
        };
        expect(await call("GET", "/v1/users/u1/notifications/counts")).toEqual({status: 500, body: {error: "Внутрішня помилка сервісу"}});
    });

    it("не стартує без обов'язкових змінних", () => {
        expect(() => loadConfig(4001, {DATABASE_URL: "x"})).toThrow("SERVICE_TOKEN");
        expect(() => loadConfig(4001, {SERVICE_TOKEN: "x"})).toThrow("DATABASE_URL");
        expect(loadConfig(4001, {DATABASE_URL: "x", SERVICE_TOKEN: "y"})).toMatchObject({host: "127.0.0.1", port: 4001});
    });
});
