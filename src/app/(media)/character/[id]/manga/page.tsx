import type {Metadata} from "next";
import {notFound} from "next/navigation";
import WorksGrid from "@/features/entity-detail/components/WorksGrid";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {getCharacterId} from "@/lib/data/characters";
import {getImageSrc, getLocalizedName} from "@/lib/helpers/display";
import {buildMetadata} from "@/lib/helpers/metadata";

type Props = {
    params: Promise<{id: string}>;
};

export async function generateMetadata({params}: Props): Promise<Metadata> {
    const {id} = await params;
    const character = await getCharacterId(Number(id));

    if (!character) {
        return {title: "Персонажа не знайдено"};
    }

    const name = getLocalizedName(character, "Персонаж");

    return buildMetadata({
        title: `Манга · ${name}`,
        description: `Манга за участю персонажа «${name}» на AniMan.`,
        path: `/character/${id}/manga`,
        image: getImageSrc(character),
    });
}

export default async function CharacterMangaPage({params}: Props) {
    const {id} = await params;
    const characterId = Number(id);
    const character = await getCharacterId(characterId);

    if (!character) {
        notFound();
    }

    const title = character.nameUa || character.nameEn;

    return (
        <main className="grid gap-5">
            <Breadcrumbs
                items={[
                    {label: "Персонажі", href: "/character"},
                    {label: title, href: `/character/${character.id}`},
                    {label: "Манга"},
                ]}
            />
            <h1 className="text-2xl font-bold">Манга: {title}</h1>
            <WorksGrid emptyText="Манга ще не додана." items={character.mangas.map((item) => ({target: item.manga}))} type="manga" />
        </main>
    );
}
