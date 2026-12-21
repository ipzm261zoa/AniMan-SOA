import {IdPromise} from "@/types/interfaces";
import {getAnimeId} from "@/lib/data/anime";
import { getAllGenres } from "@/lib/data/genre";
import { getAllStudios } from "@/lib/data/studios";
import AnimeFormCU from "@/components/media/form/AnimeFormCU";
import {notFound} from "next/navigation";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {buildMetadata} from "@/lib/helpers/metadata";

export const metadata = buildMetadata({
    title: "Редагування аніме",
    description: "Редагування аніме в каталозі AniMan.",
    noindex: true,
});

export default async function UpdatePage({ params }: IdPromise) {
    const { id } = await params;
    const animeId = Number(id);

    const data = await getAnimeId(animeId);
    const genres = await getAllGenres();
    const studios = await getAllStudios();

    if (!data) {
        notFound();
    }

    const title = data.titleUa || data.titleRomaji || data.titleEn || data.titleJp || "Аніме";

    return (
        <main>
            <Breadcrumbs
                items={[
                    {label: "Аніме", href: "/anime"},
                    {label: title, href: `/anime/${data.id}`},
                    {label: "Редагування"},
                ]}
            />
            <h1 className="mb-4 mt-3 text-2xl font-bold">Редагування аніме</h1>
            <AnimeFormCU initialData={data} genres={genres} studios={studios} animeId={animeId} />
        </main>
    );
}
