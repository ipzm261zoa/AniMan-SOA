import MediaInfoPopover, {type MediaPopoverInfo} from "@/components/media/MediaInfoPopover";
import {getImageSrc, getMediaTitle} from "@/lib/helpers/display";

type Props = {
    type: 'anime' | 'manga';
    data: {
        id: number;
        titleUa: string | null;
        titleRomaji: string;
        imageUrl: string | null;
        kind: string;
        dateRelease: Date | null;
        status?: string | null;
        rating?: string | null;
        episodes?: number | null;
        volumes?: number | null;
        chapters?: number | null;
        studios?: {name: string | null} | null;
        publishers?: {name: string | null} | null;
        genres?: {genre: {name: string}}[];
    };
    className?: string;
    imageSizes?: string;
    showYear?: boolean;
}

export default function Card({type, data, className, imageSizes, showYear = true}: Props) {
    const title = getMediaTitle(data);
    const imageSrc = getImageSrc(data);
    const year = data.dateRelease ? new Date(data.dateRelease).getFullYear() : null;

    const info: MediaPopoverInfo = {
        kind: data.kind,
        genres: data.genres?.map((entry) => entry.genre.name) ?? [],
        studio: data.studios?.name ?? null,
        publisher: data.publishers?.name ?? null,
        episodes: data.episodes ?? null,
        volumes: data.volumes ?? null,
        chapters: data.chapters ?? null,
        rating: data.rating ?? null,
        year,
        status: data.status ?? null,
    };

    return (
        <MediaInfoPopover
            className={className}
            href={`/${type}/${data.id}`}
            id={data.id}
            imageSizes={imageSizes}
            imageSrc={imageSrc}
            info={info}
            showYear={showYear}
            title={title}
            type={type}
        />
    );
}
