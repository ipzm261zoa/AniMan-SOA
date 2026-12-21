import {groupRoleRelationsById} from "@/lib/helpers/mediaPeople";
import MediaPeopleCard from "@/features/people/components/MediaPeopleCard";
import type {RoleType} from "@/features/people/data/roleMapping";

export type MediaPeopleItem = {
    peopleId: number;
    roleType: RoleType;
    note?: string | null;
    people: {
        id: number;
        nameUa: string | null;
        nameEn: string;
        nameJp: string | null;
        imageUrl: string | null;
    };
};

type Props = {
    people: MediaPeopleItem[];
    limit?: number;
};

export default function MediaPeopleGrid({people, limit}: Props) {
    if (people.length === 0) {
        return <p className="text-sm text-gray-500">Люди ще не додані.</p>;
    }

    const groupedPeople = groupRoleRelationsById(
        people,
        (item) => item.peopleId,
        (item) => item.people,
        (item) => item.roleType,
    ).slice(0, limit);

    return (
        <div className="grid gap-3 lg:grid-cols-2">
            {groupedPeople.map((item) => (
                <MediaPeopleCard imageSize="lg" item={item} key={item.target.id} />
            ))}
        </div>
    );
}
