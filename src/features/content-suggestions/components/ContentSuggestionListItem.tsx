"use client";

import Link from "next/link";
import {useState} from "react";
import ContentSuggestionReviewActions from "@/features/content-suggestions/components/ContentSuggestionReviewActions";
import {buttonClasses} from "@/components/ui/button";
import {CONTENT_SUGGESTION_STATUS_LABELS} from "@/lib/content-suggestions/fields";
import type {ContentSuggestionListItem as Suggestion} from "@/lib/data/contentSuggestions";

type Props = {
    showModerationActions?: boolean;
    suggestion: Suggestion;
};

function getProfileHref(nickname: string) {
    return `/profile/${encodeURIComponent(nickname)}`;
}

function formatValue(value: unknown) {
    if (value === null || value === undefined || value === "") {
        return "-";
    }

    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        return String(value);
    }

    return JSON.stringify(value);
}

function getImageUrl(value: unknown) {
    return typeof value === "string" && value.trim() ? value : "";
}

function ImageValue({label, value}: {label: string; value: unknown}) {
    const imageUrl = getImageUrl(value);

    return (
        <div className="grid gap-1">
            <div className="text-xs font-medium uppercase text-am-ink-4">{label}</div>
            <div
                className="aspect-2/3 w-36 rounded-am-md border border-am-border bg-am-surface-2 bg-contain bg-center bg-no-repeat"
                style={imageUrl ? {backgroundImage: `url("${imageUrl.replace(/"/g, '\\"')}")`} : undefined}
            >
                {!imageUrl && (
                    <span className="flex h-full items-center justify-center px-3 text-center text-xs text-am-ink-4">
                        -
                    </span>
                )}
            </div>
        </div>
    );
}

function getStatusClassName(status: string) {
    switch (status) {
        case "APPROVED":
            return "border-am-success-soft bg-am-success-soft text-am-success-ink";
        case "REJECTED":
            return "border-am-danger-soft bg-am-danger-soft text-am-danger-ink";
        default:
            return "border-am-warn-soft bg-am-warn-soft text-am-warn-ink";
    }
}

function getReviewedStatusLabel(status: string) {
    if (status === "APPROVED") return "Схвалено";
    if (status === "REJECTED") return "Відхилено";

    return "";
}

