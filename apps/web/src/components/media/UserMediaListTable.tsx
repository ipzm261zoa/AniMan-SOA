"use client";

import Image from "next/image";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {useState} from "react";
import ListStatusPicker from "@/components/media/ListStatusPicker";
import {ScoreChip} from "@/components/ui/Badge";
import {buttonClasses} from "@/components/ui/button";
import {EditIcon} from "@/components/ui/icons";
import {getImageSrc} from "@/lib/helpers/display";
import {ANIME_LIST_STATUSES, getListStatusTone, MANGA_LIST_STATUSES, type ListStatusTone} from "@/lib/helpers/mediaList";

type MediaType = "anime" | "manga";

export type UserMediaListEdit = {
    status: string;
    episodes: number;
    volumes: number;
    chapters: number;
    score: number | null;
    note: string | null;
    maxEpisodes: number | null;
    maxVolumes: number | null;
    maxChapters: number | null;
};

// Додаткові дані для режиму «Картки» (переюз MediaInfoPopover).
export type UserMediaListCard = {
    genres: string[];
    studio?: string | null;
    publisher?: string | null;
    episodes?: number | null;
    volumes?: number | null;
    chapters?: number | null;
    rating?: string | null;
};

export type UserMediaListRow = {
    id: number;
    href: string;
    imageUrl: string | null;
    title: string;
    score: number | null;
    mediaStatus: string;
    highlightedMediaStatus: string;
    kind: string;
    year: number | null;
    progress: string[];
    progressPercent: number | null;
    edit?: UserMediaListEdit;
    card?: UserMediaListCard;
};

export type UserMediaListSummaryPart = {
    label: string;
    value: number | string;
};

export type UserMediaListGroup = {
    status: string;
    title: string;
    total: number;
    rows: UserMediaListRow[];
    summary: UserMediaListSummaryPart[];
    loadMoreHref?: string | null;
};

const listStatusClasses: Record<ListStatusTone, string> = {
    primary: "border-am-primary-soft bg-am-primary-soft text-am-primary-ink",
    secondary: "border-am-secondary-soft bg-am-secondary-soft text-am-secondary-ink",
    success: "border-am-success-soft bg-am-success-soft text-am-success-ink",
    warm: "border-am-warn-soft bg-am-warn-soft text-am-warn-ink",
    danger: "border-am-danger-soft bg-am-danger-soft text-am-danger-ink",
    neutral: "border-am-border bg-am-surface-2 text-am-ink-2",
};

// Мобільний — лише # · Тайтл · Тип (решта колонок ховаються через nth-child нижче). Десктоп — повна сітка.
const tableGridClass = "grid grid-cols-[32px_minmax(0,1fr)_auto] sm:grid-cols-[36px_minmax(180px,1fr)_84px_140px_92px_112px_140px_40px]";

function progressLabel(progressHeaders: string[], progress: string[]) {
    return progress.map((value, index) => {
        const label = progressHeaders[index];

        if (!label || progress.length === 1) {
            return value;
        }

        return `${label}: ${value}`;
    }).join(" · ");
}

function clampProgress(value: number, max: number | null) {
    if (!Number.isFinite(value) || value < 0) {
        return 0;
    }

    return max == null ? value : Math.min(value, max);
}

// Смужка прогресу + відсоток (для свого та чужого списку).
function ProgressBar({percent}: {percent: number}) {
    return (
        <div className="flex items-center gap-1.5">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-am-surface-3">
                <div className="h-full rounded-full bg-am-primary" style={{width: `${Math.min(100, percent)}%`}} />
            </div>
            <span className="shrink-0 text-[11px] font-bold tabular-nums text-am-ink-4">{percent}%</span>
        </div>
    );
}

type ProgressField = {
    key: "episodes" | "volumes" | "chapters";
    label: string;
    value: number;
    max: number | null;
    setValue: (value: number) => void;
};

