import Image from "next/image";
import {ReactNode} from "react";
import {getImageSrc, getLocalizedName} from "@/lib/helpers/display";

type SelectedPickerEntity = {
    imageUrl: string | null;
    nameEn: string | null;
    nameJp: string | null;
    nameUa: string | null;
};

type Props = {
    align?: "center" | "start";
    children: ReactNode;
    entity: SelectedPickerEntity;
    fallbackName: string;
    onRemove: () => void;
    removeLabel?: string;
};

export default function SelectedPickerItem({
    align = "start",
    children,
    entity,
    fallbackName,
    onRemove,
    removeLabel = "Видалити",
}: Props) {
    const name = getLocalizedName(entity, fallbackName);
    const alignClassName = align === "center" ? "items-center" : "items-start";

    return (
        <div className="border border-gray-200 bg-white p-2">
            <div className={`flex ${alignClassName} gap-3`}>
                <div className="block h-16 w-11 shrink-0 overflow-hidden bg-gray-100">
                    <Image
                        alt={name}
                        className="h-full w-full object-cover"
                        height={64}
                        src={getImageSrc(entity)}
                        width={44}
                    />
                </div>
                <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-semibold">{name}</p>
                </div>
                <button
                    className="shrink-0 text-sm text-red-600 hover:underline"
                    onClick={onRemove}
                    type="button"
                >
                    {removeLabel}
                </button>
            </div>
            <div className="mt-2">{children}</div>
        </div>
    );
}
