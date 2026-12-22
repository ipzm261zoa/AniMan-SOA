export const NOTIFICATIONS_PAGE_SIZE = 20;

/// Скільки отримувачів вміщує одна подія. Більші розсилки ядро ділить на частини.
export const MAX_EVENT_RECIPIENTS = 1000;

export type NotificationType =
    | "FRIEND_REQUEST"
    | "FRIEND_ACCEPTED"
    | "FRIEND_REJECTED"
    | "ANIME_NEW_EPISODE"
    | "ANIME_ADDED"
    | "COMMENT_REPLY"
    | "SYSTEM";

export type NotificationTargetType = "ANIME" | "MANGA" | "PEOPLE" | "CHARACTER";

export type NotificationTab = "all" | "episode" | "reply" | "system";

const TAB_TYPES: Record<Exclude<NotificationTab, "all">, NotificationType[]> = {
    episode: ["ANIME_NEW_EPISODE"],
    reply: ["COMMENT_REPLY"],
    system: ["SYSTEM", "ANIME_ADDED"],
};

// Типи для where-фільтра. null = без фільтра (вкладка «Усі»).
export function tabTypes(tab: NotificationTab): NotificationType[] | null {
    return tab === "all" ? null : TAB_TYPES[tab];
}

export function isNotificationTab(value: unknown): value is NotificationTab {
    return value === "all" || value === "episode" || value === "reply" || value === "system";
}

export function typeToTab(type: NotificationType): Exclude<NotificationTab, "all"> {
    if (type === "ANIME_NEW_EPISODE") {
        return "episode";
    }

    if (type === "COMMENT_REPLY") {
        return "reply";
    }

    return "system";
}

/// Сповіщення у вигляді, який віддає сервіс: лише власні дані, без даних ядра.
export type NotificationRecord = {
    id: number;
    type: NotificationType;
    title: string | null;
    body: string | null;
    targetType: NotificationTargetType | null;
    targetId: number | null;
    actorId: string | null;
    isRead: boolean;
    createdAt: string;
};

export type NotificationPage = {items: NotificationRecord[]; hasMore: boolean};

export type NotificationCounts = {all: number; episode: number; reply: number; system: number};

/// Події, які ядро надсилає сервісу.
export type CommentReplyEvent = {
    recipientId: string;
    actor: {id: string; nickname: string};
    commentId: number;
    targetType: NotificationTargetType;
    targetId: number;
    content: string;
};

export type NewEpisodeEvent = {
    recipientIds: string[];
    animeId: number;
    animeTitle: string;
    episode: number;
};

export type AnnouncementEvent = {recipientIds: string[]; title: string; body: string};

export type EventResult = {created: number};
