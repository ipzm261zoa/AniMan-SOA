import type {ContentType, NotificationType} from "@/generated/prisma/client";

export type NotificationIconKey = "episode" | "reply" | "system";

const ENTITY_PATH: Record<ContentType, string> = {
    ANIME: "anime",
    MANGA: "manga",
    CHARACTER: "character",
    PEOPLE: "people",
};

export type NotificationLike = {
    type: NotificationType;
    targetType: ContentType | null;
    targetId: number | null;
};

export function notificationIconKey(type: NotificationType): NotificationIconKey {
    switch (type) {
        case "ANIME_NEW_EPISODE":
            return "episode";
        case "COMMENT_REPLY":
            return "reply";
        default:
            return "system";
    }
}

export function notificationHref(notification: NotificationLike): string | null {
    if (!notification.targetType || !notification.targetId) {
        return null;
    }

    if (notification.type === "ANIME_NEW_EPISODE") {
        return `/anime/${notification.targetId}`;
    }

    if (notification.type === "COMMENT_REPLY") {
        return `/${ENTITY_PATH[notification.targetType]}/${notification.targetId}/comments`;
    }

    return null;
}
