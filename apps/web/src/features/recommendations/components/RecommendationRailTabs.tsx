"use client";

import {useState} from "react";
import Card from "@/components/media/Card";
import RecommendationGrid from "@/features/recommendations/components/RecommendationGrid";
import type {RecommendationItem} from "@/features/recommendations/data/recommendationTypes";

export type RecommendationRailTab = {
    key: string;
    label: string;
    items: RecommendationItem[];
    // "recommendation" — повна картка з відсотком і поясненнями; "card" — звичайна картка
    // (для рейлів-відкриттів, де персональний відсоток не має сенсу).
    variant?: "recommendation" | "card";
};

// Вкладки рейлів: показуємо вміст лише активної вкладки, щоб не доводилось довго гортати вниз.
export default function RecommendationRailTabs({tabs}: {tabs: RecommendationRailTab[]}) {
    const [activeKey, setActiveKey] = useState(tabs[0]?.key ?? "");
    const activeTab = tabs.find((tab) => tab.key === activeKey) ?? tabs[0];

    if (!activeTab) {
        return null;
    }

    return (
        <div className="grid gap-4">
            <div
                aria-label="Категорії рекомендацій"
                className="flex min-w-0 max-w-full overflow-x-auto overflow-y-hidden border-b border-am-border [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                role="tablist"
            >
                {tabs.map((tab) => {
                    const isActive = tab.key === activeTab.key;

                    return (
                        <button
                            aria-selected={isActive}
                            className={`-mb-px inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-[13px] font-semibold transition ${
                                isActive
                                    ? "border-am-primary text-am-ink"
                                    : "border-transparent text-am-ink-3 hover:text-am-ink-2"
                            }`}
                            key={tab.key}
                            onClick={() => setActiveKey(tab.key)}
                            role="tab"
                            type="button"
                        >
                            {tab.label}
                            <span
                                className={`rounded-full px-1.5 text-[11px] tabular-nums ${
                                    isActive ? "bg-am-primary-soft text-am-primary-ink" : "bg-am-surface-2 text-am-ink-3"
                                }`}
                            >
                                {tab.items.length}
                            </span>
                        </button>
                    );
                })}
            </div>

            {activeTab.variant === "card" ? (
                <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-4 sm:grid-cols-[repeat(auto-fill,minmax(160px,1fr))]">
                    {activeTab.items.map((item) => (
                        <Card className="w-full" data={item.item} key={`${item.type}-${item.item.id}`} type={item.type} />
                    ))}
                </div>
            ) : (
                <RecommendationGrid items={activeTab.items} />
            )}
        </div>
    );
}
