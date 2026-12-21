import Image from "next/image";
import Link from "next/link";
import {SEARCH_ENTITIES, type SearchEntityType} from "@/features/search/types";
import type {AiCatalogSummary, AiResolvedBlock, AiSearchResult} from "@/features/search/ai-types";
import {getImageSrc} from "@/lib/helpers/display";

function entityLabel(type: SearchEntityType): string {
    return SEARCH_ENTITIES.find((entity) => entity.type === type)?.label ?? type;
}

// Спільний рендер AI-результату (проза + картки з нашої БД + «немає в базі»).
// Використовується і на сторінці /search/ai, і в випадайці хедера.
export default function AiResultView({result}: {result: AiSearchResult}) {
    if (!result.relevant) {
        return (
            <p className="rounded-am-md border border-am-border bg-am-surface-2 px-3 py-3 text-sm text-am-ink-2">
                {result.message ?? "Я допомагаю шукати лише аніме та мангу."}
            </p>
        );
    }

    if (result.blocks.length === 0 && !result.message && !result.catalog) {
        return <p className="py-8 text-center text-sm text-am-ink-3">Нічого не знайшлося. Спробуй сформулювати інакше.</p>;
    }

    return (
        <div className="grid gap-3">
            {result.message && <p className="text-sm leading-relaxed text-am-ink-2">{result.message}</p>}
            {result.blocks.map((block, index) => (
                <AiBlock block={block} key={index} />
            ))}
            {result.catalog && <AiCatalogBlock catalog={result.catalog} />}
            {result.blocks.length === 0 && !result.catalog && (
                <p className="rounded-am-md border border-am-border bg-am-surface-2 px-3 py-2 text-sm text-am-ink-3">
                    Не знайшлося конкретних результатів під цей запит. Спробуй переформулювати або додати деталі (жанр, рік, тип).
                </p>
            )}
            {result.cached && <p className="text-right text-[11px] text-am-ink-3">з кешу</p>}
        </div>
    );
}

function AiBlock({block}: {block: AiResolvedBlock}) {
    if (block.kind === "text") {
        return <p className="whitespace-pre-wrap text-sm leading-relaxed text-am-ink-2">{block.text}</p>;
    }
    if (block.kind === "missing") {
        return (
            <p className="text-sm text-am-ink-3">
                <span className="font-medium text-am-ink-2">{block.name}</span> — немає в нашій базі.
            </p>
        );
    }
    return <AiResultCard block={block} />;
}

function AiResultCard({block}: {block: Extract<AiResolvedBlock, {kind: "card"}>}) {
    const {result} = block;
    const meta = result.meta;
    const metaLine = meta
        ? [meta.kind, meta.year, meta.status, meta.score != null ? `★ ${meta.score}` : null].filter(Boolean).join(" · ")
        : "";

    return (
        <Link
            className="flex items-stretch gap-3 overflow-hidden rounded-am-md border border-am-border bg-am-surface transition hover:border-am-primary hover:shadow-am-1"
            href={result.href}
        >
            <span className="relative h-24 w-16 shrink-0 overflow-hidden bg-am-surface-2">
                <Image alt="" className="object-cover" fill sizes="64px" src={getImageSrc(result)} />
            </span>
            <span className="min-w-0 flex-1 py-2 pr-2">
                <span className="block truncate text-sm font-semibold text-am-ink">
                    {result.subtitle && result.subtitle !== result.title ? `${result.title} / ${result.subtitle}` : result.title}
                </span>
                {metaLine && <span className="mt-0.5 block truncate text-xs text-am-ink-3">{metaLine}</span>}
                {meta?.genres && meta.genres.length > 0 && (
                    <span className="mt-0.5 block truncate text-xs text-am-ink-3">{meta.genres.slice(0, 3).join(", ")}</span>
                )}
                {meta?.facts && meta.facts.length > 0 && (
                    <span className="mt-0.5 block truncate text-xs text-am-ink-3">{meta.facts.join(" · ")}</span>
                )}
            </span>
            <span className="flex shrink-0 items-center pr-3 text-[10px] font-semibold uppercase tracking-wide text-am-ink-3">
                {entityLabel(block.entityType)}
            </span>
        </Link>
    );
}

function AiCatalogBlock({catalog}: {catalog: AiCatalogSummary}) {
    return (
        <div className="grid gap-2 rounded-am-md border border-am-primary/30 bg-am-primary/5 p-2">
            {catalog.summary && <p className="px-1 text-xs text-am-ink-3">Фільтри — {catalog.summary}</p>}
            {catalog.results.length > 0 ? (
                catalog.results.map((item) => (
                    <AiResultCard block={{kind: "card", entityType: catalog.mediaType, result: item}} key={item.id} />
                ))
            ) : (
                <p className="px-1 text-sm text-am-ink-3">За цими фільтрами нічого не знайшлося.</p>
            )}
            <Link className="px-1 pt-1 text-sm font-semibold text-am-primary-ink hover:underline" href={catalog.url}>
                Показати всі в каталозі →
            </Link>
        </div>
    );
}
