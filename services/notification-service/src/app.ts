import {
    type AnnouncementEvent,
    type CommentReplyEvent,
    MAX_EVENT_RECIPIENTS,
    type NewEpisodeEvent,
    type NotificationTab,
} from "@animan/contracts";
import {createServiceApp} from "@animan/service-kit";
import type {NotificationRepository} from "./repository";
import {createNotificationService} from "./service";

const id = {type: "integer", minimum: 1} as const;
const text = {type: "string", minLength: 1} as const;
const recipientIds = {type: "array", items: text, maxItems: MAX_EVENT_RECIPIENTS} as const;

const userParams = {type: "object", required: ["userId"], properties: {userId: text}} as const;
const itemParams = {type: "object", required: ["userId", "id"], properties: {userId: text, id}} as const;

const listQuery = {
    type: "object",
    properties: {tab: {type: "string", enum: ["all", "episode", "reply", "system"], default: "all"}, cursorId: id},
} as const;

const readBody = {type: "object", required: ["isRead"], properties: {isRead: {type: "boolean"}}} as const;

const commentReplyBody = {
    type: "object",
    required: ["recipientId", "actor", "commentId", "targetType", "targetId", "content"],
    properties: {
        recipientId: text,
        actor: {type: "object", required: ["id", "nickname"], properties: {id: text, nickname: text}},
        commentId: id,
        targetType: {type: "string", enum: ["ANIME", "MANGA", "PEOPLE", "CHARACTER"]},
        targetId: id,
        content: {type: "string"},
    },
} as const;

const newEpisodeBody = {
    type: "object",
    required: ["recipientIds", "animeId", "animeTitle", "episode"],
    properties: {recipientIds, animeId: id, animeTitle: text, episode: {type: "integer", minimum: 0}},
} as const;

const announcementBody = {
    type: "object",
    required: ["recipientIds", "title", "body"],
    properties: {recipientIds, title: text, body: text},
} as const;

type UserParams = {userId: string};
type ItemParams = {userId: string; id: number};

export function buildApp(options: {
    repository: NotificationRepository;
    serviceToken: string;
    logger?: boolean;
}) {
    const service = createNotificationService(options.repository);

    return createServiceApp({
        name: "notification-service",
        serviceToken: options.serviceToken,
        logger: options.logger,
        onClose: () => options.repository.close(),
        routes: (api) => {
            api.get<{Params: UserParams; Querystring: {tab: NotificationTab; cursorId?: number}}>(
                "/users/:userId/notifications",
                {schema: {params: userParams, querystring: listQuery}},
                ({params, query}) => service.list(params.userId, query.tab, query.cursorId),
            );

            api.get<{Params: UserParams}>(
                "/users/:userId/notifications/counts",
                {schema: {params: userParams}},
                ({params}) => service.counts(params.userId),
            );

            api.post<{Params: UserParams}>(
                "/users/:userId/notifications/read-all",
                {schema: {params: userParams}},
                async ({params}, reply) => {
                    await service.setAllRead(params.userId);
                    return reply.status(204).send();
                },
            );

            api.patch<{Params: ItemParams; Body: {isRead: boolean}}>(
                "/users/:userId/notifications/:id",
                {schema: {params: itemParams, body: readBody}},
                async ({params, body}, reply) => {
                    await service.setRead(params.userId, params.id, body.isRead);
                    return reply.status(204).send();
                },
            );

            api.delete<{Params: ItemParams}>(
                "/users/:userId/notifications/:id",
                {schema: {params: itemParams}},
                async ({params}, reply) => {
                    await service.remove(params.userId, params.id);
                    return reply.status(204).send();
                },
            );

            api.delete<{Params: UserParams}>(
                "/users/:userId/notifications",
                {schema: {params: userParams}},
                async ({params}, reply) => {
                    await service.removeAll(params.userId);
                    return reply.status(204).send();
                },
            );

            api.post<{Body: CommentReplyEvent}>(
                "/events/comment-reply",
                {schema: {body: commentReplyBody}},
                async ({body}, reply) => reply.status(201).send(await service.commentReply(body)),
            );

            api.post<{Body: NewEpisodeEvent}>(
                "/events/new-episode",
                {schema: {body: newEpisodeBody}},
                async ({body}, reply) => reply.status(201).send(await service.newEpisode(body)),
            );

            api.post<{Body: AnnouncementEvent}>(
                "/events/announcement",
                {schema: {body: announcementBody}},
                async ({body}, reply) => reply.status(201).send(await service.announcement(body)),
            );
        },
    });
}
