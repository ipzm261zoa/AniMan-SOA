import Link from "next/link";
import {Card as SurfaceCard, SectionHeader} from "@/components/ui/Card";
import {ChevronRightIcon} from "@/components/ui/icons";
import {getPerspectiveRelationType, MEDIA_RELATION_TYPE_LABELS} from "@/lib/helpers/mediaRelations";
import {AnimeCard, AnimeFull, MangaCard, MangaFull} from "@/types/payloads";
import {MediaRelationTargetType, MediaRelationTypeValue} from "@/types/form/mediaRelation";
import {type MediaPopoverInfo} from "@/components/media/MediaHoverPopover";
import MediaRelationCard from "@/components/media/MediaRelationCard";

type MediaCardData = AnimeCard | MangaCard;

type RelationItem =
    | AnimeFull["relationsFrom"][number]
    | AnimeFull["relationsTo"][number]
    | MangaFull["relationsFrom"][number]
    | MangaFull["relationsTo"][number];

type PreparedRelation = {
    id: number;
    note: string | null;
    relationType: MediaRelationTypeValue;
    target: MediaCardData;
    targetType: "anime" | "manga";
};

type Props = {
    mediaId: number;
    mediaType: MediaRelationTargetType;
    relationsFrom: RelationItem[];
    relationsTo: RelationItem[];
};

function getOutgoingTarget(item: RelationItem): Pick<PreparedRelation, "target" | "targetType"> | null {
    if ("toAnime" in item && item.toAnime) {
        return {target: item.toAnime, targetType: "anime"};
    }

    if ("toManga" in item && item.toManga) {
        return {target: item.toManga, targetType: "manga"};
    }

    return null;
}

function getIncomingTarget(item: RelationItem): Pick<PreparedRelation, "target" | "targetType"> | null {
    if ("fromAnime" in item && item.fromAnime) {
        return {target: item.fromAnime, targetType: "anime"};
    }

    if ("fromManga" in item && item.fromManga) {
        return {target: item.fromManga, targetType: "manga"};
    }

    return null;
}

function prepareRelation(
    item: RelationItem,
    getTarget: (item: RelationItem) => Pick<PreparedRelation, "target" | "targetType"> | null,
    incoming: boolean,
): PreparedRelation | null {
    const target = getTarget(item);
    if (!target) return null;

    return {
        id: item.id,
        note: item.note,
        relationType: getPerspectiveRelationType(item.relationType as MediaRelationTypeValue, incoming),
        ...target,
    };
}

function buildInfo(relation: PreparedRelation): MediaPopoverInfo {
    const target = relation.target;
    const year = target.dateRelease ? new Date(target.dateRelease).getFullYear() : null;
    const genres = target.genres.map((entry) => entry.genre.name);

    if (relation.targetType === "anime") {
        const anime = target as AnimeCard;
        return {kind: anime.kind, genres, studio: anime.studios?.name ?? null, episodes: anime.episodes, rating: anime.rating, year, status: anime.status};
    }

    const manga = target as MangaCard;
    return {kind: manga.kind, genres, publisher: manga.publishers?.name ?? null, volumes: manga.volumes, chapters: manga.chapters, year, status: manga.status};
}

export default function MediaRelationsPreview({mediaId, mediaType, relationsFrom, relationsTo}: Props) {
    const relations = [
        ...relationsFrom.map((item) => prepareRelation(item, getOutgoingTarget, false)),
        ...relationsTo.map((item) => prepareRelation(item, getIncomingTarget, true)),
    ].filter((item): item is PreparedRelation => Boolean(item));

    if (relations.length === 0) {
        return null;
    }

    return (
        <SurfaceCard className="grid gap-3.5" pad="lg">
            <SectionHeader
                action={
                    <Link
                        className="inline-flex items-center gap-1 text-[13px] font-semibold text-am-primary-ink hover:underline"
                        href={`/franchise/${mediaType}/${mediaId}`}
                    >
                        Вся франшиза <ChevronRightIcon size={12} />
                    </Link>
                }
                count={relations.length}
                title="Пов’язані твори"
            />
            <div className="grid gap-2.5 sm:grid-cols-2">
                {relations.map((item) => (
                    <MediaRelationCard
                        info={buildInfo(item)}
                        item={item.target}
                        key={`${item.targetType}-${item.id}`}
                        note={item.note}
                        relationLabel={MEDIA_RELATION_TYPE_LABELS[item.relationType]}
                        type={item.targetType}
                    />
                ))}
            </div>
        </SurfaceCard>
    );
}
