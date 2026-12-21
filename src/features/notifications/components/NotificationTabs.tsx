import type {NotificationCounts} from "@/features/notifications/data/notifications";
import {NOTIFICATION_TABS, type NotificationTab} from "@/features/notifications/helpers/notificationTabs";

export default function NotificationTabs({
    active,
    counts,
    onSelect,
}: {
    active: NotificationTab;
    counts: NotificationCounts;
    onSelect: (tab: NotificationTab) => void;
}) {
    return (
        <div className="flex gap-1 overflow-x-auto border-b border-am-border [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {NOTIFICATION_TABS.map((tab) => {
                const count = counts[tab.key];
                const isActive = active === tab.key;

                return (
                    <button
                        className={`-mb-px shrink-0 cursor-pointer whitespace-nowrap border-b-2 px-3 py-2 text-sm font-semibold transition ${isActive ? "border-am-primary text-am-primary" : "border-transparent text-am-ink-3 hover:text-am-ink"}`}
                        key={tab.key}
                        onClick={() => onSelect(tab.key)}
                        type="button"
                    >
                        {tab.label}
                        {count > 0 && (
                            <span className="ml-1.5 inline-flex min-w-4 items-center justify-center rounded-full bg-am-danger px-1 text-[10px] font-bold leading-4 text-white">
                                {count > 99 ? "99+" : count}
                            </span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}
