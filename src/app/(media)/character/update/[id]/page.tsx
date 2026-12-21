import {notFound} from "next/navigation";
import CharacterFormCU from "@/features/characters/components/CharacterFormCU";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {getCharacterId} from "@/lib/data/characters";
import {buildMetadata} from "@/lib/helpers/metadata";
import {IdPromise} from "@/types/interfaces";

export const metadata = buildMetadata({
    title: "Редагування персонажа",
    description: "Редагування персонажа на AniMan.",
    noindex: true,
});

export default async function UpdateCharacterPage({params}: IdPromise) {
    const {id} = await params;
    const characterId = Number(id);
    const data = await getCharacterId(characterId);

    if (!data) {
        notFound();
    }

    const title = data.nameUa || data.nameEn || data.nameJp || "Персонаж";

    return (
        <main>
            <Breadcrumbs
                items={[
                    {label: "Персонажі", href: "/character"},
                    {label: title, href: `/character/${data.id}`},
                    {label: "Редагування"},
                ]}
            />
            <h1 className="mb-4 mt-3 text-2xl font-bold">Редагування персонажа</h1>
            <CharacterFormCU characterId={characterId} initialData={data} />
        </main>
    );
}
