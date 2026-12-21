import {MediaCharacterSelection} from "@/types/form/mediaCharacter";
import {MediaPeopleSelection} from "@/types/form/mediaPeople";
import {MediaRelationSelection} from "@/types/form/mediaRelation";

export type MangaFormSubmit = {
    imageUrl: string;
    titleUa: string;
    titleRomaji: string;
    titleEn: string;
    titleJp: string;
    titleAlt: string;
    kind: string;
    volumes: number | null;
    chapters: number | null;
    status: string;
    dateRelease: string;
    publisherId: number | null;
    genreIds: number[];
    characters: MediaCharacterSelection[];
    staff: MediaPeopleSelection[];
    relations: MediaRelationSelection[];
    description: string;
};
