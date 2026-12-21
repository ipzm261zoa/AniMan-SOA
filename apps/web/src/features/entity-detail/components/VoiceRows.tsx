import Image from "next/image";
import Link from "next/link";

export type VoiceItem = {
    id: number;
    name: string;
    imageSrc: string;
    href: string;
    sublabel?: string | null;
};

// Картки у стилі «Команда» аніме: фото ліворуч + імʼя + підпис праворуч, 2 колонки.
export default function VoiceRows({items, emptyText}: {items: VoiceItem[]; emptyText: string}) {
    if (items.length === 0) {
        return <p className="text-sm text-am-ink-3">{emptyText}</p>;
    }

    return (
        <div className="grid gap-3 sm:grid-cols-2">
            {items.map((item) => (
                <Link
                    className="group grid h-[112px] grid-cols-[96px_minmax(0,1fr)] overflow-hidden rounded-am-md border border-am-border bg-am-surface transition hover:border-am-border-strong hover:shadow-am-1"
                    href={item.href}
                    key={item.id}
                >
                    <span className="relative h-full overflow-hidden bg-am-surface-2">
                        <Image alt={item.name} className="object-contain" fill loading="lazy" sizes="96px" src={item.imageSrc} />
                    </span>
                    <span className="grid min-w-0 content-center gap-1 p-3">
                        <span className="truncate text-base font-bold text-am-ink transition group-hover:text-am-primary-ink">{item.name}</span>
                        {item.sublabel && <span className="truncate text-xs text-am-ink-3">{item.sublabel}</span>}
                    </span>
                </Link>
            ))}
        </div>
    );
}
