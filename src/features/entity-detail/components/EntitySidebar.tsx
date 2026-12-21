import Image from "next/image";
import Link from "next/link";
import {Card} from "@/components/ui/Card";
import UpdateDeleteControls from "@/components/UpdateDeleteControls";
import FavoriteButton from "@/features/favorites/components/FavoriteButton";
import {buttonClasses} from "@/components/ui/button";
import {EditIcon, InfoIcon} from "@/components/ui/icons";
import {can, type Capability} from "@/features/auth/helpers/permissions";

type Props = {
    type: "character" | "people";
    id: number;
    name: string;
    imageSrc: string;
    capabilities?: Capability[];
    isAuthenticated: boolean;
    isFavorite: boolean;
    favoriteCount: number;
};

export default function EntitySidebar({type, id, name, imageSrc, capabilities, isAuthenticated, isFavorite, favoriteCount}: Props) {
    return (
        <aside className="grid h-fit content-start gap-3">
            <div className="relative aspect-2/3 overflow-hidden rounded-am-md border border-am-border bg-am-surface-2 shadow-am-1">
                <Image alt={name} className="object-cover" fill loading="eager" sizes="260px" src={imageSrc} />
            </div>

            {can(capabilities, "content.edit") && (
                <Card className="border-am-warn-soft bg-am-warn-soft" pad="sm">
                    <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-am-warn-ink">
                        <InfoIcon size={15} /> Адмін-керування
                    </div>
                    <UpdateDeleteControls
                        buttonClassName="flex cursor-pointer items-center justify-center rounded-am-sm border border-am-danger px-3 py-1.5 text-sm font-medium text-am-danger hover:bg-am-danger-soft"
                        className="grid w-full grid-cols-2 gap-2"
                        id={id}
                        linkClassName="flex items-center justify-center rounded-am-sm border border-am-border-strong bg-am-surface px-3 py-1.5 text-sm font-medium text-am-ink hover:bg-am-surface-2"
                        redirectTo={`/${type}`}
                        type={type}
                    />
                </Card>
            )}

            <Card className="grid gap-2" pad="sm">
                <FavoriteButton id={id} initialFavoriteCount={favoriteCount} initialIsFavorite={isFavorite} isAuthenticated={isAuthenticated} type={type} />
                {isAuthenticated && (
                    <Link className={buttonClasses({variant: "outline", size: "md", full: true})} href={`/suggestions/${type}/${id}`}>
                        <EditIcon size={15} /> Запропонувати правку
                    </Link>
                )}
            </Card>
        </aside>
    );
}
