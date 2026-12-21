"use client";

import {useRouter} from "next/navigation";
import {useState} from "react";
import ListStatusPicker from "@/components/media/ListStatusPicker";
import type {NotificationListItem} from "@/features/notifications/data/notifications";
import {ANIME_LIST_STATUSES} from "@/lib/helpers/mediaList";

const STATUS_OPTIONS = ANIME_LIST_STATUSES.map((status) => ({value: status.value, label: status.label}));

// Компактний кольоровий контрол статусу прямо з картки сповіщення.
// Зберігає наявні епізоди/оцінку/нотатку, щоб не обнулити прогрес.
export default function NotificationListControl({
    animeId,
    initial,
}: {
    animeId: number;
    initial: NotificationListItem | null;
}) {
    const router = useRouter();
    const [item, setItem] = useState<NotificationListItem | null>(initial);
    const [isLoading, setIsLoading] = useState(false);

    async function change(status: string) {
        if (isLoading) {
            return;
        }

        if (status === "") {
            if (!item) {
                return;
            }

            setIsLoading(true);
            const response = await fetch(`/api/user-list/anime/${animeId}`, {method: "DELETE"});
            setIsLoading(false);

            if (response.ok) {
                setItem(null);
                router.refresh();
            }

            return;
        }

        setIsLoading(true);
        const response = await fetch(`/api/user-list/anime/${animeId}`, {
            method: "PUT",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({
                status,
                episodes: item?.episodes ?? 0,
                score: item?.score ?? null,
                note: item?.note ?? null,
            }),
        });
        const data = (await response.json()) as {listItem?: NotificationListItem | null};
        setIsLoading(false);

        if (response.ok && data.listItem) {
            setItem(data.listItem);
            router.refresh();
        }
    }

    return (
        <div className="w-48 max-w-full">
            <ListStatusPicker
                addLabel="Додати в список"
                addValue="Планую"
                disabled={isLoading}
                onChange={change}
                options={STATUS_OPTIONS}
                value={item?.status ?? ""}
            />
        </div>
    );
}
