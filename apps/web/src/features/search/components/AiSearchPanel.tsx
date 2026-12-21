"use client";

import {useCallback, useEffect, useRef, useState, type FormEvent} from "react";
import {SearchIcon} from "@/components/ui/icons";
import {useDebouncedGuard} from "@/hooks/useDebouncedGuard";
import AiResultView from "@/features/search/components/AiResultView";
import AiRateBadge from "@/features/search/components/AiRateBadge";
import type {AiHistoryItem, AiRateStatus, AiSearchResult} from "@/features/search/ai-types";

type State = {loading: boolean; error: string | null; result: AiSearchResult | null};

// Запасні приклади (атрибутні — б'ють по каталогу), якщо сервер не передав свої з БД.
const FALLBACK_EXAMPLES = ["аніме з понад 30 серій", "екшн без романтики", "драма після 2020"];

export default function AiSearchPanel({
    initialHistory = [],
    initialQuery = "",
    initialRateStatus = null,
    examplePrompts = FALLBACK_EXAMPLES,
}: {
    initialHistory?: AiHistoryItem[];
    initialQuery?: string;
    initialRateStatus?: AiRateStatus | null;
    examplePrompts?: string[];
}) {
    const [query, setQuery] = useState(initialQuery);
    const [state, setState] = useState<State>({loading: false, error: null, result: null});
    const [history, setHistory] = useState<AiHistoryItem[]>(initialHistory);
    const [rateStatus, setRateStatus] = useState<AiRateStatus | null>(initialRateStatus);
    const ranInitial = useRef(false);

    const runSearch = useCallback(async (value: string) => {
        const trimmed = value.trim();
        if (trimmed.length < 2) {
            return;
        }
        setState({loading: true, error: null, result: null});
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
                setState({loading: false, error: data?.error ?? "Помилка AI-пошуку.", result: null});
                return;
            }
            const result = data as AiSearchResult;
            setState({loading: false, error: null, result});
            if (result.relevant) {
                const cardCount = result.blocks.filter((block) => block.kind === "card").length;
                setHistory((prev) =>
                    [
                        {id: Date.now(), query: trimmed, resultCount: cardCount, createdAt: new Date().toISOString()},
                        ...prev.filter((item) => item.query !== trimmed),
                    ].slice(0, 15),
                );
            }
        } catch {
            setState({loading: false, error: "Не вдалося звʼязатися із сервером.", result: null});
        }
    }, []);

    const {schedule, pending} = useDebouncedGuard(runSearch);

    useEffect(() => {
        if (!ranInitial.current && initialQuery.trim().length >= 2) {
            ranInitial.current = true;
            schedule(initialQuery);
        }
    }, [initialQuery, schedule]);

    function onSubmit(event: FormEvent) {
        event.preventDefault();
        schedule(query);
    }

    function pickExample(value: string) {
        setQuery(value);
        schedule(value);
    }

    async function clearHistory() {
        setHistory([]);
        try {
            await fetch("/api/search/history", {method: "DELETE"});
        } catch {
            // optimistic — мережеву помилку очищення ігноруємо
        }
    }

    const {loading, error, result} = state;
    const busy = loading || pending;
    const showEmpty = !busy && !error && !result;

    return (
        <div className="mx-auto w-full max-w-3xl">
            <div className="mb-5 text-center">
                <div className="mb-2 inline-flex items-center gap-2">
                    <span aria-hidden className="text-2xl leading-none">✨</span>
                    <h1 className="text-2xl font-bold text-am-ink">AI-пошук</h1>
                    <span className="rounded-am-sm bg-am-primary/10 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-am-primary-ink">
                        beta
                    </span>
                </div>
                <p className="mx-auto max-w-lg text-sm text-am-ink-3">
                    Опиши, що шукаєш — сюжет, вайб чи деталі. AI підбере аніме, мангу та повʼязане з нашої бази.
                </p>
            </div>

            <form className="relative" onSubmit={onSubmit}>
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-am-ink-3">
                    <SearchIcon size={18} />
                </span>
                <input
                    aria-label="AI-пошук"
                    autoFocus
                    className="h-12 w-full rounded-am-md border border-am-border bg-am-surface pl-11 pr-28 text-sm text-am-ink shadow-am-1 outline-none transition placeholder:text-am-ink-3 focus:border-am-primary focus:ring-2 focus:ring-am-primary/20"
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Запитай про аніме чи мангу…"
                    value={query}
                />
                <button
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-am-sm bg-am-primary px-4 py-2 text-sm font-semibold text-am-primary-ink transition hover:opacity-90 disabled:opacity-50"
                    disabled={busy || query.trim().length < 2}
                    type="submit"
                >
                    {busy ? "…" : "Спитати"}
                </button>
            </form>

            {rateStatus && (
                <div className="mt-2 text-center">
                    <AiRateBadge status={rateStatus} />
                </div>
            )}

            {history.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-am-ink-3">Нещодавні</span>
                    {history.map((item) => (
                        <button
                            className="max-w-[16rem] truncate rounded-am-sm border border-am-border bg-am-surface-2 px-2 py-1 text-xs text-am-ink-2 transition hover:border-am-primary hover:text-am-ink"
                            key={item.id}
                            onClick={() => pickExample(item.query)}
                            title={item.query}
                            type="button"
                        >
                            {item.query}
                        </button>
                    ))}
                    <button
                        className="ml-auto rounded-am-sm px-2 py-1 text-xs text-am-ink-3 transition hover:text-am-danger"
                        onClick={clearHistory}
                        type="button"
                    >
                        Очистити
                    </button>
                </div>
            )}

            <div className="mt-5">
                {busy && <ResultSkeletons />}
                {error && (
                    <p className="rounded-am-md border border-am-danger/30 bg-am-danger-soft px-3 py-2 text-sm text-am-danger">{error}</p>
                )}
                {result && !busy && <AiResultView result={result} />}
                {showEmpty && examplePrompts.length > 0 && <ExamplePrompts onPick={pickExample} prompts={examplePrompts} />}
            </div>
        </div>
    );
}

