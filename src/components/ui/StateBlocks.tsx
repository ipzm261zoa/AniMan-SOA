import Link from "next/link";
import type {ReactNode} from "react";
import {buttonClasses, type ButtonSize, type ButtonVariant} from "@/components/ui/button";

export function EmptyState({
    title,
    message,
    href,
    action,
    icon,
    actionVariant = "primary",
    actionSize = "md",
    actionIcon,
}: {
    title: string;
    message?: string;
    href?: string;
    action?: string;
    icon?: ReactNode;
    actionVariant?: ButtonVariant;
    actionSize?: ButtonSize;
    actionIcon?: ReactNode;
}) {
    return (
        <div className="grid min-h-44 place-items-center rounded-am-md border border-dashed border-am-border-strong bg-am-surface p-6 text-center">
            <div className="max-w-sm">
                {icon ? (
                    <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-am-border bg-am-surface-2 text-am-ink-3">
                        {icon}
                    </span>
                ) : null}
                <h3 className="text-base font-bold text-am-ink">{title}</h3>
                {message ? <p className="mt-2 text-sm text-am-ink-3">{message}</p> : null}
                {href && action ? (
                    <Link className={`mt-4 ${buttonClasses({variant: actionVariant, size: actionSize})}`} href={href}>
                        {actionIcon}
                        {action}
                    </Link>
                ) : null}
            </div>
        </div>
    );
}

export function NotFoundState({ title, message, href = "/", action = "Go home" }: { title: string; message?: string; href?: string; action?: string }) {
    return <EmptyState title={title} message={message} href={href} action={action} />;
}

export function ErrorState({ title = "Something went wrong", message }: { title?: string; message: string }) {
    return <EmptyState title={title} message={message} />;
}

export function SkeletonBlock({ className = "" }: { className?: string }) {
    return <div className={`animate-pulse rounded-am-sm bg-am-surface-2 ${className}`} />;
}

export function SkeletonGrid({ count = 6 }: { count?: number }) {
    return (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4" aria-busy="true" aria-label="Завантаження каталогу">
            {Array.from({ length: count }).map((_, index) => (
                <div className="overflow-hidden rounded-am-md border border-am-border bg-am-surface shadow-am-1" key={index}>
                    <SkeletonBlock className="aspect-[2/3] rounded-none" />
                    <div className="p-3">
                        <div className="flex gap-1.5">
                            <SkeletonBlock className="h-6 w-10 rounded-full" />
                            <SkeletonBlock className="h-6 w-10 rounded-full" />
                        </div>
                        <SkeletonBlock className="mt-3 h-4 w-4/5" />
                        <SkeletonBlock className="mt-2 h-3 w-3/5" />
                    </div>
                </div>
            ))}
        </div>
    );
}
