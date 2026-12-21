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
        title: `Аніме · ${name}`,
        description: `Аніме за участю персонажа «${name}» на AniMan.`,
        path: `/character/${id}/anime`,
        image: getImageSrc(character),
    });
}

export default async function CharacterAnimePage({params}: Props) {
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
                    {label: "Аніме"},
                ]}
            />
            <h1 className="text-2xl font-bold">Аніме: {title}</h1>
            <WorksGrid emptyText="Аніме ще не додано." items={character.animes.map((item) => ({target: item.anime}))} type="anime" />
        </main>
    );
}
