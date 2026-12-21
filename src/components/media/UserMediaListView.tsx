"use client";

import {useState, type ReactNode} from "react";
import MediaListSection from "@/components/media/MediaListSection";
import UserMediaListCardsBody from "@/components/media/UserMediaListCards";
import {UserMediaListTableBody} from "@/components/media/UserMediaListTable";
import type {UserMediaListGroup} from "@/components/media/UserMediaListTable";
import UserMediaListToolbar from "@/components/media/UserMediaListToolbar";
import {useViewSettings} from "@/features/view-settings/components/ViewSettingsProvider";

type Props = {
    type: "anime" | "manga";
    editable: boolean;
    emptyText: string;
    groups: UserMediaListGroup[];
    progressHeaders: string[];
    filters: ReactNode;
};

export function UserMediaListView({type, editable, emptyText, groups, progressHeaders, filters}: Props) {
    const {settings} = useViewSettings();
    const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

    const visibleGroups = groups.filter((group) => group.total > 0);
    const totalRows = visibleGroups.reduce((sum, group) => sum + group.total, 0);
    const allCollapsed = visibleGroups.length > 0 && visibleGroups.every((group) => collapsed[group.status]);

    function toggleAll() {
        const next = !allCollapsed;
        setCollapsed(Object.fromEntries(visibleGroups.map((group) => [group.status, next])));
    }

    const filtersHidden = settings.filtersHidden;
    const cardsView = settings.listSize !== "detailed";

    return (
        <div className="grid gap-4">
            <UserMediaListToolbar allCollapsed={allCollapsed} onToggleAll={toggleAll} />

            <div className={filtersHidden ? "grid gap-6" : "grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start"}>
                {!filtersHidden && (
                    <aside className={settings.stickyFilter ? "no-scrollbar lg:sticky lg:top-14 lg:max-h-[calc(100vh-72px)] lg:overflow-y-auto" : undefined}>
                        {filters}
                    </aside>
                )}
                <div className="min-w-0">
                    {totalRows === 0 ? (
                        <p className="text-am-ink-3">{emptyText}</p>
                    ) : (
                        <div className="grid gap-5">
                            {visibleGroups.map((group) => (
                                <MediaListSection
                                    collapsed={Boolean(collapsed[group.status])}
                                    group={group}
                                    key={group.status}
                                    onToggle={() => setCollapsed((state) => ({...state, [group.status]: !state[group.status]}))}
                                >
                                    {cardsView ? (
                                        <UserMediaListCardsBody group={group} size={settings.listSize} type={type} />
                                    ) : (
                                        <div className="overflow-x-auto overflow-y-visible">
                                            <UserMediaListTableBody
                                                editable={editable}
                                                group={group}
                                                openInNewTab={settings.openInNewTab}
                                                progressHeaders={progressHeaders}
                                                type={type}
                                            />
                                        </div>
                                    )}
                                </MediaListSection>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
