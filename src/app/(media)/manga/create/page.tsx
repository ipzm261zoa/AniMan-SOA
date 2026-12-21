import MangaFormCU from "@/components/media/form/MangaFormCU";
import type {Metadata} from "next";
import { getAllGenres } from "@/lib/data/genre";
import { getAllPublishers } from "@/lib/data/publishers";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {buildMetadata} from "@/lib/helpers/metadata";

export const metadata: Metadata = buildMetadata({
    title: "Нова манга",
    description: "Додавання нової манги до каталогу AniMan.",
    noindex: true,
});

export default async function CreatePage() {
    const genres = await getAllGenres();
    const publishers = await getAllPublishers();
    return (
        <main>
            <Breadcrumbs
                items={[
                    {label: "Манга", href: "/manga"},
                    {label: "Створення манги"},
                ]}
            />
            <h1 className="mb-4 mt-3 text-2xl font-bold">Створення манги</h1>
            <MangaFormCU genres={genres} publishers={publishers}/>
        </main>
    );
}
