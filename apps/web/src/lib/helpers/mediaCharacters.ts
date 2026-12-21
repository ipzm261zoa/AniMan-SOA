import {MediaCharacterRole} from "@/types/form/mediaCharacter";

const CHARACTER_ROLES: MediaCharacterRole[] = ["Головна", "Другорядна"];

type MediaCharacterInput = {
    characterId?: unknown;
    role?: unknown;
};

export function toMediaCharacterRelations(value: unknown) {
    if (!Array.isArray(value)) {
        return [];
    }

    const selected = new Map<number, {characterId: number; role: MediaCharacterRole}>();

    for (const item of value) {
        if (!item || typeof item !== "object") continue;

        const {characterId, role} = item as MediaCharacterInput;
        const parsedCharacterId = Number(characterId);

        if (!Number.isInteger(parsedCharacterId) || parsedCharacterId <= 0) continue;

        selected.set(parsedCharacterId, {
            characterId: parsedCharacterId,
            role: typeof role === "string" && CHARACTER_ROLES.includes(role as MediaCharacterRole)
                ? role as MediaCharacterRole
                : "Головна",
        });
    }

    return [...selected.values()];
}
