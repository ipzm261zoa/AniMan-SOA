// Мапа статусу AniList → статус AniMan (Anime.status). null = лишити як є.
// Значення AniMan — з src/lib/media/options.ts (ANIME_STATUS_OPTIONS).
const ANILIST_TO_ANIMAN: Record<string, string> = {
    NOT_YET_RELEASED: "Анонсовано",
    RELEASING: "Виходить",
    FINISHED: "Релізовано",
};

export function mapAniListStatus(aniListStatus: string | null | undefined): string | null {
    if (!aniListStatus) {
        return null;
    }
    return ANILIST_TO_ANIMAN[aniListStatus] ?? null;
}
