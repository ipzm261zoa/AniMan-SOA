export type MediaCharacterRole = "Головна" | "Другорядна";

export type MediaCharacterOption = {
    id: number;
    nameUa: string | null;
    nameEn: string;
    nameJp: string | null;
    imageUrl: string | null;
};

export type MediaCharacterSelection = {
    characterId: number;
    role: MediaCharacterRole;
    character: MediaCharacterOption;
};
