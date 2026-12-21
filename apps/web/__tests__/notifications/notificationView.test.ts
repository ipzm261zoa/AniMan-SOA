import {describe, it, expect} from "vitest";
import {notificationHref, notificationIconKey} from "@/features/notifications/helpers/notificationView";

describe("notificationIconKey", () => {
    it("мапить тип у ключ іконки", () => {
        expect(notificationIconKey("ANIME_NEW_EPISODE")).toBe("episode");
        expect(notificationIconKey("COMMENT_REPLY")).toBe("reply");
        expect(notificationIconKey("SYSTEM")).toBe("system");
        expect(notificationIconKey("ANIME_ADDED")).toBe("system");
    });
});

describe("notificationHref", () => {
    it("епізод → сторінка аніме", () => {
        expect(notificationHref({type: "ANIME_NEW_EPISODE", targetType: "ANIME", targetId: 5})).toBe("/anime/5");
    });
    it("відповідь → коментарі сутності", () => {
        expect(notificationHref({type: "COMMENT_REPLY", targetType: "CHARACTER", targetId: 9})).toBe("/character/9/comments");
        expect(notificationHref({type: "COMMENT_REPLY", targetType: "PEOPLE", targetId: 3})).toBe("/people/3/comments");
    });
    it("системне / без цілі → null", () => {
        expect(notificationHref({type: "SYSTEM", targetType: null, targetId: null})).toBeNull();
    });
});
