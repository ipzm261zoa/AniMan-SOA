import type {ReactNode} from "react";

const padClasses = {
    none: "p-0",
    sm: "p-3",
    md: "p-4",
    lg: "p-5",
    xl: "p-6",
} as const;

type Pad = keyof typeof padClasses;

export function Card({
    children,
    className = "",
    pad = "md",
}: {
    children: ReactNode;
    className?: string;
    pad?: Pad;
}) {
    return (
        <div className={`min-w-0 rounded-am-md border border-am-border bg-am-surface shadow-am-1 ${padClasses[pad]} ${className}`}>
            {children}
        </div>
    );
}

export function SectionHeader({
    title,
    count,
    subtitle,
    action,
    className = "",
}: {
    title: ReactNode;
    count?: number;
    subtitle?: ReactNode;
    action?: ReactNode;
    className?: string;
}) {
    return (
        <div className={`flex min-w-0 flex-wrap items-end justify-between gap-3 ${className}`}>
            <div className="flex min-w-0 max-w-full items-baseline gap-2.5">
                <h2 className="text-base font-bold tracking-tight text-am-ink">{title}</h2>
                {typeof count === "number" && (
                    <span className="text-xs tabular-nums text-am-ink-4">{count.toLocaleString("uk-UA")}</span>
                )}
                {subtitle && <span className="text-xs text-am-ink-3">{subtitle}</span>}
            </div>
            {action && <div className="min-w-0 shrink-0">{action}</div>}
        </div>
    );
}

export function StatRow({label, value}: {label: ReactNode; value: ReactNode}) {
    return (
        <div className="flex justify-between gap-3 border-b border-dashed border-am-border py-1.5 text-[13px]">
            <span className="text-am-ink-3">{label}</span>
            <span className="text-right font-semibold text-am-ink">{value}</span>
        </div>
    );
}
