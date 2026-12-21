export type ButtonVariant =
    | "primary"
    | "secondary"
    | "outline"
    | "ghost"
    | "soft"
    | "softWarn"
    | "danger"
    | "dark";

export type ButtonSize = "sm" | "md" | "lg";

const baseClasses =
    "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-am-sm font-semibold leading-none whitespace-nowrap transition disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-am-primary";

const sizeClasses: Record<ButtonSize, string> = {
    sm: "min-h-8 px-2.5 text-xs",
    md: "min-h-9 px-3.5 text-[13px]",
    lg: "min-h-[42px] px-[18px] text-sm",
};

const variantClasses: Record<ButtonVariant, string> = {
    primary: "border border-am-primary bg-am-primary text-white hover:bg-am-primary-hover",
    secondary: "border border-am-secondary bg-am-secondary text-white hover:bg-am-secondary-hover",
    outline: "border border-am-border-strong bg-am-surface text-am-ink hover:bg-am-surface-2",
    ghost: "border border-transparent bg-transparent text-am-ink hover:bg-am-surface-2",
    soft: "border border-am-primary-soft bg-am-primary-soft text-am-primary-ink hover:brightness-95",
    softWarn: "border border-am-secondary-soft bg-am-secondary-soft text-am-secondary-ink hover:brightness-95",
    danger: "border border-am-danger-soft bg-transparent text-am-danger hover:bg-am-danger-soft",
    dark: "border border-am-ink bg-am-ink text-white hover:opacity-90",
};

export function buttonClasses({
    variant = "primary",
    size = "md",
    full = false,
    className = "",
}: {
    variant?: ButtonVariant;
    size?: ButtonSize;
    full?: boolean;
    className?: string;
} = {}) {
    return [baseClasses, sizeClasses[size], variantClasses[variant], full ? "w-full" : "", className]
        .filter(Boolean)
        .join(" ");
}
