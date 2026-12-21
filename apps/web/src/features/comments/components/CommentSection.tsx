"use client";

import Link from "next/link";
import {useRouter} from "next/navigation";
import {FormEvent, useMemo, useState} from "react";
import type {MediaComment} from "@/features/comments/data/comments";
import type {CommentEntityType} from "@/features/comments/helpers/commentTarget";
import {can, type Capability} from "@/features/auth/helpers/permissions";
import {Avatar} from "@/components/ui/Avatar";
import {Badge} from "@/components/ui/Badge";
import {Card, SectionHeader} from "@/components/ui/Card";
import {buttonClasses} from "@/components/ui/button";
import {EditIcon, ReplyIcon, TrashIcon} from "@/components/ui/icons";

type Props = {
    type: CommentEntityType;
    mediaId: number;
    reviewId?: number;
    isAuthenticated: boolean;
    capabilities?: Capability[];
    currentUserId?: string | null;
    comments: MediaComment[];
    totalCount?: number;
    hasMore?: boolean;
    allHref?: string;
};

type ReplyState = {
    id: number;
    nickname: string;
} | null;

type SaveResponse = {
    error?: string;
};

type LoadCommentsResponse = {
    comments?: MediaComment[];
    hasMore?: boolean;
    error?: string;
};

type CommentReply = MediaComment["replies"][number];

type LoadRepliesResponse = {
    replies?: CommentReply[];
    hasMore?: boolean;
    error?: string;
};

function formatDate(value: string) {
    return new Intl.DateTimeFormat("uk-UA", {
        day: "2-digit",
        month: "long",
        year: "numeric",
    }).format(new Date(value));
}

function getProfilePath(nickname: string) {
    return `/profile/${encodeURIComponent(nickname)}`;
}

const reactionButtonClasses =
    "inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold text-am-ink-3 transition hover:bg-am-surface-2 hover:text-am-ink-2 disabled:cursor-not-allowed disabled:opacity-50";

