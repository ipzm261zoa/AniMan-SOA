import {prisma} from "@/lib/prisma";
import {commentEntityColumns, type CommentEntityType} from "@/features/comments/helpers/commentTarget";

export const COMMENT_PAGE_SIZE = 10;
export const COMMENT_REPLY_PREVIEW_SIZE = 3;
export const COMMENT_REPLY_PAGE_SIZE = 10;

function serializeComment<T extends {createdAt: Date; updatedAt: Date}>(comment: T) {
    return {
        ...comment,
        createdAt: comment.createdAt.toISOString(),
        updatedAt: comment.updatedAt.toISOString(),
    };
}

export async function getMediaComments(type: CommentEntityType, mediaId: number, limit = COMMENT_PAGE_SIZE) {
    const where = {
        ...commentEntityColumns(type, mediaId),
        parentId: null,
        reviewId: null,
    };

    const [comments, totalCount] = await Promise.all([
        prisma.comment.findMany({
            where,
            orderBy: {id: "desc"},
            take: limit,
            select: {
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
                    orderBy: {id: "desc"},
                    take: COMMENT_REPLY_PREVIEW_SIZE,
                    select: {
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
                    },
                },
                _count: {
                    select: {
                        replies: true,
                    },
                },
            },
        }),
        prisma.comment.count({where}),
    ]);

    return {
        comments: [...comments].reverse().map((comment) => ({
            ...serializeComment(comment),
            replyCount: comment._count.replies,
            replies: [...comment.replies].reverse().map(serializeComment),
        })),
        hasMore: totalCount > comments.length,
        totalCount,
    };
}

export type MediaComment = Awaited<ReturnType<typeof getMediaComments>>["comments"][number];

export async function getReviewComments(reviewId: number, limit = COMMENT_PAGE_SIZE) {
    const where = {
        reviewId,
        parentId: null,
    };

    const [comments, totalCount] = await Promise.all([
        prisma.comment.findMany({
            where,
            orderBy: {id: "desc"},
            take: limit,
            select: {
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
                    orderBy: {id: "desc"},
                    take: COMMENT_REPLY_PREVIEW_SIZE,
                    select: {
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
                    },
                },
                _count: {
                    select: {
                        replies: true,
                    },
                },
            },
        }),
        prisma.comment.count({where}),
    ]);

    return {
        comments: [...comments].reverse().map((comment) => ({
            ...serializeComment(comment),
            replyCount: comment._count.replies,
            replies: [...comment.replies].reverse().map(serializeComment),
        })),
        hasMore: totalCount > comments.length,
        totalCount,
    };
}
