'use client';

import {useRouter} from "next/navigation";
import {useEffect, useState} from "react";
import ListStatusPicker from "@/components/media/ListStatusPicker";
import {useMediaListStatusSetter} from "@/components/media/UserListStatusProvider";
import {ANIME_LIST_STATUSES, MANGA_LIST_STATUSES} from "@/lib/helpers/mediaList";

type Props = {
    type: "anime" | "manga";
    id: number;
    mediaHref: string;
    // portal=false — меню інлайн (для hover-попапа, щоб не закривався). true — портал (без обрізання overflow).
    portal?: boolean;
};

type ListItem = {
    status: string;
    episodes?: number;
    volumes?: number;
    chapters?: number;
    score?: number | null;
    note?: string | null;
};

type ListItemResponse = {
    error?: string;
    listItem?: ListItem | null;
};

// Швидкий контроль статусу списку в hover-попапі. Кольоровий пікер (інлайн, щоб не закривати попап).
// Зміна статусу зберігає наявний прогрес/оцінку/нотатку; "Не в списку" — прибирає.
export default function MediaQuickListButton({type, id, mediaHref, portal = true}: Props) {
    const router = useRouter();
    const setListStatus = useMediaListStatusSetter();
    const statuses = type === "anime" ? ANIME_LIST_STATUSES : MANGA_LIST_STATUSES;
    const options = statuses.map((status) => ({value: status.value, label: status.label}));

    const [item, setItem] = useState<ListItem | null>(null);
    const [checking, setChecking] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        const controller = new AbortController();

        async function load() {
            try {
                const response = await fetch(`/api/user-list/${type}/${id}`, {signal: controller.signal});

                if (!response.ok) {
                    return;
                }

                const data = (await response.json()) as ListItemResponse;

                if (data.listItem) {
                    setItem(data.listItem);
                }
            } catch {
                // best-effort; реальні помилки покаже дія зміни статусу
            } finally {
                if (!controller.signal.aborted) {
                    setChecking(false);
                }
            }
        }

        void load();

        return () => controller.abort();
    }, [type, id]);

    async function change(status: string) {
        if (saving) {
            return;
        }

        setError("");

        if (status === "") {
            if (!item) {
                return;
            }

            setSaving(true);
            const response = await fetch(`/api/user-list/${type}/${id}`, {method: "DELETE"}).catch(() => null);
            setSaving(false);

            if (response?.ok) {
                setItem(null);
                setListStatus(type, id, null);
            } else if (!response) {
                setError("Помилка мережі");
            } else {
                setError("Не вдалося прибрати");
            }

            return;
        }

        setSaving(true);
        let response: Response;

        try {
            response = await fetch(`/api/user-list/${type}/${id}`, {
                method: "PUT",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({
                    status,
                    episodes: item?.episodes ?? 0,
                    volumes: item?.volumes ?? 0,
                    chapters: item?.chapters ?? 0,
                    score: item?.score ?? null,
                    note: item?.note ?? null,
                }),
            });
        } catch {
            setSaving(false);
            setError("Помилка мережі");
            return;
        }

        if (response.status === 401) {
            router.push(`/auth/login?next=${encodeURIComponent(mediaHref)}`);
            return;
        }

        const data = (await response.json().catch(() => ({}))) as ListItemResponse;
        setSaving(false);

        if (!response.ok) {
            setError(data.error || "Не вдалося зберегти");
            return;
        }

        setItem(data.listItem ?? {status});
        setListStatus(type, id, status);
    }

    return (
        <div className="grid gap-1">
            <ListStatusPicker
                addLabel="Додати в список"
                addValue="Планую"
                disabled={checking || saving}
                onChange={change}
                options={options}
                portal={portal}
                value={item?.status ?? ""}
            />
            {error && <span className="text-[11px] font-medium text-am-danger">{error}</span>}
        </div>
    );
}
