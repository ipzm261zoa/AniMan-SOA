import type {Metadata} from "next";
import {IdPromise} from "@/types/interfaces";
import {getMangaId} from "@/lib/data/manga";
import { getAllGenres } from "@/lib/data/genre";
import { getAllPublishers } from "@/lib/data/publishers";
import MangaFormCU from "@/components/media/form/MangaFormCU";
import {notFound} from "next/navigation";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {buildMetadata} from "@/lib/helpers/metadata";

export const metadata: Metadata = buildMetadata({
    title: "Редагування манги",
    description: "Редагування манги в каталозі AniMan.",
    noindex: true,
});

export default async function UpdatePage({ params }: IdPromise) {
    const { id } = await params;
    const mangaId = Number(id);

    const data = await getMangaId(mangaId);
    const genres = await getAllGenres();
    const publishers = await getAllPublishers();

    if (!data) {
        notFound();
    }

    const title = data.titleUa || data.titleRomaji || data.titleEn || data.titleJp || "Манга";

    return (
        <main>
            <Breadcrumbs
                items={[
                    {label: "Манга", href: "/manga"},
                    {label: title, href: `/manga/${data.id}`},
                    {label: "Редагування"},
                ]}
            />
            <h1 className="mb-4 mt-3 text-2xl font-bold">Редагування манги</h1>
            <MangaFormCU initialData={data} genres={genres} publishers={publishers} mangaId={mangaId} />
        </main>
    );
}
