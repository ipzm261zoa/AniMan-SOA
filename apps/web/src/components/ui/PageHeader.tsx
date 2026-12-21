import {ReactNode} from "react";

type Props = {
    action?: ReactNode;
    description?: string;
    meta?: ReactNode;
    title: string;
};

export default function PageHeader({action, description, meta, title}: Props) {
    return (
        <header className="grid gap-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="grid gap-1">
                    <h1 className="text-3xl font-bold tracking-tight text-am-ink">{title}</h1>
                    {description && (
                        <p className="text-sm text-am-ink-3">{description}</p>
                    )}
                </div>
                {action}
            </div>
            {meta && (
                <div className="text-sm font-medium text-am-ink-3">
                    {meta}
                </div>
            )}
        </header>
    );
}
