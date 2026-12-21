"use client";

import {useRouter} from "next/navigation";
import {useCallback, useEffect, useRef, useState} from "react";
import NotificationCard from "@/features/notifications/components/NotificationCard";
import NotificationTabs from "@/features/notifications/components/NotificationTabs";
import type {NotificationCounts, NotificationItem} from "@/features/notifications/data/notifications";
import type {NotificationTab} from "@/features/notifications/helpers/notificationTabs";

type Page = {notifications: NotificationItem[]; hasMore: boolean};

export default function NotificationList({
    initialNotifications,
    initialHasMore,
    counts,
}: {
    initialNotifications: NotificationItem[];
    initialHasMore: boolean;
    counts: NotificationCounts;
}) {
    const router = useRouter();
    const [tab, setTab] = useState<NotificationTab>("all");
    const [items, setItems] = useState(initialNotifications);
    const [hasMore, setHasMore] = useState(initialHasMore);
    const [isLoading, setIsLoading] = useState(false);
    const now = new Date();

    const containerRef = useRef<HTMLDivElement>(null);
    const autoReadIds = useRef<Set<number>>(new Set());
    const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const autoRead = useCallback(
        (id: number) => {
            if (autoReadIds.current.has(id)) {
                return;
            }

            autoReadIds.current.add(id);
            setItems((prev) => prev.map((item) => (item.id === id ? {...item, isRead: true} : item)));
            fetch("/api/notifications", {
                method: "PATCH",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({id}),
            }).catch(() => {});

            if (refreshTimer.current) {
                clearTimeout(refreshTimer.current);
            }

            refreshTimer.current = setTimeout(() => router.refresh(), 1500);
        },
        [router],
    );

    // Авто-прочитання: позначаємо прочитаним, коли картка з'являється в зоні видимості (на завантаженні й при скролі).
    useEffect(() => {
        const root = containerRef.current;

        if (!root || typeof IntersectionObserver === "undefined") {
            return;
        }

        const observer = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (entry.isIntersecting) {
                        observer.unobserve(entry.target);
                        const id = Number((entry.target as HTMLElement).dataset.id);

                        if (id > 0) {
                            autoRead(id);
                        }
                    }
                }
            },
            {threshold: 0.5},
        );

        root.querySelectorAll<HTMLElement>("[data-unread='true']").forEach((node) => observer.observe(node));

        return () => observer.disconnect();
    }, [items, autoRead]);

    useEffect(
        () => () => {
            if (refreshTimer.current) {
                clearTimeout(refreshTimer.current);
            }
        },
        [],
    );

    async function selectTab(nextTab: NotificationTab) {
        if (nextTab === tab) {
            return;
        }

        setTab(nextTab);
        setIsLoading(true);
        const response = await fetch(`/api/notifications?tab=${nextTab}`);
        const data = (await response.json()) as Page;
        setIsLoading(false);
        setItems(data.notifications);
        setHasMore(data.hasMore);
    }

    async function loadMore() {
        const cursorId = items[items.length - 1]?.id;

        if (!cursorId) {
            return;
        }

        setIsLoading(true);
        const response = await fetch(`/api/notifications?tab=${tab}&cursorId=${cursorId}`);
        const data = (await response.json()) as Page;
        setIsLoading(false);
        setItems((prev) => [...prev, ...data.notifications]);
        setHasMore(data.hasMore);
    }

    function patch(payload: {id?: number; all?: boolean; read?: boolean}) {
        return fetch("/api/notifications", {
            method: "PATCH",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify(payload),
        });
    }

    function remove(payload: {id?: number; all?: boolean}) {
        return fetch("/api/notifications", {
            method: "DELETE",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify(payload),
        });
    }

    async function activate(notification: NotificationItem) {
        if (notification.isRead) {
            return;
        }

        setItems((prev) => prev.map((item) => (item.id === notification.id ? {...item, isRead: true} : item)));
        await patch({id: notification.id});
        router.refresh();
    }

    async function toggleRead(notification: NotificationItem) {
        const nextRead = !notification.isRead;
        setItems((prev) => prev.map((item) => (item.id === notification.id ? {...item, isRead: nextRead} : item)));
        await patch({id: notification.id, read: nextRead});
        router.refresh();
    }

    async function markAll() {
        setItems((prev) => prev.map((item) => ({...item, isRead: true})));
        await patch({all: true});
        router.refresh();
    }

    async function deleteOne(notification: NotificationItem) {
        setItems((prev) => prev.filter((item) => item.id !== notification.id));
        await remove({id: notification.id});
        router.refresh();
    }

    async function deleteAll() {
        setItems([]);
        setHasMore(false);
        await remove({all: true});
        router.refresh();
    }

    return (
        <div className="grid gap-4">
            <div className="flex items-center justify-between gap-2">
                <h1 className="text-xl font-bold text-am-ink">Сповіщення</h1>
                <div className="flex shrink-0 gap-2 text-xs sm:gap-3 sm:text-sm">
                    <button className="cursor-pointer whitespace-nowrap text-am-primary transition hover:underline" onClick={markAll} type="button">
                        Прочитати всі
                    </button>
                    <button className="cursor-pointer whitespace-nowrap text-am-ink-3 transition hover:text-am-danger hover:underline" onClick={deleteAll} type="button">
                        Видалити всі
                    </button>
                </div>
            </div>

            <NotificationTabs active={tab} counts={counts} onSelect={selectTab} />

            {items.length === 0 ? (
                <p className="py-10 text-center text-sm text-am-ink-3">{isLoading ? "Завантаження…" : "Сповіщень немає."}</p>
            ) : (
                <div className="grid gap-2" ref={containerRef}>
                    {items.map((item) => (
                        <div data-id={item.id} data-unread={item.isRead ? "false" : "true"} key={item.id}>
                            <NotificationCard
                                notification={item}
                                now={now}
                                onActivate={activate}
                                onDelete={deleteOne}
                                onToggleRead={toggleRead}
                            />
                        </div>
                    ))}
                </div>
            )}

            {hasMore && (
                <button
                    className="cursor-pointer justify-self-center rounded-am-sm border border-am-border px-4 py-1.5 text-sm text-am-ink transition hover:bg-am-surface-2 disabled:cursor-default disabled:opacity-60"
                    disabled={isLoading}
                    onClick={loadMore}
                    type="button"
                >
                    {isLoading ? "Завантаження…" : "Завантажити ще"}
                </button>
            )}
        </div>
    );
}
