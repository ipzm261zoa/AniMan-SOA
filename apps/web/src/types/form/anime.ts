import {MediaCharacterSelection} from "@/types/form/mediaCharacter";
import {MediaPeopleSelection} from "@/types/form/mediaPeople";
import {MediaRelationSelection} from "@/types/form/mediaRelation";

export type AnimeFormSubmit = {
    imageUrl: string;
    titleUa: string;
    titleRomaji: string;
    titleEn: string;
    titleJp: string;
    titleAlt: string;
    kind: string;
    episodes: number;
    duration: number;
    status: string;
    dateRelease: string;
    rating: string;
    studioId: number | null;
    genreIds: number[];
    characters: MediaCharacterSelection[];
    staff: MediaPeopleSelection[];
    relations: MediaRelationSelection[];
    description: string;
};
