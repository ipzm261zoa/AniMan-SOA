import Link from "next/link";

export type TabItem = {
    label: string;
    href?: string;
    count?: number;
    active?: boolean;
};

export function Tabs({items, className = ""}: {items: TabItem[]; className?: string}) {
    return (
        <div className={`flex min-w-0 max-w-full overflow-x-auto overflow-y-hidden border-b border-am-border [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${className}`}>
            {items.map((item) => {
                const tabClass = `-mb-px inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-[13px] font-semibold transition ${
                    item.active
                        ? "border-am-primary text-am-ink"
                        : "border-transparent text-am-ink-3 hover:text-am-ink-2"
                }`;
                const countBadge =
                    item.count != null ? (
                        <span
                            className={`rounded-full px-1.5 text-[11px] tabular-nums ${
                                item.active ? "bg-am-primary-soft text-am-primary-ink" : "bg-am-surface-2 text-am-ink-3"
                            }`}
                        >
                            {item.count}
                        </span>
                    ) : null;

                if (item.href) {
                    return (
                        <Link className={tabClass} href={item.href} key={item.label}>
                            {item.label}
                            {countBadge}
                        </Link>
                    );
                }

                return (
                    <span className={tabClass} key={item.label}>
                        {item.label}
                        {countBadge}
                    </span>
                );
            })}
        </div>
    );
}
