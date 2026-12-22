import type {
    AnnouncementEvent,
    CommentReplyEvent,
    EventResult,
    NewEpisodeEvent,
    NotificationCounts,
    NotificationPage,
    NotificationTab,
} from "@animan/contracts";
import {createServiceClient} from "@/lib/services/serviceClient";

const client = createServiceClient(() => ({
    name: "notification-service",
    url: process.env.NOTIFICATION_SERVICE_URL,
    token: process.env.NOTIFICATION_SERVICE_TOKEN,
}));

const userPath = (userId: string) => `/v1/users/${encodeURIComponent(userId)}/notifications`;

export const notificationClient = {
    list(userId: string, options: {tab: NotificationTab; cursorId?: number}) {
        const query = new URLSearchParams({tab: options.tab});

        if (options.cursorId) {
            query.set("cursorId", String(options.cursorId));
        }

        return client.request<NotificationPage>("GET", `${userPath(userId)}?${query}`);
    },
    counts: (userId: string) => client.request<NotificationCounts>("GET", `${userPath(userId)}/counts`),
    setRead: (userId: string, id: number, isRead: boolean) =>
        client.request<void>("PATCH", `${userPath(userId)}/${id}`, {isRead}),
    setAllRead: (userId: string) => client.request<void>("POST", `${userPath(userId)}/read-all`),
    remove: (userId: string, id: number) => client.request<void>("DELETE", `${userPath(userId)}/${id}`),
    removeAll: (userId: string) => client.request<void>("DELETE", userPath(userId)),
    commentReply: (event: CommentReplyEvent) => client.request<EventResult>("POST", "/v1/events/comment-reply", event),
    newEpisode: (event: NewEpisodeEvent) => client.request<EventResult>("POST", "/v1/events/new-episode", event),
    announcement: (event: AnnouncementEvent) => client.request<EventResult>("POST", "/v1/events/announcement", event),
};
