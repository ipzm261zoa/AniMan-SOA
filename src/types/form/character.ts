import {CharacterVoiceSelection} from "@/types/form/characterVoice";

export type CharacterFormSubmit = {
    imageUrl: string;
    nameUa: string;
    nameEn: string;
    nameJp: string;
    altName: string;
    biography: string;
    birthday: string;
    voices: CharacterVoiceSelection[];
};
