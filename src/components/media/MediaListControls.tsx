'use client';

import Link from "next/link";
import {useRouter} from "next/navigation";
import {FormEvent, useState} from "react";
import {ANIME_LIST_STATUSES, getListStatusTone, MANGA_LIST_STATUSES, type ListStatusTone} from "@/lib/helpers/mediaList";
import {buttonClasses} from "@/components/ui/button";
import {BookmarkIcon, PlusIcon} from "@/components/ui/icons";

const listInputClass = "min-h-9 rounded-am-sm border border-am-border bg-am-surface px-2.5 text-sm text-am-ink outline-none transition focus:border-am-primary disabled:bg-am-surface-2 disabled:text-am-ink-4";

const panelToneClasses: Record<ListStatusTone, string> = {
    primary: "border-am-primary bg-am-surface shadow-am-1",
    secondary: "border-am-secondary bg-am-surface shadow-am-1",
    success: "border-am-success bg-am-surface shadow-am-1",
    warm: "border-am-warn bg-am-surface shadow-am-1",
    danger: "border-am-danger bg-am-surface shadow-am-1",
    neutral: "border-am-border-strong bg-am-surface shadow-am-1",
};

const panelHeaderToneClasses: Record<ListStatusTone, string> = {
    primary: "border-am-primary-soft bg-am-primary-soft text-am-primary-ink",
    secondary: "border-am-secondary-soft bg-am-secondary-soft text-am-secondary-ink",
    success: "border-am-success-soft bg-am-success-soft text-am-success-ink",
    warm: "border-am-warn-soft bg-am-warn-soft text-am-warn-ink",
    danger: "border-am-danger-soft bg-am-danger-soft text-am-danger-ink",
    neutral: "border-am-border bg-am-surface-2 text-am-ink-2",
};

const progressToneClasses: Record<ListStatusTone, string> = {
    primary: "bg-am-primary",
    secondary: "bg-am-secondary",
    success: "bg-am-success",
    warm: "bg-am-warn",
    danger: "bg-am-danger",
    neutral: "bg-am-ink-4",
};

const activeStatusToneClasses: Record<ListStatusTone, string> = {
    primary: "border-am-primary bg-am-primary-soft text-am-primary-ink",
    secondary: "border-am-secondary bg-am-secondary-soft text-am-secondary-ink",
    success: "border-am-success bg-am-success-soft text-am-success-ink",
    warm: "border-am-warn bg-am-warn-soft text-am-warn-ink",
    danger: "border-am-danger bg-am-danger-soft text-am-danger-ink",
    neutral: "border-am-border-strong bg-am-surface-2 text-am-ink",
};

function getStatusButtonClass(status: string, isActive: boolean) {
    if (isActive) {
        return activeStatusToneClasses[getListStatusTone(status)];
    }

    return "border-am-border bg-am-surface text-am-ink-2 hover:border-am-border-strong hover:bg-am-surface-2";
}

function progressButtonClass(tone: ListStatusTone) {
    const activeTone = activeStatusToneClasses[tone];

    return `inline-flex min-h-9 shrink-0 items-center justify-center rounded-am-sm border px-2.5 text-sm font-bold transition hover:brightness-95 disabled:opacity-60 ${activeTone}`;
}

export type MediaListValue = {
    status: string;
    episodes?: number;
    volumes?: number;
    chapters?: number;
    score?: number | null;
    note?: string | null;
    createdAt?: string | Date;
    updatedAt?: string | Date;
};

type Props = {
    type: 'anime' | 'manga';
    id: number;
    isAuthenticated: boolean;
    maxEpisodes?: number | null;
    maxVolumes?: number | null;
    maxChapters?: number | null;
    initialValue?: MediaListValue | null;
};

type SaveResponse = {
    error?: string;
    listItem?: MediaListValue;
};

function clampProgress(value: number, maxValue?: number | null) {
    if (!Number.isFinite(value) || value < 0) return 0;
    return maxValue == null ? value : Math.min(value, maxValue);
}

function parseListDate(value: string | Date | undefined) {
    if (!value) {
        return null;
    }

    const date = value instanceof Date ? value : new Date(value);

    if (Number.isNaN(date.getTime())) {
        return null;
    }

    return date;
}

function formatListDate(value: string | Date | undefined) {
    const date = parseListDate(value);

    if (!date) {
        return null;
    }

    return new Intl.DateTimeFormat("uk-UA", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
    }).format(date);
}

