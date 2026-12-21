import Image from "next/image";
import type {ReactNode} from "react";

type Props = {
    name: string;
    subtitle: string;
    logoUrl?: string | null;
    description?: string | null;
    links?: string | null;
    admin?: ReactNode;
};

// Шапка-профіль компанії (студія / видавництво) над каталогом деталь-сторінки: аватар + назва + лічильник + опис/лінки.
export default function CompanyProfileHeader({name, subtitle, logoUrl, description, links, admin}: Props) {
    return (
        <section className="flex flex-col gap-4 rounded-am-md border border-am-border bg-am-surface p-5 shadow-am-1 sm:flex-row sm:items-start sm:gap-5">
            <span className="relative grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-am-md border border-am-border bg-am-surface-2 text-3xl font-bold text-am-ink-3">
                {logoUrl ? (
                    <Image alt={name} className="object-contain p-1.5" fill sizes="80px" src={logoUrl} />
                ) : (
                    name.charAt(0).toUpperCase()
                )}
            </span>

            <div className="grid min-w-0 flex-1 content-start gap-2">
                <div className="flex flex-wrap items-center gap-3">
                    <h1 className="text-2xl font-bold text-am-ink">{name}</h1>
                    <span className="inline-flex items-center rounded-full border border-am-border bg-am-surface-2 px-2.5 py-0.5 text-xs font-semibold text-am-ink-2">
                        {subtitle}
                    </span>
                </div>
                {description && <p className="whitespace-pre-line text-sm leading-6 text-am-ink-2">{description}</p>}
                {links && <p className="break-words text-sm text-am-ink-3">{links}</p>}
                {admin && <div className="pt-1">{admin}</div>}
            </div>
        </section>
    );
}
