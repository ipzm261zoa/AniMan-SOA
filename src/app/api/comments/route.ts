import {revalidatePath} from "next/cache";
import {NextResponse} from "next/server";
import {COMMENT_PAGE_SIZE, COMMENT_REPLY_PAGE_SIZE, COMMENT_REPLY_PREVIEW_SIZE} from "@/features/comments/data/comments";
import {COMMENT_ENTITY_COLUMN, type CommentEntityColumns, commentEntityColumns, type CommentEntityType, entityExists, toCommentEntityType} from "@/features/comments/helpers/commentTarget";
import {notifyCommentReply} from "@/features/notifications/data/generate";
import {can} from "@/features/auth/helpers/permissions";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";

type CommentTarget =
    | {
    kind: "entity";
    type: CommentEntityType;
    entityId: number;
}
    | {
    kind: "review";
    type: "anime" | "manga";
    entityId: number;
    reviewId: number;
};

type CommentBody = {
    id?: unknown;
    type?: unknown;
    mediaId?: unknown;
    reviewId?: unknown;
    parentId?: unknown;
    content?: unknown;
};

type ParsedCommentBody = {
    id: number;
    type: CommentEntityType | null;
    mediaId: number;
    reviewId: number;
    parentId: number;
    content: string;
};

type CommentEntityIds = {
    animeId: number | null;
    mangaId: number | null;
    characterId: number | null;
    peopleId: number | null;
    reviewId: number | null;
};

function parseCommentBody(body: CommentBody): ParsedCommentBody {
    const type = toCommentEntityType(body.type);
    const mediaId = Number(body.mediaId);
    const reviewId = Number(body.reviewId);
    const parentId = Number(body.parentId);
    const id = Number(body.id);
    const content = typeof body.content === "string" ? body.content.trim() : "";

    return {content, id, mediaId, parentId, reviewId, type};
}

function validateContent(content: string) {
    if (content.length < 2) {
        return "Коментар має містити щонайменше 2 символи";
    }

    if (content.length > 1000) {
        return "Коментар має містити не більше 1000 символів";
    }

    return null;
}

/// Значення усіх колонок-цілей: лише одна виставлена (для entity), решта null
function entityColumnValues(target: CommentTarget): CommentEntityColumns {
    if (target.kind === "entity") {
        return commentEntityColumns(target.type, target.entityId);
    }

    return {animeId: null, mangaId: null, characterId: null, peopleId: null};
}

async function resolveTarget(type: CommentEntityType | null, entityId: number, reviewId: number): Promise<CommentTarget | null> {
    if (Number.isInteger(reviewId) && reviewId > 0) {
        const review = await prisma.review.findUnique({
            where: {id: reviewId},
            select: {
                animeId: true,
                mangaId: true,
            },
        });

        if (!review) {
            return null;
        }

        if (review.animeId) {
            return {kind: "review", reviewId, type: "anime", entityId: review.animeId};
        }

        if (review.mangaId) {
            return {kind: "review", reviewId, type: "manga", entityId: review.mangaId};
        }

        return null;
    }

    if (!type || !Number.isInteger(entityId) || entityId <= 0) {
        return null;
    }

    if (!(await entityExists(type, entityId))) {
        return null;
    }

    return {kind: "entity", type, entityId};
}

function isCommentForTarget(comment: CommentEntityIds, target: CommentTarget) {
    if (target.kind === "review") {
        return comment.reviewId === target.reviewId;
    }

    return comment[COMMENT_ENTITY_COLUMN[target.type]] === target.entityId;
}

async function resolveParentComment(parentId: number, target: CommentTarget) {
    if (!Number.isInteger(parentId) || parentId <= 0) {
        return null;
    }

    const parent = await prisma.comment.findUnique({
        where: {id: parentId},
        select: {
            id: true,
            parentId: true,
            animeId: true,
            mangaId: true,
            characterId: true,
            peopleId: true,
            reviewId: true,
            user: {
                select: {
                    nickname: true,
                },
            },
        },
    });

    if (!parent) {
        return null;
    }

    const rootComment = parent.parentId
        ? await prisma.comment.findUnique({
            where: {id: parent.parentId},
            select: {
                id: true,
                animeId: true,
                mangaId: true,
                characterId: true,
                peopleId: true,
                reviewId: true,
            },
        })
        : parent;

    if (!rootComment || !isCommentForTarget(rootComment, target)) {
        return null;
    }

    return {
        id: rootComment.id,
        replyToNickname: parent.user.nickname,
    };
}

