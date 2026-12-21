import BasePosterCard from "@/components/media/BasePosterCard";
import type {MediaPeopleItem} from "@/features/people/components/MediaPeopleGrid";
import {getImageSrc, getLocalizedName, joinDisplayValues} from "@/lib/helpers/display";
import {groupRoleRelationsById} from "@/lib/helpers/mediaPeople";
import {roleTypeLabel} from "@/features/people/data/roleMapping";

type Props = {
    people: MediaPeopleItem[];
};

export default function PeopleCastGrid({people}: Props) {
    const grouped = groupRoleRelationsById(
        people,
        (item) => item.peopleId,
        (item) => item.people,
        (item) => item.roleType,
    );

    return (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
            {grouped.map((item) => (
                <li key={item.target.id}>
                    <BasePosterCard
                        className="w-full"
                        href={`/people/${item.target.id}`}
                        imageSizes="(min-width: 1280px) 16vw, (min-width: 1024px) 20vw, (min-width: 640px) 31vw, 47vw"
                        imageSrc={getImageSrc(item.target)}
                        subtitle={joinDisplayValues(item.roles.map((roleType) => roleTypeLabel(roleType)), " · ")}
                        title={getLocalizedName(item.target, "Людина")}
                    />
                </li>
            ))}
        </ul>
    );
}
