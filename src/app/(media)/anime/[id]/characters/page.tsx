import type {Metadata} from "next";
import {notFound} from "next/navigation";
import MediaCharacterGrid from "@/features/characters/components/MediaCharacterGrid";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {EditIcon, UserIcon} from "@/components/ui/icons";
import {EmptyState} from "@/components/ui/StateBlocks";
import {getAnimeId} from "@/lib/data/anime";
import {getAnimeCharacters} from "@/lib/data/characters";
import {getImageSrc, getMediaTitle} from "@/lib/helpers/display";
import {buildMetadata} from "@/lib/helpers/metadata";
import {IdPromise} from "@/types/interfaces";

export async function generateMetadata({params}: IdPromise): Promise<Metadata> {
    const {id} = await params;
    const data = await getAnimeId(Number(id));

    if (!data) {
        return {title: "Аніме не знайдено"};
    }

    const title = getMediaTitle(data);

    return buildMetadata({
        title: `Персонажі · ${title}`,
        description: `Персонажі аніме «${title}» на AniMan.`,
        path: `/anime/${id}/characters`,
        image: getImageSrc(data),
    });
}

export default async function AnimeCharactersPage({params}: IdPromise) {
    const {id} = await params;
    const animeId = Number(id);
    const data = await getAnimeCharacters(animeId);

    if (!data) {
        notFound();
    }

    const title = getMediaTitle(data);
    const characterCount = new Set(data.characters.map((item) => item.characterId)).size;

    return (
        <main className="grid gap-4">
            <Breadcrumbs
                items={[
                    {label: "Каталог аніме", href: "/anime"},
                    {label: title, href: `/anime/${data.id}`},
                    {label: "Персонажі"},
                ]}
            />
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-am-ink">Персонажі та озвучення</h1>
                {data.characters.length > 0 && (
                    <p className="mt-1 text-sm tabular-nums text-am-ink-3">{characterCount} персонажів у титрах</p>
                )}
            </div>
            {data.characters.length > 0 ? (
                <MediaCharacterGrid characters={data.characters} />
            ) : (
                <EmptyState
                    action="Запропонувати правку"
                    actionIcon={<EditIcon size={13} />}
                    actionSize="sm"
                    actionVariant="outline"
                    href={`/suggestions/anime/${data.id}`}
                    icon={<UserIcon size={18} />}
                    message="Для цього тайтлу ще немає записів про героїв чи озвучення. Запропонуйте правку — додані персонажі з’являться тут після перевірки модерації."
                    title="Персонажів ще не додано"
                />
            )}
        </main>
    );
}
