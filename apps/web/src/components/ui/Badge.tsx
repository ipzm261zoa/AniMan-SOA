import type {ReactNode} from "react";
import {StarIcon} from "@/components/ui/icons";

export type BadgeTone =
    | "neutral"
    | "primary"
    | "secondary"
    | "success"
    | "warn"
    | "danger"
    | "ink"
    | "outline";

type BadgeSize = "sm" | "md" | "lg";

const toneClasses: Record<BadgeTone, string> = {
    neutral: "border-am-border bg-am-surface-2 text-am-ink-2",
    primary: "border-am-border bg-am-primary-soft text-am-primary-ink",
    secondary: "border-am-border bg-am-secondary-soft text-am-secondary-ink",
    success: "border-am-border bg-am-success-soft text-am-success-ink",
    warn: "border-am-border bg-am-warn-soft text-am-warn-ink",
    danger: "border-am-border bg-am-danger-soft text-am-danger-ink",
    ink: "border-am-ink bg-am-ink text-white",
    outline: "border-am-border-strong bg-transparent text-am-ink-2",
};

const sizeClasses: Record<BadgeSize, string> = {
    sm: "h-[18px] px-1.5 text-[10.5px]",
    md: "h-5 px-2 text-[11px]",
    lg: "h-6 px-2.5 text-xs",
};

export function Badge({
    children,
    tone = "neutral",
    size = "md",
    className = "",
}: {
    children: ReactNode;
    tone?: BadgeTone;
    size?: BadgeSize;
    className?: string;
}) {
    return (
        <span
            className={`inline-flex items-center gap-1 rounded-full border font-semibold leading-none whitespace-nowrap ${toneClasses[tone]} ${sizeClasses[size]} ${className}`}
        >
            {children}
        </span>
    );
}

function scoreToneClasses(score: number) {
    if (score >= 8) return "border-am-border bg-am-success-soft text-am-success-ink";
    if (score >= 6.5) return "border-am-border bg-am-primary-soft text-am-primary-ink";
    if (score >= 5) return "border-am-border bg-am-warn-soft text-am-warn-ink";
    return "border-am-border bg-am-danger-soft text-am-danger-ink";
}

export function ScoreChip({
    score,
    max = 10,
    size = "md",
    className = "",
}: {
    score: number;
    max?: number;
    size?: "md" | "lg";
    className?: string;
}) {
    const value = Number(score);
    const sizeClass = size === "lg" ? "h-7 gap-1 px-2.5 text-sm" : "h-5 gap-0.5 px-1.5 text-[11.5px]";

    return (
        <span
            className={`inline-flex items-center rounded-am-sm border font-bold tabular-nums ${scoreToneClasses(value)} ${sizeClass} ${className}`}
        >
            <StarIcon className="opacity-80" size={size === "lg" ? 12 : 11} />
            {value.toFixed(value >= 10 ? 0 : 1)}
            <span className="ml-0.5 font-medium opacity-60">/ {max}</span>
        </span>
    );
}
