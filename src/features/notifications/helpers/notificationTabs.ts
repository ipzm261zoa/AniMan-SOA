import type {NotificationType} from "@/generated/prisma/client";

export type NotificationTab = "all" | "episode" | "reply" | "system";

export const NOTIFICATION_TABS: {key: NotificationTab; label: string}[] = [
    {key: "all", label: "Усі"},
    {key: "episode", label: "Епізоди"},
    {key: "reply", label: "Відповіді"},
    {key: "system", label: "Системні"},
];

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