export default function ContentSuggestionListItem({showModerationActions = true, suggestion}: Props) {
    const [open, setOpen] = useState(false);

    return (
        <article className="rounded-am-md border border-am-border bg-am-surface shadow-am-1">
            <div className="flex flex-col gap-3 p-3 text-sm md:flex-row md:items-center md:gap-3 md:px-3 md:py-2">
                <div className="grid min-w-0 flex-1 gap-2 md:grid-cols-[auto_auto_minmax(0,0.9fr)_minmax(0,0.9fr)_minmax(0,1.3fr)_auto_minmax(0,0.8fr)] md:items-center md:gap-3">
                    <div className="flex items-center gap-2 md:contents">
                        <span className="whitespace-nowrap font-semibold text-am-ink">#{suggestion.id}</span>
                        <span className="whitespace-nowrap text-am-ink-3">
                            {new Date(suggestion.createdAt).toLocaleDateString("uk-UA", {timeZone: "Europe/Kyiv"})}
                        </span>
                    </div>
                    <Link
                        className="truncate text-am-primary-ink hover:underline"
                        href={getProfileHref(suggestion.createdBy.nickname)}
                    >
                        {suggestion.createdBy.nickname}
                    </Link>
                    <span className="truncate text-am-ink-3 md:text-am-ink" title={suggestion.fieldLabel}>{suggestion.fieldLabel}</span>
                    <Link className="truncate font-semibold text-am-primary-ink hover:underline" href={suggestion.targetHref}>
                        {suggestion.targetTitle}
                    </Link>
                    <span className={`w-fit rounded-am-xs border px-2 py-0.5 text-xs font-medium ${getStatusClassName(suggestion.status)}`}>
                        {CONTENT_SUGGESTION_STATUS_LABELS[suggestion.status]}
                    </span>
                    {suggestion.status !== "PENDING" && suggestion.reviewedBy ? (
                        <Link
                            className="truncate text-am-primary-ink hover:underline"
                            href={getProfileHref(suggestion.reviewedBy.nickname)}
                        >
                            {suggestion.reviewedBy.nickname}
                        </Link>
                    ) : (
                        <span className="hidden md:block" />
                    )}
                </div>
                <button
                    className={buttonClasses({variant: "outline", size: "sm", className: "w-full shrink-0 md:w-auto"})}
                    onClick={() => setOpen((value) => !value)}
                    type="button"
                >
                    {open ? "Згорнути" : "Розгорнути"}
                </button>
            </div>

            {open && (
                <div className="grid gap-3 border-t border-am-border p-4">
                    <div className="grid gap-3 text-sm">
                        <div>
                            <span className="font-medium">Поле: </span>
                            <span>{suggestion.fieldLabel}</span>
                        </div>
                        {suggestion.isImageSuggestion ? (
                            <>
                                <div>
                                    <span className="font-medium">Було:</span>
                                    <div className="mt-1">
                                        <ImageValue label="" value={suggestion.oldValue} />
                                    </div>
                                </div>
                                <div>
                                    <span className="font-medium">Запропоновано:</span>
                                    <div className="mt-1">
                                        <ImageValue label="" value={suggestion.newValue} />
                                    </div>
                                </div>
                            </>
                        ) : (
                            <>
                                <div>
                                    <span className="font-medium">Було: </span>
                                    <span className="whitespace-pre-wrap break-words">
                                        {suggestion.displayOldValue || formatValue(suggestion.oldValue)}
                                    </span>
                                </div>
                                <div>
                                    <span className="font-medium">Запропоновано: </span>
                                    <span className="whitespace-pre-wrap break-words">
                                        {suggestion.displayNewValue || formatValue(suggestion.newValue)}
                                    </span>
                                </div>
                            </>
                        )}
                    </div>

                    {suggestion.reason && (
                        <div className="text-sm">
                            <div className="text-xs font-medium uppercase text-am-ink-4">Причина</div>
                            <p className="mt-1 whitespace-pre-wrap">{suggestion.reason}</p>
                        </div>
                    )}

                    {showModerationActions && suggestion.titleConflicts.length > 0 && (
                        <div className="rounded-am-md border border-am-warn-soft bg-am-warn-soft p-3 text-sm text-am-warn-ink">
                            <div className="font-semibold">Можливо, цей твір вже є в базі</div>
                            <p className="mt-1 text-am-warn-ink">
                                Система знайшла схожі твори. Перед схваленням перевірте, чи це не дубль або назва іншої частини.
                            </p>
                            <ul className="mt-2 grid gap-2">
                                {suggestion.titleConflicts.map((item) => (
                                    <li
                                        className="flex flex-wrap items-center justify-between gap-2 rounded-am-md border border-am-warn-soft bg-am-surface px-3 py-2"
                                        key={`${item.href}-${item.id}`}
                                    >
                                        <div>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="font-medium text-am-ink">{item.title}</span>
                                                <span className={item.matchType === "exact" ? "text-xs font-semibold text-am-danger-ink" : "text-xs text-am-ink-4"}>
                                                    {item.matchType === "exact" ? "точний збіг" : "схожа назва"}
                                                </span>
                                                <span className="rounded-am-xs border border-am-warn-soft bg-am-warn-soft px-1.5 py-0.5 text-xs font-medium text-am-warn-ink">
                                                    {item.matchedBy}
                                                </span>
                                            </div>
                                            <p className="text-xs text-am-warn-ink">
                                                Збіг: {item.matchedTitle}
                                            </p>
                                            <p className="text-xs text-am-ink-3">
                                                {[item.titleRomaji, item.titleEn, item.kind, item.year, item.status].filter(Boolean).join(" · ")}
                                            </p>
                                        </div>
                                        <Link className="text-sm font-medium text-am-primary-ink hover:underline" href={item.href} target="_blank">
                                            Відкрити
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {suggestion.reviewedBy && (
                        <div className="flex flex-wrap gap-2 text-xs text-am-ink-4">
                            <span>{getReviewedStatusLabel(suggestion.status)}</span>
                            {suggestion.reviewedAt && (
                                <span>{new Date(suggestion.reviewedAt).toLocaleString()}</span>
                            )}
                        </div>
                    )}

                    {suggestion.reviewComment && (
                        <div className="text-sm text-am-ink-3">
                            <b>Коментар модератора:</b> {suggestion.reviewComment}
                        </div>
                    )}

                    {showModerationActions && suggestion.status === "PENDING" && (
                        <ContentSuggestionReviewActions id={suggestion.id} />
                    )}
                </div>
            )}
        </article>
    );
}
