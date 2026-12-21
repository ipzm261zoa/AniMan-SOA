import Link from "next/link";
import type {ReactNode} from "react";

type Crumb = {label: string; href?: string};

type Props = {
    breadcrumbs: Crumb[];
    title: string;
    titleSecondary?: string | null;
    altNames?: string[];
    badges?: ReactNode;
};

// Темний герой-хедер у стилі detail аніме/манги (am-hero am-full-bleed).
export default function DetailHeader({breadcrumbs, title, titleSecondary, altNames = [], badges}: Props) {
    return (
        <div className="am-hero am-full-bleed -mt-5 overflow-hidden text-white">
            <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-7 lg:px-8">
                <nav className="mb-3 text-xs text-white/65">
                    {breadcrumbs.map((crumb, index) => (
                        <span key={crumb.label}>
                            {index > 0 && <span className="mx-1.5">·</span>}
                            {crumb.href ? (
                                <Link className="hover:text-white" href={crumb.href}>{crumb.label}</Link>
                            ) : (
                                <span className="text-white/90">{crumb.label}</span>
                            )}
                        </span>
                    ))}
                </nav>
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div className="min-w-0">
                        <h1 className="text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
                            {title}
                            {titleSecondary && <span className="text-white/55"> · {titleSecondary}</span>}
                        </h1>
                        {altNames.length > 0 && (
                            <p className="mt-1.5 text-sm text-white/65">
                                Альтернативні: <span className="text-white/85">{altNames.join(" / ")}</span>
                            </p>
                        )}
                    </div>
                    {badges && <div className="flex flex-wrap items-center gap-2">{badges}</div>}
                </div>
            </div>
        </div>
    );
}
