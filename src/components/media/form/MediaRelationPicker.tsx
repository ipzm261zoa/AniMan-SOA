"use client";

import Image from "next/image";
import {useCallback, useMemo} from "react";
import {useDebouncedSearch} from "@/hooks/useDebouncedSearch";
import {getImageSrc, getMediaTitle, joinDisplayValues} from "@/lib/helpers/display";
import {MEDIA_RELATION_TYPE_OPTIONS} from "@/lib/helpers/mediaRelations";
import {
    MediaRelationOption,
    MediaRelationSelection,
    MediaRelationTargetType,
    MediaRelationTypeValue,
} from "@/types/form/mediaRelation";

type Props = {
    currentId?: number;
    currentType: MediaRelationTargetType;
    value: MediaRelationSelection[];
    onChange: (relations: MediaRelationSelection[]) => void;
};

type SearchResponse = {
    media?: MediaRelationOption[];
};

function getTypeLabel(type: MediaRelationTargetType) {
    return type === "anime" ? "Аніме" : "Манга";
}

function getReleaseYear(dateRelease: Date | string | null) {
    if (!dateRelease) return null;

    const date = new Date(dateRelease);
    return Number.isNaN(date.getTime()) ? null : date.getFullYear();
}

export default function MediaRelationPicker({currentId, currentType, onChange, value}: Props) {
    const selectedKeys = useMemo(() => (
        new Set(value.map((item) => `${item.targetType}:${item.targetId}`))
    ), [value]);
    const getSearchUrl = useCallback((query: string) => {
        const params = new URLSearchParams({q: query, excludeType: currentType});
        if (currentId) {
            params.set("excludeId", String(currentId));
        }

        return `/api/media/search?${params.toString()}`;
    }, [currentId, currentType]);
    const parseSearchResults = useCallback((data: SearchResponse) => data.media ?? [], []);
    const getSearchError = useCallback(() => "Не вдалося знайти твори", []);
    const {
        canSearch,
        clearSearch,
        error,
        loading,
        query,
        results,
        setQuery,
    } = useDebouncedSearch<SearchResponse, MediaRelationOption>({
        getErrorMessage: getSearchError,
        getUrl: getSearchUrl,
        parseResults: parseSearchResults,
    });

    const addRelation = (target: MediaRelationOption) => {
        const selectedKey = `${target.type}:${target.id}`;
        if (selectedKeys.has(selectedKey) || target.disabled) return;

        onChange([
            ...value,
            {
                target,
                targetId: target.id,
                targetType: target.type,
                relationType: "OTHER",
                note: null,
            },
        ]);
        clearSearch();
    };

    const removeRelation = (targetType: MediaRelationTargetType, targetId: number) => {
        onChange(value.filter((item) => item.targetType !== targetType || item.targetId !== targetId));
    };

    const updateRelation = (
        targetType: MediaRelationTargetType,
        targetId: number,
        patch: Partial<Pick<MediaRelationSelection, "note" | "relationType">>,
    ) => {
        onChange(value.map((item) => (
            item.targetType === targetType && item.targetId === targetId
                ? {...item, ...patch}
                : item
        )));
    };

    return (
        <div className="flex flex-col gap-3">
            <div>
                <label htmlFor="mediaRelationSearch">Пошук пов’язаного твору: </label>
                <input
                    className="input"
                    id="mediaRelationSearch"
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Naruto, JoJo, One Piece..."
                    type="search"
                    value={query}
                />
            </div>

            {canSearch && loading && <p className="text-sm text-gray-500">Пошук...</p>}
            {canSearch && error && <p className="text-sm text-red-600">{error}</p>}

            {canSearch && results.length > 0 && (
                <div className="max-h-65 overflow-y-auto border border-gray-200 bg-white">
                    {results.map((item) => {
                        const title = getMediaTitle(item, "Без назви");
                        const isSelected = selectedKeys.has(`${item.type}:${item.id}`);
                        const isDisabled = isSelected || Boolean(item.disabled);
                        const releaseYear = getReleaseYear(item.dateRelease);

                        return (
                            <button
                                className="flex w-full items-center gap-3 border-b border-gray-100 p-2 text-left hover:bg-gray-50 disabled:cursor-default disabled:opacity-50"
                                disabled={isDisabled}
                                key={`${item.type}-${item.id}`}
                                onClick={() => addRelation(item)}
                                type="button"
                            >
                                <span className="block h-14 w-10 shrink-0 overflow-hidden bg-gray-100">
                                    <Image
                                        alt={title}
                                        className="h-full w-full object-cover"
                                        height={56}
                                        src={getImageSrc(item)}
                                        width={40}
                                    />
                                </span>
                                <span className="min-w-0">
                                    <span className="block truncate text-sm font-medium">{title}</span>
                                    <span className="block truncate text-xs text-gray-500">
                                        {joinDisplayValues([getTypeLabel(item.type), item.kind, releaseYear?.toString()])}
                                    </span>
                                </span>
                                <span className="ml-auto text-xs text-blue-700">
                                    {isSelected ? "Додано" : item.disabledReason ?? "Додати"}
                                </span>
                            </button>
                        );
                    })}
                </div>
            )}

            <div className="flex flex-col gap-2">
                {value.length > 0 ? (
                    value.map((item) => {
                        const title = getMediaTitle(item.target, "Без назви");

                        return (
                            <div
                                className="border border-gray-200 bg-white p-2"
                                key={`${item.targetType}-${item.targetId}`}
                            >
                                <div className="flex items-start gap-3">
                                    <div className="block h-16 w-11 shrink-0 overflow-hidden bg-gray-100">
                                        <Image
                                            alt={title}
                                            className="h-full w-full object-cover"
                                            height={64}
                                            src={getImageSrc(item.target)}
                                            width={44}
                                        />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="line-clamp-2 break-words text-sm font-semibold">{title}</p>
                                        <p className="break-words text-xs text-gray-500">
                                            {getTypeLabel(item.targetType)} / {item.target.kind}
                                        </p>
                                    </div>
                                    <button
                                        className="shrink-0 text-sm text-red-600 hover:underline"
                                        onClick={() => removeRelation(item.targetType, item.targetId)}
                                        type="button"
                                    >
                                        Видалити
                                    </button>
                                </div>
                                <div className="mt-2 grid gap-2">
                                    <select
                                        className="input w-full"
                                        onChange={(event) => updateRelation(
                                            item.targetType,
                                            item.targetId,
                                            {relationType: event.target.value as MediaRelationTypeValue},
                                        )}
                                        value={item.relationType}
                                    >
                                        {MEDIA_RELATION_TYPE_OPTIONS.map((option) => {
                                            const optionDisabled = option.value === "ADAPTATION"
                                                && item.targetType === currentType;

                                            return (
                                                <option
                                                    disabled={optionDisabled}
                                                    key={option.value}
                                                    value={option.value}
                                                >
                                                    {option.label}
                                                </option>
                                            );
                                        })}
                                    </select>
                                    <textarea
                                        className="input w-full resize-y rounded-[3px] min-h-[48] max-h-[120]"
                                        onChange={(event) => updateRelation(
                                            item.targetType,
                                            item.targetId,
                                            {note: event.target.value},
                                        )}
                                        placeholder="Примітка"
                                        value={item.note ?? ""}
                                    />
                                </div>
                            </div>
                        );
                    })
                ) : (
                    <p className="text-sm text-gray-500">Пов’язані твори ще не вибрані.</p>
                )}
            </div>
        </div>
    );
}