function revalidateCommentTarget(target: CommentTarget) {
    revalidatePath(`/${target.type}/${target.entityId}`);
    revalidatePath(`/${target.type}/${target.entityId}/comments`);

    if (target.type === "anime" || target.type === "manga") {
        revalidatePath(`/${target.type}/${target.entityId}/reviews`);
    }

    if (target.kind === "review") {
        revalidatePath(`/${target.type}/${target.entityId}/reviews/${target.reviewId}`);
    }
}

function serializeComment<T extends {createdAt: Date; updatedAt: Date}>(comment: T) {
    return {
        ...comment,
        createdAt: comment.createdAt.toISOString(),
        updatedAt: comment.updatedAt.toISOString(),
    };
}

const replySelect = {
    id: true,
    userId: true,
    content: true,
    createdAt: true,
    updatedAt: true,
    user: {
        select: {
            nickname: true,
            imageUrl: true,
        },
    },
    parent: {
        select: {
            user: {
                select: {
                    nickname: true,
                },
            },
        },
    },
};

const commentSelect = {
    id: true,
    userId: true,
    content: true,
    createdAt: true,
    updatedAt: true,
    user: {
        select: {
            nickname: true,
            imageUrl: true,
        },
    },
    replies: {
        orderBy: {id: "desc" as const},
        take: COMMENT_REPLY_PREVIEW_SIZE,
        select: replySelect,
    },
    _count: {
        select: {
            replies: true,
        },
    },
};

export async function GET(request: Request) {
    const {searchParams} = new URL(request.url);
    const type = toCommentEntityType(searchParams.get("type"));
    const entityId = Number(searchParams.get("mediaId"));
    const reviewId = Number(searchParams.get("reviewId"));
    const parentId = Number(searchParams.get("parentId"));
    const cursorId = Number(searchParams.get("cursorId"));
    const requestedLimit = COMMENT_PAGE_SIZE;
    const replyLimit = COMMENT_REPLY_PAGE_SIZE;

    const target = await resolveTarget(type, entityId, reviewId);

    if (!target) {
        return NextResponse.json({error: "Ціль коментаря не знайдено"}, {status: 404});
    }

    const parent = await resolveParentComment(parentId, target);

    if (Number.isInteger(parentId) && parentId > 0) {
        if (!parent) {
            return NextResponse.json({error: "Коментар для відповідей не знайдено"}, {status: 404});
        }

        const replies = await prisma.comment.findMany({
            where: {
                parentId: parent.id,
                ...(Number.isInteger(cursorId) && cursorId > 0 ? {id: {lt: cursorId}} : {}),
            },
            orderBy: {id: "desc"},
            take: replyLimit + 1,
            select: replySelect,
        });
        const hasMoreReplies = replies.length > replyLimit;
        const pageReplies = replies.slice(0, replyLimit);

        return NextResponse.json({
            replies: pageReplies.reverse().map(serializeComment),
            hasMore: hasMoreReplies,
            success: true,
        });
    }

    const where = {
        ...(target.kind === "review"
            ? {reviewId: target.reviewId}
            : {...entityColumnValues(target), reviewId: null}),
        parentId: null,
        ...(Number.isInteger(cursorId) && cursorId > 0 ? {id: {lt: cursorId}} : {}),
    };

    const comments = await prisma.comment.findMany({
        where,
        orderBy: {id: "desc"},
        take: requestedLimit + 1,
        select: commentSelect,
    });
    const hasMore = comments.length > requestedLimit;
    const pageComments = comments.slice(0, requestedLimit);

    return NextResponse.json({
        comments: pageComments.reverse().map((comment) => ({
            ...serializeComment(comment),
            replyCount: comment._count.replies,
            replies: [...comment.replies].reverse().map(serializeComment),
        })),
        hasMore,
        success: true,
    });
}