export default function CommentSection({
    type,
    mediaId,
    reviewId,
    isAuthenticated,
    capabilities,
    currentUserId = null,
    comments,
    totalCount = comments.length,
    hasMore = false,
    allHref,
}: Props) {
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(false);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [editingCommentId, setEditingCommentId] = useState<number | null>(null);
    const [replyingTo, setReplyingTo] = useState<ReplyState>(null);
    const [loadedComments, setLoadedComments] = useState<MediaComment[]>([]);
    const [loadedRepliesByParentId, setLoadedRepliesByParentId] = useState<Record<number, CommentReply[]>>({});
    const [hasMoreOverride, setHasMoreOverride] = useState<boolean | null>(null);
    const [replyHasMoreByParentId, setReplyHasMoreByParentId] = useState<Record<number, boolean>>({});
    const [loadingReplyParentId, setLoadingReplyParentId] = useState<number | null>(null);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const visibleComments = useMemo(() => {
        const loadedIds = new Set(loadedComments.map((comment) => comment.id));
        return [...loadedComments, ...comments.filter((comment) => !loadedIds.has(comment.id))];
    }, [comments, loadedComments]);
    const canLoadMore = hasMoreOverride ?? hasMore;

    function getVisibleReplies(comment: MediaComment) {
        const loadedReplies = loadedRepliesByParentId[comment.id] ?? [];
        const loadedIds = new Set(loadedReplies.map((reply) => reply.id));

        return [...loadedReplies, ...comment.replies.filter((reply) => !loadedIds.has(reply.id))];
    }

    function canLoadMoreReplies(comment: MediaComment) {
        const visibleReplies = getVisibleReplies(comment);
        return replyHasMoreByParentId[comment.id] ?? comment.replyCount > visibleReplies.length;
    }

    async function loadMoreComments() {
        const firstComment = visibleComments[0];

        if (!firstComment) {
            return;
        }

        setIsLoadingMore(true);
        setError("");

        const params = new URLSearchParams({
            type,
            mediaId: String(mediaId),
            cursorId: String(firstComment.id),
        });

        if (reviewId) {
            params.set("reviewId", String(reviewId));
        }

        const response = await fetch(`/api/comments?${params.toString()}`);
        const data = (await response.json()) as LoadCommentsResponse;

        setIsLoadingMore(false);

        if (!response.ok) {
            setError(data.error || "Не вдалося завантажити коментарі");
            return;
        }

        setLoadedComments((current) => {
            const commentIds = new Set([...current, ...comments].map((comment) => comment.id));
            const nextComments = (data.comments ?? []).filter((comment) => !commentIds.has(comment.id));
            return [...nextComments, ...current];
        });
        setHasMoreOverride(Boolean(data.hasMore));
    }

    async function loadMoreReplies(comment: MediaComment) {
        const visibleReplies = getVisibleReplies(comment);
        const firstReply = visibleReplies[0];

        setLoadingReplyParentId(comment.id);
        setError("");

        const params = new URLSearchParams({
            type,
            mediaId: String(mediaId),
            parentId: String(comment.id),
        });

        if (reviewId) {
            params.set("reviewId", String(reviewId));
        }

        if (firstReply) {
            params.set("cursorId", String(firstReply.id));
        }

        const response = await fetch(`/api/comments?${params.toString()}`);
        const data = (await response.json()) as LoadRepliesResponse;

        setLoadingReplyParentId(null);

        if (!response.ok) {
            setError(data.error || "Не вдалося завантажити відповіді");
            return;
        }

        setLoadedRepliesByParentId((current) => {
            const currentReplies = current[comment.id] ?? [];
            const replyIds = new Set([...currentReplies, ...comment.replies].map((reply) => reply.id));
            const nextReplies = (data.replies ?? []).filter((reply) => !replyIds.has(reply.id));

            return {
                ...current,
                [comment.id]: [...nextReplies, ...currentReplies],
            };
        });
        setReplyHasMoreByParentId((current) => ({
            ...current,
            [comment.id]: Boolean(data.hasMore),
        }));
    }

    async function submit(event: FormEvent<HTMLFormElement>, parentId?: number) {
        event.preventDefault();

        const form = event.currentTarget;
        const formData = new FormData(form);

        setIsLoading(true);
        setMessage("");
        setError("");

        const response = await fetch("/api/comments", {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({
                type,
                mediaId,
                reviewId,
                parentId,
                content: formData.get("content"),
            }),
        });
        const data = (await response.json()) as SaveResponse;

        setIsLoading(false);

        if (!response.ok) {
            setError(data.error || "Не вдалося зберегти коментар");
            return;
        }

        form.reset();
        setReplyingTo(null);
        setMessage(parentId ? "Відповідь додано" : "Коментар додано");
        router.refresh();
    }

    async function updateComment(event: FormEvent<HTMLFormElement>, id: number) {
        event.preventDefault();

        const formData = new FormData(event.currentTarget);

        setIsLoading(true);
        setMessage("");
        setError("");

        const response = await fetch("/api/comments", {
            method: "PATCH",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({
                id,
                type,
                mediaId,
                reviewId,
                content: formData.get("content"),
            }),
        });
        const data = (await response.json()) as SaveResponse;

        setIsLoading(false);

        if (!response.ok) {
            setError(data.error || "Не вдалося оновити коментар");
            return;
        }

        setEditingCommentId(null);
        setMessage("Коментар оновлено");
        router.refresh();
    }

    async function deleteComment(id: number) {
        if (!window.confirm("Видалити коментар?")) {
            return;
        }

        setIsLoading(true);
        setMessage("");
        setError("");

        const response = await fetch("/api/comments", {
            method: "DELETE",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({id, type, mediaId, reviewId}),
        });
        const data = (await response.json()) as SaveResponse;

        setIsLoading(false);

        if (!response.ok) {
            setError(data.error || "Не вдалося видалити коментар");
            return;
        }

        setEditingCommentId(null);
        setReplyingTo((current) => (current?.id === id ? null : current));
        setMessage("Коментар видалено");
        setLoadedComments((current) => current.filter((comment) => comment.id !== id));
        setLoadedRepliesByParentId((current) => {
            const next = {...current};

            for (const key of Object.keys(next)) {
                next[Number(key)] = next[Number(key)].filter((comment) => comment.id !== id);
            }

            delete next[id];
            return next;
        });
        router.refresh();
    }

    function renderCommentBody(comment: MediaComment | CommentReply, isReply: boolean) {
        const isOwnComment = comment.userId === currentUserId;
        const canEdit = isOwnComment;
        const canDelete = isOwnComment || can(capabilities, "community.moderate");
        const isEditing = editingCommentId === comment.id;
        const replyToNickname = isReply && "parent" in comment ? comment.parent?.user.nickname : null;

        return (
            <div
                className={`grid gap-3 ${isReply ? "grid-cols-[32px_minmax(0,1fr)] px-3 py-3 sm:pl-14 sm:pr-4" : "grid-cols-[36px_minmax(0,1fr)] p-3 sm:grid-cols-[40px_minmax(0,1fr)] sm:p-4"} ${
                    isReply && "border-t border-am-border"
                }`}
                key={comment.id}
            >
                <Avatar imageUrl={comment.user.imageUrl} name={comment.user.nickname} size={isReply ? 32 : 40} />
                <div className="min-w-0">
                    <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-wrap items-baseline gap-2">
                            <Link
                                className="text-[13px] font-bold text-am-ink hover:underline"
                                href={getProfilePath(comment.user.nickname)}
                            >
                                {comment.user.nickname}
                            </Link>
                            {isOwnComment && <Badge size="sm" tone="primary">Ви</Badge>}
                            <span className="text-[11px] text-am-ink-4">{formatDate(comment.createdAt)}</span>
                        </div>
                        {(canEdit || canDelete) && (
                            <div className="flex max-w-full flex-wrap gap-1.5 text-xs">
                                {canEdit && (
                                    <button
                                        className="inline-flex min-h-7 items-center gap-1 rounded-am-sm border border-am-border px-2 py-1 font-medium text-am-ink-3 transition hover:bg-am-surface-2 hover:text-am-ink-2 disabled:opacity-50"
                                        disabled={isLoading}
                                        onClick={() => setEditingCommentId(isEditing ? null : comment.id)}
                                        type="button"
                                    >
                                        <EditIcon size={12} /> {isEditing ? "Згорнути" : "Редагувати"}
                                    </button>
                                )}
                                {canDelete && (
                                    <button
                                        className="inline-flex min-h-7 items-center gap-1 rounded-am-sm border border-am-danger-soft px-2 py-1 font-medium text-am-danger transition hover:bg-am-danger-soft disabled:opacity-50"
                                        disabled={isLoading}
                                        onClick={() => deleteComment(comment.id)}
                                        type="button"
                                    >
                                        <TrashIcon size={12} /> Видалити
                                    </button>
                                )}
                            </div>
                        )}
                    </div>

                    {isEditing ? (
                        <form className="mt-2 grid gap-2" onSubmit={(event) => updateComment(event, comment.id)}>
                            <textarea
                                className="min-h-20 resize-y rounded-am-sm border border-am-border bg-am-surface px-3 py-2 text-sm outline-none focus:border-am-primary"
                                defaultValue={comment.content}
                                maxLength={1000}
                                name="content"
                                required
                            />
                            <div className="flex gap-2">
                                <button className={buttonClasses({variant: "primary", size: "sm"})} disabled={isLoading} type="submit">
                                    Зберегти
                                </button>
                                <button
                                    className={buttonClasses({variant: "ghost", size: "sm"})}
                                    disabled={isLoading}
                                    onClick={() => setEditingCommentId(null)}
                                    type="button"
                                >
                                    Скасувати
                                </button>
                            </div>
                        </form>
                    ) : (
                        <p className="mt-1 break-words text-[13px] leading-relaxed text-am-ink-2">
                            {replyToNickname && (
                                <Link
                                    className="mr-1 rounded bg-am-primary-soft px-1.5 py-0.5 text-xs font-semibold text-am-primary-ink hover:underline"
                                    href={getProfilePath(replyToNickname)}
                                >
                                    @{replyToNickname}
                                </Link>
                            )}
                            <span className="whitespace-pre-line">{comment.content}</span>
                        </p>
                    )}

                    {!isReply && isAuthenticated && !isEditing && (
                        <button
                            className={`mt-2 ${reactionButtonClasses}`}
                            onClick={() =>
                                setReplyingTo((current) =>
                                    current?.id === comment.id
                                        ? null
                                        : {id: comment.id, nickname: comment.user.nickname},
                                )
                            }
                            type="button"
                        >
                            <ReplyIcon size={13} /> Відповісти
                        </button>
                    )}
                </div>
            </div>
        );
    }

    return (
        <Card className="grid gap-4" pad="lg">
            <SectionHeader
                action={allHref && (
                    <Link className={buttonClasses({variant: "outline", size: "sm"})} href={allHref}>
                        Усі обговорення
                    </Link>
                )}
                count={totalCount}
                subtitle={totalCount > 0 ? undefined : "Ще немає коментарів"}
                title="Обговорення"
            />

            {message && <span className="text-sm text-am-success-ink">{message}</span>}
            {error && <span className="text-sm text-am-danger">{error}</span>}

            {visibleComments.length > 0 && (
                <div className="grid gap-3">
                    {canLoadMore && (
                        <button
                            className={`${buttonClasses({variant: "outline", size: "sm"})} w-fit`}
                            disabled={isLoadingMore}
                            onClick={loadMoreComments}
                            type="button"
                        >
                            {isLoadingMore ? "Завантаження..." : "Показати старіші коментарі"}
                        </button>
                    )}

                    {visibleComments.map((comment) => {
                        const replies = getVisibleReplies(comment);
                        const isReplying = isAuthenticated && replyingTo?.id === comment.id;

                        return (
                            <div className="overflow-hidden rounded-am-md border border-am-border bg-am-surface" key={comment.id}>
                                {renderCommentBody(comment, false)}
                                {replies.length > 0 && (
                                    <div className="border-t border-am-border bg-am-surface-2">
                                        {replies.map((reply) => renderCommentBody(reply, true))}
                                        {canLoadMoreReplies(comment) && (
                                            <button
                                                className="block w-full border-t border-am-border py-2.5 pl-14 pr-4 text-left text-[12.5px] font-semibold text-am-primary-ink hover:bg-am-surface-3 disabled:opacity-50"
                                                disabled={loadingReplyParentId === comment.id}
                                                onClick={() => loadMoreReplies(comment)}
                                                type="button"
                                            >
                                                {loadingReplyParentId === comment.id
                                                    ? "Завантаження..."
                                                    : `↓ Показати ще відповіді (${Math.max(comment.replyCount - replies.length, 0)})`}
                                            </button>
                                        )}
                                    </div>
                                )}
                                {isReplying && (
                                    <form
                                        className="border-t border-am-border bg-am-surface-2 p-3 sm:p-4"
                                        onSubmit={(event) => submit(event, comment.id)}
                                    >
                                        <div className="mb-2 text-[11px] font-bold uppercase tracking-wide text-am-ink-3">
                                            Відповідь для{" "}
                                            <Link className="text-am-primary-ink hover:underline" href={getProfilePath(comment.user.nickname)}>
                                                @{comment.user.nickname}
                                            </Link>
                                        </div>
                                        <textarea
                                            autoFocus
                                            className="min-h-20 w-full resize-y rounded-am-sm border border-am-border bg-am-surface px-3 py-2 text-sm outline-none focus:border-am-primary"
                                            maxLength={1000}
                                            name="content"
                                            placeholder={`Напишіть відповідь для @${comment.user.nickname}`}
                                            required
                                        />
                                        <div className="mt-2 flex gap-2">
                                            <button className={buttonClasses({variant: "primary", size: "sm"})} disabled={isLoading} type="submit">
                                                Додати відповідь
                                            </button>
                                            <button
                                                className={buttonClasses({variant: "ghost", size: "sm"})}
                                                disabled={isLoading}
                                                onClick={() => setReplyingTo(null)}
                                                type="button"
                                            >
                                                Скасувати
                                            </button>
                                        </div>
                                    </form>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {isAuthenticated ? (
                <form className="grid gap-3 border-t border-am-border pt-5" onSubmit={(event) => submit(event)}>
                    <div className="text-[11px] font-bold uppercase tracking-wide text-am-ink-3">Залишити коментар</div>
                    <textarea
                        className="min-h-24 resize-y rounded-am-sm border border-am-border bg-am-surface px-3 py-2 outline-none focus:border-am-primary"
                        maxLength={1000}
                        name="content"
                        placeholder="Напишіть коментар..."
                        required
                    />
                    <div className="flex flex-wrap gap-2">
                        <button className={buttonClasses({variant: "primary", size: "sm"})} disabled={isLoading} type="submit">
                            Надіслати
                        </button>
                    </div>
                </form>
            ) : (
                <div className="rounded-am-md border border-am-border bg-am-surface-2 p-4 text-sm text-am-ink-2">
                    Щоб залишити коментар, потрібно{" "}
                    <Link className="font-semibold text-am-primary-ink underline" href={`/auth/login?next=/${type}/${mediaId}`}>
                        увійти
                    </Link>
                    .
                </div>
            )}
        </Card>
    );
}
