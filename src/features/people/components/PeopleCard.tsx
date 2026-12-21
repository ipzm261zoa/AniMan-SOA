import BasePosterCard from "@/components/media/BasePosterCard";
import {getImageSrc, getLocalizedName} from "@/lib/helpers/display";

type Props = {
    person: {
        id: number;
        nameUa: string | null;
        nameEn: string;
        nameJp: string | null;
        imageUrl: string | null;
        _count?: {
            animeWorks: number;
            mangaWorks: number;
            voiceRoles: number;
        };
    };
};

export default function PeopleCard({person}: Props) {
    const name = getLocalizedName(person, "Людина");
    const imgSrc = getImageSrc(person);
    const worksCount = person._count
        ? person._count.animeWorks + person._count.mangaWorks + person._count.voiceRoles
        : null;

    return (
        <BasePosterCard
            className="w-full"
            href={`/people/${person.id}`}
            imageSizes="180px"
            imageSrc={imgSrc}
            subtitle={worksCount === null ? person.nameEn : `Робіт: ${worksCount}`}
            title={name}
        />
    );
}