export async function POST(request: Request) {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    const {content, mediaId, parentId, reviewId, type} = parseCommentBody((await request.json()) as CommentBody);
    const contentError = validateContent(content);

    if (contentError) {
        return NextResponse.json({error: contentError}, {status: 400});
    }

    const target = await resolveTarget(type, mediaId, reviewId);

    if (!target) {
        return NextResponse.json({error: "Ціль коментаря не знайдено"}, {status: 404});
    }

    const parent = await resolveParentComment(parentId, target);

    if (Number.isInteger(parentId) && parentId > 0 && !parent) {
        return NextResponse.json({error: "Коментар для відповіді не знайдено"}, {status: 404});
    }

    const comment = await prisma.comment.create({
        data: {
            content,
            userId: user.id,
            ...entityColumnValues(target),
            reviewId: target.kind === "review" ? target.reviewId : null,
            parentId: parent?.id ?? null,
        },
        select: {id: true},
    });

    revalidateCommentTarget(target);

    if (parent && target.kind === "entity") {
        try {
            await notifyCommentReply({
                replyCommentId: comment.id,
                parentCommentId: parentId,
                replier: {id: user.id, nickname: user.nickname},
                entityType: target.type,
                entityId: target.entityId,
                content,
            });
        } catch {
            // best-effort: не валимо створення коментаря через збій сповіщення
        }
    }

    return NextResponse.json({success: true, comment});
}

export async function PATCH(request: Request) {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    const {content, id, mediaId, reviewId, type} = parseCommentBody((await request.json()) as CommentBody);

    if (!Number.isInteger(id) || id <= 0) {
        return NextResponse.json({error: "Некоректний коментар"}, {status: 400});
    }

    const contentError = validateContent(content);

    if (contentError) {
        return NextResponse.json({error: contentError}, {status: 400});
    }

    const target = await resolveTarget(type, mediaId, reviewId);

    if (!target) {
        return NextResponse.json({error: "Ціль коментаря не знайдено"}, {status: 404});
    }

    const comment = await prisma.comment.findUnique({
        where: {id},
        select: {
            userId: true,
            animeId: true,
            mangaId: true,
            characterId: true,
            peopleId: true,
            reviewId: true,
        },
    });

    if (!comment || !isCommentForTarget(comment, target)) {
        return NextResponse.json({error: "Коментар не знайдено"}, {status: 404});
    }

    if (comment.userId !== user.id) {
        return NextResponse.json({error: "Редагувати можна лише свій коментар"}, {status: 403});
    }

    await prisma.comment.update({
        where: {id},
        data: {content},
        select: {id: true},
    });

    revalidateCommentTarget(target);

    return NextResponse.json({success: true});
}

export async function DELETE(request: Request) {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    const {id, mediaId, reviewId, type} = parseCommentBody((await request.json()) as CommentBody);

    if (!Number.isInteger(id) || id <= 0) {
        return NextResponse.json({error: "Некоректний коментар"}, {status: 400});
    }

    const target = await resolveTarget(type, mediaId, reviewId);

    if (!target) {
        return NextResponse.json({error: "Ціль коментаря не знайдено"}, {status: 404});
    }

    const comment = await prisma.comment.findUnique({
        where: {id},
        select: {
            userId: true,
            animeId: true,
            mangaId: true,
            characterId: true,
            peopleId: true,
            reviewId: true,
        },
    });

    if (!comment || !isCommentForTarget(comment, target)) {
        return NextResponse.json({error: "Коментар не знайдено"}, {status: 404});
    }

    if (comment.userId !== user.id && !can(user.capabilities, "community.moderate")) {
        return NextResponse.json({error: "Недостатньо прав"}, {status: 403});
    }

    await prisma.comment.delete({
        where: {id},
        select: {id: true},
    });

    revalidateCommentTarget(target);

    return NextResponse.json({success: true});
}