function MediaListRowItem({
    type,
    editable,
    listStatus,
    progressHeaders,
    index,
    row,
    openInNewTab,
}: {
    type: MediaType;
    editable: boolean;
    listStatus: string;
    progressHeaders: string[];
    index: number;
    row: UserMediaListRow;
    openInNewTab: boolean;
}) {
    const router = useRouter();
    const edit = row.edit;
    const canEdit = editable && Boolean(edit);

    const [status, setStatus] = useState(edit?.status ?? listStatus);
    const [episodes, setEpisodes] = useState(edit?.episodes ?? 0);
    const [volumes, setVolumes] = useState(edit?.volumes ?? 0);
    const [chapters, setChapters] = useState(edit?.chapters ?? 0);
    const [score, setScore] = useState<number | null>(edit?.score ?? null);
    const [note, setNote] = useState(edit?.note ?? "");
    const [noteOpen, setNoteOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    // Драфт-рядок для поля прогресу: дозволяє порожнє значення (інакше контрольований number завжди показує 0).
    const [editingKey, setEditingKey] = useState<string | null>(null);
    const [draft, setDraft] = useState("");

    const statusOptions = type === "anime" ? ANIME_LIST_STATUSES : MANGA_LIST_STATUSES;

    // На мобільному завжди компактно (нижча щільність), від sm — звичайна.
    const cellY = "py-1.5 sm:py-3";
    const rowMinH = "min-h-[60px] sm:min-h-[86px]";
    const thumbSize = "h-12 w-9 sm:h-16 sm:w-11";
    const linkTarget = openInNewTab ? "_blank" : undefined;
    const linkRel = openInNewTab ? "noopener noreferrer" : undefined;

    const mediaStatusClass = row.mediaStatus === row.highlightedMediaStatus
        ? "border-am-success-soft bg-am-success-soft text-am-success-ink"
        : "border-am-border bg-am-surface-2 text-am-ink-2";

    const progressFields: ProgressField[] = type === "anime"
        ? [{key: "episodes", label: progressHeaders[0] ?? "Епізодів", value: episodes, max: edit?.maxEpisodes ?? null, setValue: setEpisodes}]
        : [
            {key: "volumes", label: progressHeaders[0] ?? "Томів", value: volumes, max: edit?.maxVolumes ?? null, setValue: setVolumes},
            {key: "chapters", label: progressHeaders[1] ?? "Розділів", value: chapters, max: edit?.maxChapters ?? null, setValue: setChapters},
        ];

    // Відсоток для смужки рахуємо з локального стану, щоб оновлювався без рефрешу.
    const progressMax = type === "anime" ? edit?.maxEpisodes ?? null : edit?.maxChapters ?? null;
    const progressValue = type === "anime" ? episodes : chapters;
    const livePercent = progressMax ? Math.round((progressValue / progressMax) * 100) : null;

    const completedStatus = type === "anime" ? "Переглянуто" : "Прочитано";
    const watchingStatus = type === "anime" ? "Дивлюся" : "Читаю";
    const progressLocked = status === completedStatus;

    async function save(
        overrides: Partial<{status: string; episodes: number; volumes: number; chapters: number; note: string; score: number | null}>,
        options: {refresh?: boolean} = {},
    ) {
        if (!edit) {
            return;
        }

        setSaving(true);
        setError("");

        const body = {
            status: overrides.status ?? status,
            episodes: type === "anime" ? overrides.episodes ?? episodes : 0,
            volumes: type === "manga" ? overrides.volumes ?? volumes : 0,
            chapters: type === "manga" ? overrides.chapters ?? chapters : 0,
            score: overrides.score !== undefined ? overrides.score : score,
            note: overrides.note !== undefined ? overrides.note : note,
        };

        const response = await fetch(`/api/user-list/${type}/${row.id}`, {
            method: "PUT",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify(body),
        });

        setSaving(false);

        if (!response.ok) {
            const data = (await response.json().catch(() => ({}))) as {error?: string};
            setError(data.error || "Не вдалося зберегти");
            return;
        }

        // Оцінку/статус оновлюємо без рефрешу — інакше список пересортовується й елемент «стрибає».
        if (options.refresh !== false) {
            router.refresh();
        }
    }

    function changeProgress(field: ProgressField, next: number) {
        const clamped = clampProgress(next, field.max);
        field.setValue(clamped);

        const overrides = {[field.key]: clamped} as Partial<{status: string; episodes: number; volumes: number; chapters: number}>;

        // Авто-статус: досяг максимуму → переглянуто/прочитано (зі стану «Планую» або «Дивлюся/Читаю»);
        // почав прогрес зі стану «Планую» → дивлюся/читаю.
        const reachedMax = field.max != null && clamped >= field.max;

        let nextStatus: string | null = null;

        if (clamped > 0) {
            if (reachedMax && (status === "Планую" || status === watchingStatus)) {
                nextStatus = completedStatus;
            } else if (status === "Планую") {
                nextStatus = watchingStatus;
            }
        }

        if (nextStatus && nextStatus !== status) {
            setStatus(nextStatus);
            overrides.status = nextStatus;
        }

        void save(overrides, {refresh: false});
    }

    return (
        <div className="border-b border-am-border bg-am-surface last:border-b-0">
            <div className={`${tableGridClass} ${rowMinH} items-center transition hover:bg-am-surface-2 [&>*:nth-child(n+4)]:hidden sm:[&>*:nth-child(n+4)]:block`}>
                <div className={`px-2 ${cellY} text-center text-am-ink-4 tabular-nums`}>{index + 1}</div>
                <div className={`min-w-0 px-2 ${cellY}`}>
                    <Link className="group flex min-w-0 items-center gap-3" href={row.href} rel={linkRel} target={linkTarget}>
                        <span className={`relative ${thumbSize} shrink-0 overflow-hidden rounded-am-sm bg-am-surface-2`}>
                            <Image alt={row.title} className="object-cover" fill loading="lazy" sizes="44px" src={getImageSrc(row)} />
                        </span>
                        <span className="block min-w-0 truncate font-bold text-am-ink transition group-hover:text-am-primary-ink">
                            {row.title}
                        </span>
                    </Link>
                </div>
                <div className={`px-2 ${cellY} text-am-ink-3`}>
                    {row.kind}
                </div>

                <div className={`px-2 ${cellY}`}>
                    {canEdit ? (
                        <div className="grid gap-1">
                            {progressFields.map((field) => {
                                const atMax = field.max != null && field.value >= field.max;

                                return (
                                    <div className="group/prog flex min-h-8 items-center justify-center" key={field.key}>
                                        <span className={`font-bold tabular-nums text-am-ink-2 ${progressLocked ? "" : "group-hover/prog:hidden group-focus-within/prog:hidden"}`}>
                                            {field.value} <span className="font-normal text-am-ink-4">/ {field.max ?? "?"}</span>
                                        </span>
                                        {!progressLocked && (
                                        <div className="hidden items-center gap-1 group-hover/prog:flex group-focus-within/prog:flex">
                                            <input
                                                aria-label={field.label}
                                                className="min-h-7 w-12 min-w-0 rounded-am-sm border border-am-border bg-am-surface px-1 text-center text-sm font-bold tabular-nums text-am-ink outline-none transition focus:border-am-primary"
                                                disabled={saving}
                                                inputMode="numeric"
                                                onBlur={() => {
                                                    changeProgress(field, draft === "" ? 0 : Number(draft));
                                                    setEditingKey(null);
                                                }}
                                                onChange={(event) => {
                                                    const next = event.currentTarget.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
                                                    setDraft(next);
                                                    field.setValue(clampProgress(next === "" ? 0 : Number(next), field.max));
                                                }}
                                                onFocus={(event) => {
                                                    setEditingKey(field.key);
                                                    setDraft(String(field.value));
                                                    event.currentTarget.select();
                                                }}
                                                type="text"
                                                value={editingKey === field.key ? draft : String(field.value)}
                                            />
                                            <button
                                                aria-label={`${field.label} +1`}
                                                className="min-h-7 shrink-0 cursor-pointer rounded-am-sm border border-am-primary-soft bg-am-primary-soft px-1.5 text-xs font-bold text-am-primary-ink transition hover:bg-am-primary hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                                                disabled={saving || atMax}
                                                onClick={() => changeProgress(field, field.value + 1)}
                                                title="+1"
                                                type="button"
                                            >
                                                +1
                                            </button>
                                        </div>
                                        )}
                                    </div>
                                );
                            })}
                            {livePercent != null && <ProgressBar percent={livePercent} />}
                        </div>
                    ) : (
                        <div className="grid gap-1">
                            <div className="text-center font-bold tabular-nums text-am-ink-2">{progressLabel(progressHeaders, row.progress)}</div>
                            {row.progressPercent != null && <ProgressBar percent={row.progressPercent} />}
                        </div>
                    )}
                </div>

                <div className={`px-2 ${cellY} text-center`}>
                    {canEdit ? (
                        <div className="group/score flex min-h-8 items-center justify-center">
                            <span className="group-hover/score:hidden group-focus-within/score:hidden">
                                {score != null ? <ScoreChip score={score} /> : <span className="text-am-ink-4">—</span>}
                            </span>
                            <select
                                aria-label="Оцінка"
                                className="hidden min-h-7 w-full min-w-0 cursor-pointer rounded-am-sm border border-am-border bg-am-surface px-1 text-sm font-bold tabular-nums text-am-ink outline-none transition focus:border-am-primary group-hover/score:block group-focus-within/score:block"
                                disabled={saving}
                                onChange={(event) => {
                                    const next = event.currentTarget.value === "" ? null : Number(event.currentTarget.value);
                                    setScore(next);
                                    void save({score: next}, {refresh: false});
                                }}
                                value={score ?? ""}
                            >
                                <option value="">—</option>
                                {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((value) => (
                                    <option key={value} value={value}>
                                        {value}
                                    </option>
                                ))}
                            </select>
                        </div>
                    ) : (
                        row.score != null ? <ScoreChip score={row.score} /> : <span className="text-am-ink-4">—</span>
                    )}
                </div>

                <div className={`px-2 ${cellY}`}>
                    <span className={`inline-flex max-w-full rounded-full border px-2 py-1 text-xs font-bold ${mediaStatusClass}`}>
                        {row.mediaStatus}
                    </span>
                </div>

                <div className={`px-2 ${cellY}`}>
                    {canEdit ? (
                        <ListStatusPicker
                            disabled={saving}
                            onChange={(next) => {
                                setStatus(next);

                                const overrides = {status: next} as Partial<{status: string; episodes: number; volumes: number; chapters: number}>;

                                // «Переглянуто/Прочитано» → автоматично виставляємо прогрес на максимум.
                                if (next === completedStatus) {
                                    if (type === "anime" && edit?.maxEpisodes != null) {
                                        setEpisodes(edit.maxEpisodes);
                                        overrides.episodes = edit.maxEpisodes;
                                    }

                                    if (type === "manga" && edit?.maxVolumes != null) {
                                        setVolumes(edit.maxVolumes);
                                        overrides.volumes = edit.maxVolumes;
                                    }

                                    if (type === "manga" && edit?.maxChapters != null) {
                                        setChapters(edit.maxChapters);
                                        overrides.chapters = edit.maxChapters;
                                    }
                                }

                                void save(overrides, {refresh: false});
                            }}
                            options={statusOptions}
                            value={status}
                        />
                    ) : (
                        <span className={`inline-flex max-w-full rounded-full border px-2 py-1 text-xs font-bold ${listStatusClasses[getListStatusTone(listStatus)]}`}>
                            {listStatus}
                        </span>
                    )}
                </div>

                <div className={`px-1 ${cellY}`}>
                    {canEdit && (
                        <button
                            aria-label="Нотатка"
                            aria-pressed={noteOpen}
                            className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-am-sm border transition ${
                                note.trim()
                                    ? "border-am-primary-soft bg-am-primary-soft text-am-primary-ink"
                                    : "border-am-border bg-am-surface text-am-ink-4 hover:bg-am-surface-2 hover:text-am-ink"
                            }`}
                            onClick={() => setNoteOpen((value) => !value)}
                            title={note.trim() ? "Редагувати нотатку" : "Додати нотатку"}
                            type="button"
                        >
                            <EditIcon size={15} />
                        </button>
                    )}
                </div>
            </div>

            {canEdit && noteOpen && (
                <div className="border-t border-am-border bg-am-surface-2 px-4 py-3">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-am-ink-3">Нотатка · {row.title}</div>
                    <textarea
                        className="mt-1.5 min-h-20 w-full resize-y rounded-am-sm border border-am-border bg-am-surface px-2.5 py-2 text-sm text-am-ink outline-none transition focus:border-am-primary"
                        disabled={saving}
                        onChange={(event) => setNote(event.currentTarget.value)}
                        placeholder="Ваша приватна нотатка до тайтлу…"
                        value={note}
                    />
                    <div className="mt-2 flex items-center gap-2">
                        <button
                            className={buttonClasses({variant: "primary", size: "sm"})}
                            disabled={saving}
                            onClick={async () => {
                                await save({note});
                                setNoteOpen(false);
                            }}
                            type="button"
                        >
                            Зберегти
                        </button>
                        <button
                            className={buttonClasses({variant: "ghost", size: "sm"})}
                            disabled={saving}
                            onClick={() => {
                                setNote(edit?.note ?? "");
                                setNoteOpen(false);
                            }}
                            type="button"
                        >
                            Скасувати
                        </button>
                        {error && <span className="text-xs font-medium text-am-danger">{error}</span>}
                    </div>
                </div>
            )}

            {canEdit && error && !noteOpen && (
                <div className="border-t border-am-border bg-am-danger-soft px-4 py-1.5 text-xs font-medium text-am-danger">{error}</div>
            )}
        </div>
    );
}

// Тіло таблиці однієї секції статусу: рядок заголовків колонок + рядки тайтлів.
export function UserMediaListTableBody({
    type,
    editable,
    group,
    progressHeaders,
    openInNewTab,
}: {
    type: MediaType;
    editable: boolean;
    group: UserMediaListGroup;
    progressHeaders: string[];
    openInNewTab: boolean;
}) {
    if (group.rows.length === 0) {
        return null;
    }

    return (
        <div className="text-sm sm:min-w-[760px]">
            <div className={`${tableGridClass} border-b border-am-border bg-am-surface-2 text-[11px] font-bold uppercase tracking-wide text-am-ink-3 [&>*:nth-child(n+4)]:hidden sm:[&>*:nth-child(n+4)]:block`}>
                <div className="px-2 py-2.5 text-center">#</div>
                <div className="px-2 py-2.5">Тайтл</div>
                <div className="px-2 py-2.5">Тип</div>
                <div className="px-2 py-2.5 text-center">Прогрес</div>
                <div className="px-2 py-2.5 text-center">Оцінка</div>
                <div className="px-2 py-2.5">Статус серіалу</div>
                <div className="px-2 py-2.5">Статус списку</div>
                <div className="px-2 py-2.5" />
            </div>
            {group.rows.map((row, index) => (
                <MediaListRowItem
                    editable={editable}
                    index={index}
                    key={row.id}
                    listStatus={group.status}
                    openInNewTab={openInNewTab}
                    progressHeaders={progressHeaders}
                    row={row}
                    type={type}
                />
            ))}
        </div>
    );
}
