"use client";

import Link from "next/link";
import type {ReactNode} from "react";
import type {UserMediaListGroup, UserMediaListSummaryPart} from "@/components/media/UserMediaListTable";
import {getListStatusTone, LIST_STATUS_HEADER_CLASS} from "@/lib/helpers/mediaList";

function GroupSummary({summary}: {summary: UserMediaListSummaryPart[]}) {
    if (summary.length === 0) {
        return null;
    }

    return (
        <p className="mt-2 text-sm text-am-ink-3">
            {summary.map((part, index) => (
                <span key={part.label}>
                    {index > 0 && <span className="mx-2 text-am-ink-4">/</span>}
                    {part.label}: <b className="text-am-ink-2">{part.value}</b>
                </span>
            ))}
        </p>
    );
}

// Обгортка секції статусу: спільна для режимів «Список» і «Картки».
// Заголовок у тоні статусу, згортання, «завантажити ще» та підсумок; тіло передається через children.
export default function MediaListSection({
    group,
    collapsed,
    onToggle,
    children,
}: {
    group: UserMediaListGroup;
    collapsed: boolean;
    onToggle: () => void;
    children: ReactNode;
}) {
    const remaining = group.total - group.rows.length;
    const tone = getListStatusTone(group.status);

    return (
        <section className="rounded-am-md border border-am-border bg-am-surface shadow-am-1">
            <header className={`flex min-h-10 items-center justify-between border-b border-am-border px-4 text-sm font-bold ${LIST_STATUS_HEADER_CLASS[tone]}`}>
                <h2>{group.title}</h2>
                <button
                    className="cursor-pointer text-xs font-semibold opacity-80 hover:underline hover:opacity-100"
                    onClick={onToggle}
                    type="button"
                >
                    {collapsed ? "розгорнути" : "згорнути"} ({group.total})
                </button>
            </header>

            {!collapsed && (
                <>
                    {children}
                    {group.loadMoreHref && remaining > 0 && (
                        <Link
                            className="flex min-h-10 w-full items-center justify-center gap-2 border-t border-am-border bg-am-surface text-sm font-semibold text-am-primary-ink transition hover:bg-am-surface-2"
                            href={group.loadMoreHref}
                            scroll={false}
                        >
                            Завантажити ще ({remaining})
                        </Link>
                    )}
                </>
            )}

            {group.summary.length > 0 && (
                <div className="border-t border-am-border px-4 py-2">
                    <GroupSummary summary={group.summary} />
                </div>
            )}
        </section>
    );
}
