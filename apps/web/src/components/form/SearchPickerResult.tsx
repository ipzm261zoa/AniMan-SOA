import Image from "next/image";
import {getImageSrc, getLocalizedName, joinDisplayValues} from "@/lib/helpers/display";

type SearchPickerEntity = {
    id: number;
    imageUrl: string | null;
    nameEn: string | null;
    nameJp: string | null;
    nameUa: string | null;
};

type Props<T extends SearchPickerEntity> = {
    disabledLabel: string;
    entity: T;
    fallbackName: string;
    isSelected: boolean;
    onSelect: (entity: T) => void;
    selectLabel?: string;
};

export default function SearchPickerResult<T extends SearchPickerEntity>({
    disabledLabel,
    entity,
    fallbackName,
    isSelected,
    onSelect,
    selectLabel = "Додати",
}: Props<T>) {
    const name = getLocalizedName(entity, fallbackName);

    return (
        <button
            className="flex w-full items-center gap-3 border-b border-gray-100 p-2 text-left hover:bg-gray-50 disabled:cursor-default disabled:opacity-50"
            disabled={isSelected}
            onClick={() => onSelect(entity)}
            type="button"
        >
            <span className="block h-14 w-10 shrink-0 overflow-hidden bg-gray-100">
                <Image
                    alt={name}
                    className="h-full w-full object-cover"
                    height={56}
                    src={getImageSrc(entity)}
                    width={40}
                />
            </span>
            <span className="min-w-0">
                <span className="block truncate text-sm font-medium">
                    {name}
                </span>
                <span className="block truncate text-xs text-gray-500">
                    {joinDisplayValues([entity.nameEn, entity.nameJp])}
                </span>
            </span>
            <span className="ml-auto text-xs text-blue-700">
                {isSelected ? disabledLabel : selectLabel}
            </span>
        </button>
    );
}
