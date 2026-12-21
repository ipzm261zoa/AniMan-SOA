import type {Metadata} from "next";
import Link from "next/link";
import {notFound} from "next/navigation";
import MediaRelationCard from "@/components/media/MediaRelationCard";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {getFranchiseData, FranchiseMediaNode, FranchiseRelation} from "@/lib/data/franchise";
import {getMediaTitle} from "@/lib/helpers/display";
import {metaDescription, buildMetadata} from "@/lib/helpers/metadata";
import {MediaRelationTargetType} from "@/types/form/mediaRelation";

type Props = {
    params: Promise<{
        id: string;
        type: string;
    }>;
};

function isMediaType(value: string): value is MediaRelationTargetType {
    return value === "anime" || value === "manga";
}

function getCatalogLabel(type: MediaRelationTargetType) {
    return type === "anime" ? "Каталог аніме" : "Каталог манги";
}

function getTypeLabel(type: MediaRelationTargetType) {
    return type === "anime" ? "Аніме" : "Манга";
}

function getMediaHref(item: FranchiseMediaNode) {
    return `/${item.type}/${item.id}`;
}

function MediaCard({item, currentKey}: {item: FranchiseMediaNode; currentKey: string}) {
    const itemKey = `${item.type}:${item.id}`;

    return (
        <MediaRelationCard
            imageSize="lg"
            isCurrent={itemKey === currentKey}
            item={item}
            relationLabel={getTypeLabel(item.type)}
            type={item.type}
        />
    );
}

function RelationRow({relation}: {relation: FranchiseRelation}) {
    return (
        <li className="grid gap-3 border-b border-am-border py-3 text-sm lg:grid-cols-[minmax(0,1fr)_150px_minmax(0,1fr)] lg:items-center">
            <MediaRelationCard imageSize="md" item={relation.from} type={relation.from.type} />
            <div className="rounded-am-sm border border-am-border bg-am-surface-2 px-3 py-2 text-am-ink-3 lg:text-center">
                <span className="font-semibold text-am-ink-2">{relation.relationLabel}</span>
                {relation.note && (
                    <span className="mt-0.5 block truncate text-xs" title={relation.note}>
                        {relation.note}
                    </span>
                )}
            </div>
            <MediaRelationCard imageSize="md" item={relation.to} type={relation.to.type} />
        </li>
    );
}

export async function generateMetadata({params}: Props): Promise<Metadata> {
    const {id, type} = await params;
    const mediaId = Number(id);

    if (!isMediaType(type) || !Number.isInteger(mediaId) || mediaId <= 0) {
        return {title: "Франшизу не знайдено"};
    }

    const data = await getFranchiseData(type, mediaId);

    if (!data) {
        return {title: "Франшизу не знайдено"};
    }

    const name = getMediaTitle(data.current, "Без назви");

    return buildMetadata({
        title: `${name} · Франшиза`,
        description: metaDescription(
            null,
            `Усі частини франшизи «${name}»: аніме, манга та порядок ознайомлення на AniMan.`,
        ),
        path: `/franchise/${type}/${id}`,
        image: data.current.imageUrl,
    });
}

export default async function FranchisePage({params}: Props) {
    const {id, type} = await params;
    const mediaId = Number(id);

    if (!isMediaType(type) || !Number.isInteger(mediaId) || mediaId <= 0) {
        notFound();
    }

    const data = await getFranchiseData(type, mediaId);

    if (!data) {
        notFound();
    }

    const currentTitle = getMediaTitle(data.current, "Без назви");
    const currentKey = `${data.current.type}:${data.current.id}`;
    const nonChronologyRelations = data.relations.filter((relation) => relation.relationType !== "SEQUEL");

    return (
        <main className="flex flex-col gap-6">
            <Breadcrumbs
                items={[
                    {label: getCatalogLabel(type), href: `/${type}`},
                    {label: currentTitle, href: `/${type}/${mediaId}`},
                    {label: "Франшиза"},
                ]}
            />

            <header>
                <h1 className="text-3xl font-bold">
                    Франшиза: {currentTitle}
                </h1>
                <p className="mt-1 text-sm text-gray-500">
                    {data.media.length} творів у пов’язаній групі
                </p>
            </header>

            {data.chronology.length > 0 && (
                <section>
                    <h2 className="mb-3 text-xl font-semibold">
                        Хронологія
                    </h2>
                    <div className="flex flex-col gap-4">
                        {data.chronology.map((chain, index) => (
                            <ol
                                className="grid gap-3 lg:grid-cols-2"
                                key={chain.map((item) => `${item.type}-${item.id}`).join("-") || index}
                            >
                                {chain.map((item, itemIndex) => (
                                    <li className="flex min-w-0 items-center gap-3" key={`${item.type}-${item.id}`}>
                                        {itemIndex > 0 && (
                                            <span className="shrink-0 text-am-ink-3" aria-hidden="true">
                                                →
                                            </span>
                                        )}
                                        <div className="min-w-0 flex-1">
                                            <MediaCard currentKey={currentKey} item={item} />
                                        </div>
                                    </li>
                                ))}
                            </ol>
                        ))}
                    </div>
                </section>
            )}

            <section>
                <h2 className="mb-3 text-xl font-semibold">
                    Усі твори франшизи
                </h2>
                <div className="grid gap-3 lg:grid-cols-2">
                    {data.media.map((item) => (
                        <MediaCard currentKey={currentKey} item={item} key={`${item.type}-${item.id}`} />
                    ))}
                </div>
            </section>

            {nonChronologyRelations.length > 0 && (
                <section>
                    <h2 className="mb-2 text-xl font-semibold">
                        Інші зв’язки
                    </h2>
                    <ul className="border-t border-am-border">
                        {nonChronologyRelations.map((relation) => (
                            <RelationRow key={relation.id} relation={relation} />
                        ))}
                    </ul>
                </section>
            )}

            {data.relations.length === 0 && (
                <p className="text-sm text-gray-500">
                    Для цього твору ще немає пов’язаних творів.
                </p>
            )}

            <Link className="text-sm text-blue-700 hover:underline" href={getMediaHref(data.current)}>
                Повернутися до твору
            </Link>
        </main>
    );
}
