import type {ReactNode} from "react";
import {Card} from "@/components/ui/Card";

export function AuthShell({title, subtitle, children}: {title: string; subtitle?: string; children: ReactNode}) {
    return (
        <section className="mx-auto grid max-w-md gap-5 py-4">
            <div className="text-center">
                <h1 className="text-2xl font-bold tracking-tight text-am-ink">{title}</h1>
                {subtitle && <p className="mt-1 text-sm text-am-ink-3">{subtitle}</p>}
            </div>
            <Card pad="xl">{children}</Card>
        </section>
    );
}
