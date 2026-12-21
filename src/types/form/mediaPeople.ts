import type {RoleType} from "@/features/people/data/roleMapping";

export type MediaPeopleOption = {
    id: number;
    nameUa: string | null;
    nameEn: string;
    nameJp: string | null;
    imageUrl: string | null;
};

export type MediaPeopleSelection = {
    peopleId: number;
    roleType: RoleType;
    note: string | null;
    people: MediaPeopleOption;
};
