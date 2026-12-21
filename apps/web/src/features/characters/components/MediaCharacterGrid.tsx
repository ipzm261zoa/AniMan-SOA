import MediaCharacterCard from "@/features/characters/components/MediaCharacterCard";

export type MediaCharacterItem = {
    characterId: number;
    role: string | null;
    note?: string | null;
    character: {
        id: number;
        nameUa: string | null;
        nameEn: string;
        nameJp: string | null;
        imageUrl: string | null;
        voices?: {
            id: number;
            language: string | null;
            people: {
                id: number;
                nameUa: string | null;
                nameEn: string;
                nameJp: string | null;
                imageUrl: string | null;
            };
        }[];
    };
};

type Props = {
    characters: MediaCharacterItem[];
};

export default function MediaCharacterGrid({characters}: Props) {
    if (characters.length === 0) {
        return <p className="text-sm text-gray-500">Персонажі ще не додані.</p>;
    }

    return (
        <div className="grid gap-3 lg:grid-cols-2">
            {characters.map((item) => (
                <MediaCharacterCard imageSize="lg" item={item} key={`${item.characterId}-${item.role ?? "role"}`} />
            ))}
        </div>
    );
}
