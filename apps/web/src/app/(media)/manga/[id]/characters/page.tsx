import type {Metadata} from "next";
import {notFound} from "next/navigation";
import MediaCharacterGrid from "@/features/characters/components/MediaCharacterGrid";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {EditIcon, UserIcon} from "@/components/ui/icons";
import {EmptyState} from "@/components/ui/StateBlocks";
import {getMangaCharacters} from "@/lib/data/characters";
import {getMangaId} from "@/lib/data/manga";
import {getImageSrc, getMediaTitle} from "@/lib/helpers/display";
import {buildMetadata} from "@/lib/helpers/metadata";
import {IdPromise} from "@/types/interfaces";

export async function generateMetadata({params}: IdPromise): Promise<Metadata> {
    const {id} = await params;
    const data = await getMangaId(Number(id));

    if (!data) {
        return {title: "Манга не знайдена"};
    }

    const title = getMediaTitle(data);

    return buildMetadata({
        title: `Персонажі · ${title}`,
        description: `Персонажі манги «${title}» на AniMan.`,
        path: `/manga/${id}/characters`,
        image: getImageSrc(data),
    });
}

export default async function MangaCharactersPage({params}: IdPromise) {
    const {id} = await params;
    const mangaId = Number(id);
    const data = await getMangaCharacters(mangaId);

    if (!data) {
        notFound();
    }

    const title = getMediaTitle(data);
    const characterCount = new Set(data.characters.map((item) => item.characterId)).size;

    return (
        <main className="grid gap-4">
            <Breadcrumbs
                items={[
                    {label: "Каталог манги", href: "/manga"},
                    {label: title, href: `/manga/${data.id}`},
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
                    href={`/suggestions/manga/${data.id}`}
                    icon={<UserIcon size={18} />}
                    message="Для цього тайтлу ще немає записів про героїв чи озвучення. Запропонуйте правку — додані персонажі з’являться тут після перевірки модерації."
                    title="Персонажів ще не додано"
                />
            )}
        </main>
    );
}
