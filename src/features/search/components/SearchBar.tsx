"use client";

import Image from "next/image";
import {usePathname, useRouter, useSearchParams} from "next/navigation";
import {useCallback, useRef, useState, type ChangeEvent, type KeyboardEvent} from "react";
import {SearchIcon} from "@/components/ui/icons";
import MediaListIndicator from "@/components/media/MediaListIndicator";
import {getImageSrc} from "@/lib/helpers/display";
import {useDebouncedSearch} from "@/hooks/useDebouncedSearch";
import {useDebouncedGuard} from "@/hooks/useDebouncedGuard";
import {getSearchTypeFromPath, SEARCH_ENTITIES, type SearchEntityType, type SearchResult} from "@/features/search/types";
import AiResultView from "@/features/search/components/AiResultView";
import AiRateBadge from "@/features/search/components/AiRateBadge";
import type {AiRateStatus, AiSearchResult} from "@/features/search/ai-types";

type SearchResponse = {
    results: SearchResult[];
};

type AiState = {loading: boolean; error: string | null; result: AiSearchResult | null};

// Пошук у хедері. Desktop — інлайн-поле + випадайка під ним (фон затемнюється).
// Mobile — кнопка-іконка, що відкриває повноекранний пошук (input + результати на всю ширину).
export default function SearchBar() {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const desktopInputRef = useRef<HTMLInputElement>(null);
    const mobileInputRef = useRef<HTMLInputElement>(null);

    const onCatalog = getSearchTypeFromPath(pathname) !== null;
    const urlQuery = onCatalog ? (searchParams.get("q") ?? "") : "";

    const desiredType = getSearchTypeFromPath(pathname) ?? "anime";
    const [type, setType] = useState<SearchEntityType>(desiredType);
    const [open, setOpen] = useState(false);
    const [aiMode, setAiMode] = useState(false);
    const [aiState, setAiState] = useState<AiState>({loading: false, error: null, result: null});
    const [rateStatus, setRateStatus] = useState<AiRateStatus | null>(null);

    const getUrl = useCallback((value: string) => `/api/search?type=${type}&q=${encodeURIComponent(value)}`, [type]);
    const getErrorMessage = useCallback(() => "Помилка пошуку", []);
    const parseResults = useCallback((data: SearchResponse) => data.results, []);

    const {query, setQuery, results, loading, error, canSearch} = useDebouncedSearch<SearchResponse, SearchResult>({
        getErrorMessage,
        getUrl,
        initialQuery: urlQuery,
        parseResults,
    });

    // Скидаємо поле/тип при зміні маршруту — коригування стану під час рендера (без ефекту; введення не чіпає).
    const routeKey = `${pathname}::${urlQuery}`;
    const [syncedRoute, setSyncedRoute] = useState(routeKey);
    if (syncedRoute !== routeKey) {
        setSyncedRoute(routeKey);
        setType(desiredType);
        setQuery(urlQuery);
        setOpen(false);
    }

    const activeEntity = SEARCH_ENTITIES.find((entity) => entity.type === type) ?? SEARCH_ENTITIES[0];

    // Анти-спам для AI: debounce + in-flight guard (runAi — підняте оголошення функції нижче).
    const {schedule: scheduleAi, pending: aiPending} = useDebouncedGuard(runAi);
    const aiBusy = aiState.loading || aiPending;

    function focusInput() {
        desktopInputRef.current?.focus();
        mobileInputRef.current?.focus();
    }

    function goToResult(href: string) {
        setOpen(false);
        router.push(href);
    }

    function goToCatalog() {
        if (!canSearch) return;
        setOpen(false);
        router.push(`${activeEntity.basePath}?q=${encodeURIComponent(query.trim())}`);
    }

    function clearQuery() {
        setQuery("");
        const params = new URLSearchParams(searchParams.toString());
        params.delete("q");
        params.delete("page");
        const queryString = params.toString();
        router.push(queryString ? `${pathname}?${queryString}` : pathname);
        focusInput();
    }

    function cancelSearch() {
        setOpen(false);
        setQuery(urlQuery);
    }

    function onInputChange(event: ChangeEvent<HTMLInputElement>) {
        setQuery(event.target.value);
        setOpen(true);
    }

    function onInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
        if (event.key === "Escape") {
            cancelSearch();
        }
        if (event.key === "Enter") {
            event.preventDefault();
            if (aiMode) {
                setOpen(true);
                scheduleAi(query);
            } else {
                goToCatalog();
            }
        }
    }

    function goToAiSearch() {
        setOpen(false);
        const trimmed = query.trim();
        router.push(trimmed ? `/search/ai?q=${encodeURIComponent(trimmed)}` : "/search/ai");
    }

    // Швидкий AI-запит прямо у випадайці хедера (без переходу на сторінку).
    async function runAi(value: string) {
        const trimmed = value.trim();
        if (trimmed.length < 2) return;
        setOpen(true);
        setAiState({loading: true, error: null, result: null});
        try {
            const response = await fetch("/api/search/ai", {
                body: JSON.stringify({query: trimmed}),
                headers: {"Content-Type": "application/json"},
                method: "POST",
            });
            const data = await response.json().catch(() => null);
            const nextRate = (data as {rateStatus?: AiRateStatus} | null)?.rateStatus;
            if (nextRate) {
                setRateStatus(nextRate);
            }
            if (!response.ok) {
                setAiState({loading: false, error: data?.error ?? "Помилка AI-пошуку.", result: null});
                return;
            }
            setAiState({loading: false, error: null, result: data as AiSearchResult});
        } catch {
            setAiState({loading: false, error: "Не вдалося звʼязатися із сервером.", result: null});
        }
    }

    // Підвантажує поточну квоту для індикатора (при вході в AI-режим).
    async function loadRateStatus() {
        try {
            const response = await fetch("/api/search/ai/limits");
            if (!response.ok) return;
            const data = await response.json().catch(() => null);
            if (data && typeof data.userDay === "number") {
                setRateStatus(data as AiRateStatus);
            }
        } catch {
            // індикатор не критичний — тихо ігноруємо
        }
    }

    const panel = (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden sm:flex-row">
            <div className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-am-border p-2 sm:w-44 sm:flex-col sm:gap-0 sm:overflow-x-visible sm:overflow-y-auto sm:border-b-0 sm:border-r sm:p-0 sm:py-1.5">
                <p className="hidden px-3 pb-1 text-[10px] font-bold uppercase tracking-wide text-am-ink-3 sm:block">Шукати в</p>
                {SEARCH_ENTITIES.map((entity) => (
                    <button
                        className={`cursor-pointer shrink-0 whitespace-nowrap rounded-am-sm px-2.5 py-1 text-[13px] transition sm:w-full sm:rounded-none sm:px-3 sm:py-1.5 sm:text-left ${!aiMode && entity.type === type ? "bg-am-primary font-semibold text-white" : "bg-am-surface-2 text-am-ink hover:bg-am-border sm:bg-transparent sm:hover:bg-am-surface-2"}`}
                        key={entity.type}
                        onClick={() => {
                            setAiMode(false);
                            setType(entity.type);
                            focusInput();
                        }}
                        type="button"
                    >
                        {entity.label}
                    </button>
                ))}
                <button
                    aria-pressed={aiMode}
                    className={`flex cursor-pointer shrink-0 items-center gap-1 whitespace-nowrap rounded-am-sm px-2.5 py-1 text-[13px] font-semibold transition sm:mt-1 sm:w-full sm:rounded-none sm:border-t sm:border-am-border sm:px-3 sm:py-1.5 sm:text-left ${aiMode ? "bg-am-primary text-white" : "bg-am-primary/10 text-am-primary-ink hover:bg-am-primary/20 sm:bg-transparent sm:hover:bg-am-surface-2"}`}
                    onClick={() => {
                        const next = !aiMode;
                        setAiMode(next);
                        if (next) void loadRateStatus();
                        focusInput();
                    }}
                    type="button"
                >
                    ✨ AI-пошук
                </button>
            </div>

            {aiMode ? (
                <div className="min-h-0 flex-1 overflow-y-auto p-3">
                    {rateStatus && <AiRateBadge className="mb-2" status={rateStatus} />}
                    {aiBusy && <p className="py-8 text-center text-sm text-am-ink-3">AI думає…</p>}
                    {aiState.error && (
                        <p className="rounded-am-md border border-am-danger/30 bg-am-danger-soft px-3 py-2 text-sm text-am-danger">{aiState.error}</p>
                    )}
                    {!aiBusy && !aiState.error && aiState.result && <AiResultView result={aiState.result} />}
                    {!aiBusy && !aiState.error && !aiState.result && (
                        <p className="py-8 text-center text-sm text-am-ink-3">Опиши, що шукаєш, і натисни Enter — напр. «аніме студії MAPPA».</p>
                    )}
                    <div className="mt-3 text-right">
                        <button className="cursor-pointer text-xs font-semibold text-am-primary-ink hover:underline" onClick={goToAiSearch} type="button">
                            Відкрити на сторінці ↗
                        </button>
                    </div>
                </div>
            ) : (
                <div className="min-h-0 flex-1 overflow-y-auto">
                {canSearch && (
                    <button
                        className="flex w-full cursor-pointer items-center gap-2 border-b border-am-border px-3 py-2 text-left text-[13px] font-semibold text-am-primary-ink transition hover:bg-am-surface-2"
                        onClick={goToCatalog}
                        type="button"
                    >
                        <SearchIcon size={14} />
                        Показати всі «{query.trim()}» в «{activeEntity.label}»
                    </button>
                )}
                {loading && <p className="px-3 py-4 text-center text-sm text-am-ink-3">Пошук…</p>}
                {error && <p className="px-3 py-4 text-center text-sm text-red-500">{error}</p>}
                {canSearch && !loading && !error && results.length === 0 && (
                    <p className="px-3 py-4 text-center text-sm text-am-ink-3">Нічого не знайдено</p>
                )}
                {!canSearch && (
                    <p className="px-3 py-4 text-center text-sm text-am-ink-3">Почніть вводити, щоб шукати в «{activeEntity.label}».</p>
                )}
                <ul>
                    {results.map((result) => (
                        <li key={`${type}-${result.id}`}>
                            <button
                                className="flex w-full cursor-pointer items-start gap-3 px-3 py-2 text-left transition hover:bg-am-surface-2"
                                onClick={() => goToResult(result.href)}
                                type="button"
                            >
                                <span className="relative h-16 w-11 shrink-0 overflow-hidden rounded-am-sm bg-am-surface-2">
                                    <Image alt="" className="object-cover" fill sizes="44px" src={getImageSrc(result)} />
                                    {(type === "anime" || type === "manga") && <MediaListIndicator id={result.id} type={type} />}
                                </span>
                                <span className="min-w-0 flex-1 py-0.5">
                                    <span className="block truncate text-sm font-medium text-am-ink">
                                        {result.subtitle && result.subtitle !== result.title ? `${result.title} / ${result.subtitle}` : result.title}
                                    </span>
                                    {result.meta && (
                                        <>
                                            <span className="mt-0.5 block truncate text-xs text-am-ink-3">
                                                {[result.meta.kind, result.meta.year, result.meta.status, result.meta.score != null ? `★ ${result.meta.score}` : null].filter(Boolean).join(" · ")}
                                            </span>
                                            {(result.meta.studio || (result.meta.genres && result.meta.genres.length > 0)) && (
                                                <span className="block truncate text-xs text-am-ink-3">
                                                    {[result.meta.studio, result.meta.genres && result.meta.genres.length > 0 ? result.meta.genres.slice(0, 3).join(", ") : null].filter(Boolean).join(" · ")}
                                                </span>
                                            )}
                                        </>
                                    )}
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
                </div>
            )}
        </div>
    );

    return (
        <>
            <div className={`relative hidden min-w-0 flex-1 sm:block ${open ? "z-50" : ""}`}>
                {open && <div aria-hidden="true" className="fixed inset-0 bg-black/40" onClick={cancelSearch} />}
                <div className="relative z-10">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-am-header-ink-dim">
                        <SearchIcon size={15} />
                    </span>
                    <input
                        aria-label="Пошук"
                        className="h-9 w-full rounded-am-sm border border-white/10 bg-white/5 pl-9 pr-9 text-[13px] text-am-header-ink outline-none transition placeholder:text-am-header-ink-dim focus:border-am-primary focus:bg-white/10"
                        onChange={onInputChange}
                        onFocus={() => setOpen(true)}
                        onKeyDown={onInputKeyDown}
                        placeholder={aiMode ? "Запитай AI про аніме…" : "Знайти аніме, мангу, персонажа…"}
                        ref={desktopInputRef}
                        type="text"
                        value={query}
                    />
                    {query && (
                        <button
                            aria-label="Очистити пошук"
                            className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-am-header-ink-dim transition hover:text-am-header-ink"
                            onClick={clearQuery}
                            type="button"
                        >
                            ✕
                        </button>
                    )}
                </div>
                {open && (
                    <div className="absolute left-0 top-[calc(100%+6px)] z-20 flex max-h-[70vh] w-full max-w-[calc(100vw-1rem)] overflow-hidden rounded-am-md border border-am-border bg-am-surface text-am-ink shadow-am-1">
                        {panel}
                    </div>
                )}
            </div>

            <div className="ml-auto sm:hidden">
                <button
                    aria-label="Пошук"
                    className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-am-sm text-am-header-ink transition hover:bg-white/10"
                    onClick={() => setOpen(true)}
                    type="button"
                >
                    <SearchIcon size={18} />
                </button>
                {open && (
                    <div className="fixed inset-0 z-50 flex flex-col bg-am-surface text-am-ink">
                        <div className="flex h-12 shrink-0 items-center gap-2 border-b border-am-border pl-3 pr-2">
                            <div className="relative flex-1">
                                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-am-ink-3">
                                    <SearchIcon size={15} />
                                </span>
                                <input
                                    aria-label="Пошук"
                                    autoFocus
                                    className="h-9 w-full rounded-am-sm border border-am-border bg-am-surface-2 pl-9 pr-3 text-[13px] text-am-ink outline-none placeholder:text-am-ink-3 focus:border-am-primary"
                                    onChange={onInputChange}
                                    onKeyDown={onInputKeyDown}
                                    placeholder={aiMode ? "Запитай AI про аніме…" : "Знайти аніме, мангу, персонажа…"}
                                    ref={mobileInputRef}
                                    type="text"
                                    value={query}
                                />
                            </div>
                            <button
                                aria-label="Закрити пошук"
                                className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-am-sm text-am-ink-3 transition hover:bg-am-surface-2 hover:text-am-ink"
                                onClick={cancelSearch}
                                type="button"
                            >
                                ✕
                            </button>
                        </div>
                        {panel}
                    </div>
                )}
            </div>
        </>
    );
}