function formatRelativeListDate(value: string | Date | undefined) {
    const date = parseListDate(value);

    if (!date) {
        return null;
    }

    const diffMs = Date.now() - date.getTime();

    if (diffMs < 60_000) {
        return "щойно";
    }

    const minutes = Math.floor(diffMs / 60_000);
    if (minutes < 60) {
        return `${minutes} хв. тому`;
    }

    const hours = Math.floor(minutes / 60);
    if (hours < 24) {
        return `${hours} год. тому`;
    }

    const days = Math.floor(hours / 24);
    if (days < 30) {
        return `${days} д. тому`;
    }

    const months = Math.floor(days / 30);
    if (months < 12) {
        return `${months} м. тому`;
    }

    return `${Math.floor(days / 365)} р. тому`;
}

function getScoreButtonClass(value: number, currentScore: number | null) {
    const isActive = currentScore === value;
    const toneClass =
        value === 10
        ? "border-sky-200 bg-sky-50 text-sky-800"
        : value <= 3
        ? "border-red-200 bg-red-50 text-red-700"
        : value <= 5
        ? "border-orange-200 bg-orange-50 text-orange-800"
        : value <= 7
        ? "border-lime-200 bg-lime-50 text-lime-800"
        : "border-teal-200 bg-teal-50 text-teal-800";

    return [
        "inline-flex min-h-8 items-center justify-center rounded-am-sm border text-xs font-bold transition disabled:opacity-60",
        toneClass,
        isActive ? "border-am-success ring-1 ring-am-success" : "hover:border-am-border-strong",
    ].filter(Boolean).join(" ");
}

