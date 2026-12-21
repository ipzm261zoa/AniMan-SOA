import type {Metadata} from "next";
import {notFound} from "next/navigation";
import VoiceRows from "@/features/entity-detail/components/VoiceRows";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {getPeopleId} from "@/lib/data/people";
import {getImageSrc, getLocalizedName} from "@/lib/helpers/display";
import {buildMetadata} from "@/lib/helpers/metadata";

type Props = {
    params: Promise<{id: string}>;
};

export async function generateMetadata({params}: Props): Promise<Metadata> {
    const {id} = await params;
    const person = await getPeopleId(Number(id));

    if (!person) {
        return {title: "Людину не знайдено"};
    }

    const name = getLocalizedName(person, "Людина");

    return buildMetadata({
        title: `Ролі озвучення · ${name}`,
        description: `Ролі озвучення — «${name}» на AniMan.`,
        path: `/people/${id}/voices`,
        image: person.imageUrl ?? undefined,
    });
}

export default async function PeopleVoicesPage({params}: Props) {
    const {id} = await params;
    const peopleId = Number(id);
    const person = await getPeopleId(peopleId);

    if (!person) {
        notFound();
    }

    const title = person.nameUa || person.nameEn;

    return (
        <main className="grid gap-5">
            <Breadcrumbs
                items={[
                    {label: "Люди", href: "/people"},
                    {label: title, href: `/people/${person.id}`},
                    {label: "Озвучування"},
                ]}
            />
            <h1 className="text-2xl font-bold">Озвучування: {title}</h1>
            <VoiceRows
                emptyText="Озвучених персонажів ще не додано."
                items={person.voiceRoles.map((voice) => ({
                    id: voice.id,
                    name: getLocalizedName(voice.character, "Персонаж"),
                    imageSrc: getImageSrc(voice.character),
                    href: `/character/${voice.character.id}`,
                    sublabel: voice.language,
                }))}
            />
        </main>
    );
}
