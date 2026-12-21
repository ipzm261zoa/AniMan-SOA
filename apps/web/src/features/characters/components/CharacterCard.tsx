import BasePosterCard from "@/components/media/BasePosterCard";
import {getImageSrc, getLocalizedName} from "@/lib/helpers/display";

type Props = {
    character: {
        id: number;
        nameUa: string | null;
        nameEn: string;
        nameJp: string | null;
        imageUrl: string | null;
        _count?: {
            animes: number;
            mangas: number;
        };
    };
};

export default function CharacterCard({character}: Props) {
    const name = getLocalizedName(character, "Персонаж");
    const imgSrc = getImageSrc(character);
    const worksCount = character._count ? character._count.animes + character._count.mangas : null;

    return (
        <BasePosterCard
            className="w-full"
            href={`/character/${character.id}`}
            imageSizes="180px"
            imageSrc={imgSrc}
            subtitle={worksCount === null ? character.nameEn : `Творів: ${worksCount}`}
            title={name}
        />
    );
}
