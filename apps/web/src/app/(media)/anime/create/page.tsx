import AnimeFormCU from "@/components/media/form/AnimeFormCU";
import { getAllGenres } from "@/lib/data/genre";
import { getAllStudios } from "@/lib/data/studios";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {buildMetadata} from "@/lib/helpers/metadata";

export const metadata = buildMetadata({
    title: "Нове аніме",
    description: "Додавання нового аніме до каталогу AniMan.",
    noindex: true,
});

export default async function CreatePage() {
    const genres = await getAllGenres();
    const studios = await getAllStudios();
    return (
        <main>
            <Breadcrumbs
                items={[
                    {label: "Аніме", href: "/anime"},
                    {label: "Створення аніме"},
                ]}
            />
            <h1 className="mb-4 mt-3 text-2xl font-bold">Створення аніме</h1>
            <AnimeFormCU genres={genres} studios={studios}/>
        </main>
    );
}