export default function MediaListControls({
    type,
    id,
    isAuthenticated,
    maxEpisodes = null,
    maxVolumes = null,
    maxChapters = null,
    initialValue,
}: Props) {
    const router = useRouter();
    const statusOptions = type === 'anime' ? ANIME_LIST_STATUSES : MANGA_LIST_STATUSES;
    const defaultStatus = statusOptions[0].value;
    const completedStatus = type === "anime" ? "Переглянуто" : "Прочитано";

    const [listItem, setListItem] = useState<MediaListValue | null>(initialValue ?? null);
    const [selectedStatus, setSelectedStatus] = useState(listItem?.status ?? defaultStatus);
    const [episodes, setEpisodes] = useState(listItem?.episodes ?? 0);
    const [volumes, setVolumes] = useState(listItem?.volumes ?? 0);
    const [chapters, setChapters] = useState(listItem?.chapters ?? 0);
    const [score, setScore] = useState<number | null>(listItem?.score ?? null);
    const [note, setNote] = useState(listItem?.note ?? "");
    const [isLoading, setIsLoading] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const isCompletedSelected = selectedStatus === completedStatus;
    const progressLabel = type === "anime" ? "епізодів" : "розділів";
    const progressValue = type === "anime" ? episodes : chapters;
    const maxProgress = type === "anime" ? maxEpisodes : maxChapters;
    const updatedAtText = formatRelativeListDate(listItem?.updatedAt);
    const createdAtText = formatListDate(listItem?.createdAt);
    const selectedTone = getListStatusTone(selectedStatus);

    function buildBody(overrides: Partial<MediaListValue> = {}) {
        const status = overrides.status ?? selectedStatus;
        const shouldComplete = status === completedStatus;

        return {
            status,
            episodes: type === "anime" && shouldComplete ? maxEpisodes ?? episodes : overrides.episodes ?? episodes,
            volumes: type === "manga" && shouldComplete ? maxVolumes ?? volumes : overrides.volumes ?? volumes,
            chapters: type === "manga" && shouldComplete ? maxChapters ?? chapters : overrides.chapters ?? chapters,
            score: overrides.score !== undefined ? overrides.score : score,
            note: overrides.note !== undefined ? overrides.note : note,
        };
    }

    async function save(body: Record<string, string | number | null | undefined>) {
        setIsLoading(true);
        setMessage("");
        setError("");

        const response = await fetch(`/api/user-list/${type}/${id}`, {
            method: "PUT",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify(body),
        });
        const data = (await response.json()) as SaveResponse;

        setIsLoading(false);

        if (!response.ok) {
            setError(data.error || "Не вдалося зберегти запис");
            return false;
        }

        const nextListItem = data.listItem ?? null;

        setListItem(nextListItem);
        if (nextListItem) {
            setSelectedStatus(nextListItem.status);
            setEpisodes(nextListItem.episodes ?? 0);
            setVolumes(nextListItem.volumes ?? 0);
            setChapters(nextListItem.chapters ?? 0);
            setScore(nextListItem.score ?? null);
            setNote(nextListItem.note ?? "");
        }
        setMessage("Збережено");
        router.refresh();
        return true;
    }

    async function addToList() {
        await save(buildBody({status: defaultStatus}));
    }

    async function saveStatus(status: string) {
        setSelectedStatus(status);
        await save(buildBody({status}));
    }

    async function incrementProgress() {
        if (isCompletedSelected) return;

        if (type === "anime") {
            const nextEpisodes = clampProgress(episodes + 1, maxEpisodes);
            setEpisodes(nextEpisodes);
            await save(buildBody({episodes: nextEpisodes}));
            return;
        }

        const nextChapters = clampProgress(chapters + 1, maxChapters);
        setChapters(nextChapters);
        await save(buildBody({chapters: nextChapters}));
    }

    async function incrementVolumes() {
        if (isCompletedSelected) return;

        const nextVolumes = clampProgress(volumes + 1, maxVolumes);
        setVolumes(nextVolumes);
        await save(buildBody({volumes: nextVolumes}));
    }

    async function saveScore(nextScore: number) {
        setScore(nextScore);
        await save(buildBody({score: nextScore}));
    }

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        await save(buildBody());
    }

    async function remove() {
        setIsLoading(true);
        setMessage("");
        setError("");

        const response = await fetch(`/api/user-list/${type}/${id}`, {
            method: "DELETE",
        });
        const data = (await response.json()) as { error?: string };

        setIsLoading(false);

        if (!response.ok) {
            setError(data.error || "Не вдалося прибрати зі списку");
            return;
        }

        setListItem(null);
        setSelectedStatus(defaultStatus);
        setEpisodes(0);
        setVolumes(0);
        setChapters(0);
        setScore(null);
        setNote("");
        setMessage("Прибрано зі списку");
        router.refresh();
    }

    if (!isAuthenticated) {
        return (
            <Link className={buttonClasses({variant: "primary", full: true})} href={`/auth/login?next=/${type}/${id}`}>
                <PlusIcon size={15} /> Додати в список
            </Link>
        );
    }

    if (!listItem) {
        return (
            <div className="grid gap-2">
                <button className={buttonClasses({variant: "primary", full: true})} disabled={isLoading} onClick={addToList} type="button">
                    <PlusIcon size={15} /> Додати в список
                </button>
                {message && <p className="text-sm text-am-success-ink">{message}</p>}
                {error && <p className="text-sm text-am-danger">{error}</p>}
            </div>
        );
    }

    return (
        <form className={`overflow-hidden rounded-am-md border ${panelToneClasses[selectedTone]}`} onSubmit={submit}>
            <div className={`grid min-h-10 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b px-3 py-2.5 ${panelHeaderToneClasses[selectedTone]}`}>
                <div className="inline-flex min-w-0 items-center gap-1.5 whitespace-nowrap text-xs font-bold leading-4">
                    <BookmarkIcon className="shrink-0" size={14} /> У вашому списку
                </div>
                {updatedAtText && (
                    <span
                        className="shrink-0 whitespace-nowrap text-right text-xs font-semibold leading-4 text-am-ink-4"
                        title={createdAtText ? `Додано ${createdAtText}` : undefined}
                    >
                        оновлено {updatedAtText}
                    </span>
                )}
            </div>

            <div className="grid gap-2.5 p-3">
            <div className="grid grid-cols-2 gap-1.5">
                {statusOptions.map((status) => {
                    const isActive = selectedStatus === status.value;

                    return (
                        <button
                            className={`min-h-8 rounded-am-sm border px-2 text-xs font-bold transition disabled:opacity-60 ${getStatusButtonClass(status.value, isActive)}`}
                            disabled={isLoading}
                            key={status.value}
                            onClick={() => saveStatus(status.value)}
                            type="button"
                        >
                            {status.label}
                        </button>
                    );
                })}
            </div>

            <div className="grid gap-1.5">
                <div className="text-[13px] font-bold text-am-ink-2">Прогрес</div>
                {type === "anime" ? (
                    <div className="flex items-center gap-2">
                        <input
                            className={`${listInputClass} w-16 text-center font-bold`}
                            disabled={isCompletedSelected}
                            max={maxEpisodes ?? undefined}
                            min={0}
                            name="episodes"
                            onChange={(event) => setEpisodes(clampProgress(Number(event.currentTarget.value), maxEpisodes))}
                            type="number"
                            value={isCompletedSelected ? maxEpisodes ?? episodes : episodes}
                        />
                        <span className="min-w-0 flex-1 truncate text-sm text-am-ink-3">/ {maxEpisodes ?? "?"} {progressLabel}</span>
                        <button
                            className={progressButtonClass(selectedTone)}
                            disabled={isLoading || isCompletedSelected}
                            onClick={incrementProgress}
                            type="button"
                        >
                            +1
                        </button>
                    </div>
                ) : (
                    <div className="grid gap-2">
                        <div className="flex items-center gap-2">
                            <input
                                className={`${listInputClass} w-16 text-center font-bold`}
                                disabled={isCompletedSelected}
                                max={maxVolumes ?? undefined}
                                min={0}
                                name="volumes"
                                onChange={(event) => setVolumes(clampProgress(Number(event.currentTarget.value), maxVolumes))}
                                type="number"
                                value={isCompletedSelected ? maxVolumes ?? volumes : volumes}
                            />
                            <span className="min-w-0 flex-1 truncate text-sm text-am-ink-3">/ {maxVolumes ?? "?"} томів</span>
                            <button
                                className={progressButtonClass(selectedTone)}
                                disabled={isLoading || isCompletedSelected}
                                onClick={incrementVolumes}
                                type="button"
                            >
                                +1
                            </button>
                        </div>
                        <div className="flex items-center gap-2">
                            <input
                                className={`${listInputClass} w-16 text-center font-bold`}
                                disabled={isCompletedSelected}
                                max={maxChapters ?? undefined}
                                min={0}
                                name="chapters"
                                onChange={(event) => setChapters(clampProgress(Number(event.currentTarget.value), maxChapters))}
                                type="number"
                                value={isCompletedSelected ? maxChapters ?? chapters : chapters}
                            />
                            <span className="min-w-0 flex-1 truncate text-sm text-am-ink-3">/ {maxChapters ?? "?"} розділів</span>
                            <button
                                className={progressButtonClass(selectedTone)}
                                disabled={isLoading || isCompletedSelected}
                                onClick={incrementProgress}
                                type="button"
                            >
                                +1
                            </button>
                        </div>
                    </div>
                )}
                {maxProgress != null && (
                    <div className="h-1.5 overflow-hidden rounded-full bg-am-surface-2">
                        <div
                            className={`h-full rounded-full ${progressToneClasses[selectedTone]}`}
                            style={{width: `${Math.min(100, Math.round((progressValue / maxProgress) * 100))}%`}}
                        />
                    </div>
                )}
            </div>

            <div className="grid gap-1.5">
                <div className="text-[13px] font-bold text-am-ink-2">Ваша оцінка</div>
                <div className="grid grid-cols-10 gap-1">
                    {Array.from({length: 10}, (_, index) => index + 1).map((value) => (
                        <button
                            className={getScoreButtonClass(value, score)}
                            disabled={isLoading}
                            key={value}
                            onClick={() => saveScore(value)}
                            type="button"
                        >
                            {value}
                        </button>
                    ))}
                </div>
            </div>

            <details className="group rounded-am-sm border border-am-border bg-am-surface">
                <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between px-2.5 text-[13px] font-bold text-am-ink-2">
                    Нотатки
                    <span className="text-xs font-semibold text-am-primary-ink">{note.trim() ? "є текст" : "додати"}</span>
                </summary>
                <textarea
                    className="min-h-20 w-full resize-y border-t border-am-border bg-am-surface px-2.5 py-2 text-sm font-normal text-am-ink outline-none focus:border-am-primary"
                    name="note"
                    onChange={(event) => setNote(event.currentTarget.value)}
                    value={note}
                />
            </details>

            <div className="grid grid-cols-2 gap-2">
                <button className={buttonClasses({variant: "primary", size: "sm", full: true})} disabled={isLoading} type="submit">
                    Оновити
                </button>
                <button className={buttonClasses({variant: "danger", size: "sm", full: true})} disabled={isLoading} onClick={remove} type="button">
                    Видалити
                </button>
            </div>

            {message && <p className="text-sm text-am-success-ink">{message}</p>}
            {error && <p className="text-sm text-am-danger">{error}</p>}
            </div>
        </form>
    );
}
