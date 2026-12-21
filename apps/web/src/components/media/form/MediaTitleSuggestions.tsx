"use client";

import Link from "next/link";
import {useEffect, useMemo, useRef, useState} from "react";

type MediaType = "anime" | "manga";
type MatchedBy = "romaji" | "ua" | "en" | "jp" | "alt";

type TitleMatch = {
    id: number;
    titleUa: string | null;
    titleRomaji: string;
    titleEn: string | null;
    titleJp: string | null;
    kind: string;
    status: string;
    year: number | null;
    href: string;
    matchType: "exact" | "similar";
    matchedBy: MatchedBy;
    matchedTitle: string;
    score: number;
    decision: "duplicate" | "review" | "related" | "allow";
    reasons: {
        code: string;
        label: string;
        weight: number;
    }[];
};

type TitleCheckResponse = {
    matches?: TitleMatch[];
    error?: string;
};

type Props = {
    type: MediaType;
    titleUa: string;
    titleRomaji: string;
    titleEn: string;
    titleJp: string;
    kind?: string;
    dateRelease?: string;
    episodes?: string;
    duration?: string;
    studioId?: string;
    chapters?: string;
    volumes?: string;
    publisherId?: string;
    excludeId?: number;
    checkToken: number;
};

function getDisplayTitle(match: TitleMatch) {
    return match.titleUa || match.titleRomaji;
}

function getQueryTitle(titleRomaji: string, titleUa: string, titleEn: string, titleJp: string) {
    return titleRomaji.trim() || titleUa.trim() || titleEn.trim() || titleJp.trim();
}

function getMatchedByLabel(matchedBy: MatchedBy) {
    switch (matchedBy) {
        case "romaji":
            return "Romaji";
        case "ua":
            return "Українська";
        case "en":
            return "Англійська";
        case "jp":
            return "Японська";
        case "alt":
            return "Alt";
    }
}

function getDecisionLabel(decision: TitleMatch["decision"]) {
    switch (decision) {
        case "duplicate":
            return "ймовірний дублікат";
        case "review":
            return "потрібна перевірка";
        case "related":
            return "пов'язаний твір";
        case "allow":
            return "низький ризик";
    }
}

function getDecisionClassName(decision: TitleMatch["decision"]) {
    switch (decision) {
        case "duplicate":
            return "text-xs font-semibold text-red-700";
        case "review":
            return "text-xs font-medium text-amber-700";
        case "related":
            return "text-xs font-medium text-blue-700";
        case "allow":
            return "text-xs font-medium text-gray-500";
    }
}

function setOptionalParam(params: URLSearchParams, key: string, value: string | undefined) {
    if (value?.trim()) {
        params.set(key, value.trim());
    }
}

export default function MediaTitleSuggestions({
    type,
    titleUa,
    titleRomaji,
    titleEn,
    titleJp,
    kind,
    dateRelease,
    episodes,
    duration,
    studioId,
    chapters,
    volumes,
    publisherId,
    excludeId,
    checkToken,
}: Props) {
    const [matches, setMatches] = useState<TitleMatch[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");
    const lastQueryRef = useRef("");
    const lastTokenRef = useRef(checkToken);

    const queryTitle = useMemo(() => getQueryTitle(titleRomaji, titleUa, titleEn, titleJp), [titleRomaji, titleUa, titleEn, titleJp]);

    useEffect(() => {
        if (queryTitle.trim().length < 2) {
            lastQueryRef.current = "";
            return;
        }

        const controller = new AbortController();
        const isBlurCheck = checkToken !== lastTokenRef.current;
        lastTokenRef.current = checkToken;
        const timeout = window.setTimeout(async () => {
            if (lastQueryRef.current === queryTitle) return;
            lastQueryRef.current = queryTitle;
            setIsLoading(true);
            setError("");

            try {
                const params = new URLSearchParams({
                    type,
                    title: queryTitle,
                });

                if (excludeId) {
                    params.set("excludeId", String(excludeId));
                }
                setOptionalParam(params, "kind", kind);
                setOptionalParam(params, "dateRelease", dateRelease);
                setOptionalParam(params, "episodes", episodes);
                setOptionalParam(params, "duration", duration);
                setOptionalParam(params, "studioId", studioId);
                setOptionalParam(params, "chapters", chapters);
                setOptionalParam(params, "volumes", volumes);
                setOptionalParam(params, "publisherId", publisherId);

                const response = await fetch(`/api/media/title-check?${params.toString()}`, {
                    signal: controller.signal,
                });
                const data = (await response.json()) as TitleCheckResponse;

                if (!response.ok) {
                    throw new Error(data.error || "Не вдалося перевірити назву");
                }

                setMatches(data.matches ?? []);
            } catch (err) {
                if (err instanceof DOMException && err.name === "AbortError") return;
                setError(err instanceof Error ? err.message : "Не вдалося перевірити назву");
                setMatches([]);
            } finally {
                setIsLoading(false);
            }
        }, isBlurCheck ? 0 : 700);

        return () => {
            controller.abort();
            window.clearTimeout(timeout);
        };
    }, [chapters, checkToken, dateRelease, duration, episodes, excludeId, kind, publisherId, queryTitle, studioId, type, volumes]);

    if (queryTitle.trim().length < 2) return null;
    if (!isLoading && !error && matches.length === 0) return null;

    const hasDuplicateRisk = matches.some((match) => match.decision === "duplicate" || match.decision === "review");

    return (
        <div className="mt-2 border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
            <div className="flex items-center justify-between gap-3">
                <p className="font-semibold">
                    {hasDuplicateRisk ? "Можливо, цей твір вже є в базі" : "Схожі або пов'язані твори"}
                </p>
                {isLoading && <span className="text-xs text-amber-700">Перевірка...</span>}
            </div>

            {error && <p className="mt-2 text-red-700">{error}</p>}

            {matches.length > 0 && (
                <ul className="mt-2 grid gap-2">
                    {matches.map((match) => (
                        <li className="flex flex-wrap items-center justify-between gap-2 border border-amber-200 bg-white px-3 py-2" key={`${match.href}-${match.matchType}`}>
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-medium text-black">{getDisplayTitle(match)}</span>
                                    <span className={match.matchType === "exact" ? "text-xs font-semibold text-red-700" : "text-xs text-gray-500"}>
                                        {match.matchType === "exact" ? "точний збіг" : "схожа назва"}
                                    </span>
                                    <span className="border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-900">
                                        {getMatchedByLabel(match.matchedBy)}
                                    </span>
                                    <span className={getDecisionClassName(match.decision)}>
                                        {getDecisionLabel(match.decision)} · {Math.round(match.score * 100)}%
                                    </span>
                                </div>
                                <p className="text-xs text-amber-800">
                                    Збіг: {match.matchedTitle}
                                </p>
                                <p className="text-xs text-gray-600">
                                    {[match.titleRomaji, match.titleEn, match.kind, match.year, match.status].filter(Boolean).join(" · ")}
                                </p>
                                {match.reasons.length > 0 && (
                                    <p className="text-xs text-gray-500">
                                        {match.reasons.slice(0, 3).map((reason) => reason.label).join(" · ")}
                                    </p>
                                )}
                            </div>
                            <Link className="text-sm font-medium text-blue-700 hover:underline" href={match.href} target="_blank">
                                Відкрити
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