// Пульсуючі карти-заглушки під час очікування відповіді.
function ResultSkeletons() {
    return (
        <div aria-hidden className="grid gap-3">
            {[0, 1, 2].map((index) => (
                <div
                    className="flex items-stretch gap-3 overflow-hidden rounded-am-md border border-am-border bg-am-surface"
                    key={index}
                >
                    <span className="h-24 w-16 shrink-0 animate-pulse bg-am-surface-2" />
                    <span className="flex-1 space-y-2 py-3 pr-3">
                        <span className="block h-3.5 w-2/3 animate-pulse rounded-am-sm bg-am-surface-2" />
                        <span className="block h-3 w-1/3 animate-pulse rounded-am-sm bg-am-surface-2" />
                        <span className="block h-3 w-1/2 animate-pulse rounded-am-sm bg-am-surface-2" />
                    </span>
                </div>
            ))}
        </div>
    );
}

// Клікабельні приклади-запити для порожнього стану (приходять із БД через проп).
function ExamplePrompts({prompts, onPick}: {prompts: string[]; onPick: (query: string) => void}) {
    return (
        <div className="py-2">
            <p className="mb-2.5 text-center text-[11px] font-semibold uppercase tracking-wide text-am-ink-3">
                Спробуй запитати
            </p>
            <div className="flex flex-wrap justify-center gap-2">
                {prompts.map((example) => (
                    <button
                        className="rounded-am-md border border-am-border bg-am-surface-2 px-3 py-1.5 text-xs text-am-ink-2 transition hover:border-am-primary hover:text-am-ink"
                        key={example}
                        onClick={() => onPick(example)}
                        type="button"
                    >
                        {example}
                    </button>
                ))}
            </div>
        </div>
    );
}
