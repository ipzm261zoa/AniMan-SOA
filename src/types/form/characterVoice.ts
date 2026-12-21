import {MediaPeopleOption} from "@/types/form/mediaPeople";

export type CharacterVoiceSelection = {
    peopleId: number;
    language: string | null;
    note: string | null;
    people: MediaPeopleOption;
};
