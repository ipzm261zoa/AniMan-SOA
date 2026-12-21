import type {Metadata} from "next";
import {notFound} from "next/navigation";
import VoiceRows from "@/features/entity-detail/components/VoiceRows";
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
        title: `Актори озвучення · ${name}`,
        description: `Актори озвучення персонажа «${name}» на AniMan.`,
        path: `/character/${id}/voices`,
        image: getImageSrc(character),
    });
}

export default async function CharacterVoicesPage({params}: Props) {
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
                    {label: "Озвучування"},
                ]}
            />
            <h1 className="text-2xl font-bold">Озвучування: {title}</h1>
            <VoiceRows
                emptyText="Озвучування ще не додано."
                items={character.voices.map((voice) => ({
                    id: voice.id,
                    name: getLocalizedName(voice.people, "Людина"),
                    imageSrc: getImageSrc(voice.people),
                    href: `/people/${voice.people.id}`,
                    sublabel: voice.language,
                }))}
            />
        </main>
    );
}
