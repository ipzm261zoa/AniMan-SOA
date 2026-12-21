import Image from "next/image";
import Link from "next/link";
import {Avatar} from "@/components/ui/Avatar";
import {InfoIcon, TrashIcon} from "@/components/ui/icons";
import NotificationListControl from "@/features/notifications/components/NotificationListControl";
import type {NotificationItem} from "@/features/notifications/data/notifications";
import {notificationHref} from "@/features/notifications/helpers/notificationView";
import {formatRelativeUk} from "@/features/notifications/helpers/relativeTime";

export default function NotificationCard({
    notification,
    now,
    onActivate,
    onDelete,
    onToggleRead,
}: {
    notification: NotificationItem;
    now: Date;
    onActivate: (notification: NotificationItem) => void;
    onDelete: (notification: NotificationItem) => void;
    onToggleRead: (notification: NotificationItem) => void;
}) {
    const time = formatRelativeUk(new Date(notification.createdAt), now);
    const href = notificationHref(notification);
    const cardClass = `flex gap-2.5 rounded-am-md border p-2.5 transition sm:gap-3 sm:p-3 ${notification.isRead ? "border-am-border bg-am-surface" : "border-am-primary/40 bg-am-primary/5"}`;

    const actions = (
        <div className="flex shrink-0 items-center gap-2 self-start">
            <span className="whitespace-nowrap text-xs text-am-ink-3">{time}</span>
            <button
                aria-label={notification.isRead ? "Позначити непрочитаним" : "Позначити прочитаним"}
                className="flex h-5 w-5 cursor-pointer items-center justify-center text-am-ink-3 transition hover:text-am-primary"
                onClick={() => onToggleRead(notification)}
                title={notification.isRead ? "Позначити непрочитаним" : "Позначити прочитаним"}
                type="button"
            >
                <span className={`block h-2.5 w-2.5 rounded-full ${notification.isRead ? "border-2 border-current" : "bg-am-primary"}`} />
            </button>
            <button
                aria-label="Видалити сповіщення"
                className="cursor-pointer text-am-ink-3 transition hover:text-am-danger"
                onClick={() => onDelete(notification)}
                type="button"
            >
                <TrashIcon size={15} />
            </button>
        </div>
    );

    if (notification.type === "ANIME_NEW_EPISODE" && notification.episode) {
        const {episode} = notification;
        const currentEpisode = notification.body?.match(/\d+/)?.[0];
        const facts = [episode.kind, episode.year, episode.rating].filter(Boolean).join(" · ");

        return (
            <div className={`${cardClass} flex-col`}>
                <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                        {notification.body && (
                            <span className="rounded-am-sm bg-am-primary px-1.5 py-0.5 text-[11px] font-semibold text-white">{notification.body}</span>
                        )}
                        <Link
                            className="text-sm font-semibold text-am-ink transition hover:text-am-primary"
                            href={`/anime/${episode.animeId}`}
                            onClick={() => onActivate(notification)}
                        >
                            {notification.title}
                        </Link>
                    </div>
                    {actions}
                </div>
                <div className="flex gap-3">
                    <Link
                        aria-label={notification.title ?? "Аніме"}
                        className="relative w-20 shrink-0 self-stretch overflow-hidden rounded-am-sm border border-am-border bg-am-surface-2"
                        href={`/anime/${episode.animeId}`}
                        onClick={() => onActivate(notification)}
                    >
                        <Image alt={notification.title ?? ""} className="object-cover" fill sizes="140px" src={episode.poster} />
                    </Link>
                    <div className="min-w-0 flex-1">
                        <div className="grid gap-0.5 text-xs text-am-ink-3">
                            {facts && <div>{facts}</div>}
                            {episode.studio && (
                                <div>
                                    Студія: <span className="text-am-ink-2">{episode.studio}</span>
                                </div>
                            )}
                            <div>
                                Епізоди: <span className="text-am-ink-2">{currentEpisode ?? "?"} / {episode.totalEpisodes ?? "?"}</span>
                            </div>
                            {episode.genres.length > 0 && (
                                <div>
                                    Жанри: <span className="text-am-ink-2">{episode.genres.join(", ")}</span>
                                </div>
                            )}
                        </div>
                        <div className="mt-2">
                            <NotificationListControl animeId={episode.animeId} initial={episode.listItem} />
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (notification.type === "COMMENT_REPLY") {
        return (
            <div className={cardClass}>
                <Avatar className="mt-0.5" imageUrl={notification.actor?.imageUrl ?? null} name={notification.title ?? "?"} size={36} />
                <div className="min-w-0 flex-1">
                    <div className="text-sm text-am-ink">
                        <span className="font-semibold">{notification.title ?? "Користувач"}</span> відповів(ла) на твій коментар
                    </div>
                    {notification.body && <div className="mt-0.5 line-clamp-2 text-sm text-am-ink-2">{notification.body}</div>}
                    {href && (
                        <Link
                            className="mt-1 inline-block text-xs font-semibold text-am-primary hover:underline"
                            href={href}
                            onClick={() => onActivate(notification)}
                        >
                            Перейти до обговорення →
                        </Link>
                    )}
                </div>
                {actions}
            </div>
        );
    }

    return (
        <div className={cardClass}>
            <span className="mt-0.5 shrink-0 text-am-ink-3">
                <InfoIcon size={20} />
            </span>
            <div className="min-w-0 flex-1">
                {notification.title && <div className="text-sm font-semibold text-am-ink">{notification.title}</div>}
                {notification.body && <div className="mt-0.5 text-sm text-am-ink-2">{notification.body}</div>}
            </div>
            {actions}
        </div>
    );
}
