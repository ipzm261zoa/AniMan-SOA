import CharacterFormCU from "@/features/characters/components/CharacterFormCU";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {buildMetadata} from "@/lib/helpers/metadata";

export const metadata = buildMetadata({
    title: "Новий персонаж",
    description: "Додавання нового персонажа на AniMan.",
    noindex: true,
});

export default function CreateCharacterPage() {
    return (
        <main>
            <Breadcrumbs
                items={[
                    {label: "Персонажі", href: "/character"},
                    {label: "Створення персонажа"},
                ]}
            />
            <h1 className="mb-4 mt-3 text-2xl font-bold">Створення персонажа</h1>
            <CharacterFormCU />
        </main>
    );
}
