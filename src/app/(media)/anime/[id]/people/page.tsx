import type {Metadata} from "next";
import {notFound} from "next/navigation";
import PeopleCastGrid from "@/features/people/components/PeopleCastGrid";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {EditIcon, UserIcon} from "@/components/ui/icons";
import {EmptyState} from "@/components/ui/StateBlocks";
import {getAnimeId} from "@/lib/data/anime";
import {getAnimePeople} from "@/lib/data/people";
import {getImageSrc, getMediaTitle} from "@/lib/helpers/display";
import {buildMetadata} from "@/lib/helpers/metadata";
import {IdPromise} from "@/types/interfaces";

export async function generateMetadata({params}: IdPromise): Promise<Metadata> {
    const {id} = await params;
    const data = await getAnimeId(Number(id));

    if (!data) {
        return {title: "Аніме не знайдено"};
    }

    const title = getMediaTitle(data);

    return buildMetadata({
        title: `Автори та команда · ${title}`,
        description: `Творці аніме «${title}»: режисери, сценаристи, актори озвучення.`,
        path: `/anime/${id}/people`,
        image: getImageSrc(data),
    });
}

export default async function AnimePeoplePage({params}: IdPromise) {
    const {id} = await params;
    const animeId = Number(id);
    const data = await getAnimePeople(animeId);

    if (!data) {
        notFound();
    }

    const title = getMediaTitle(data);
    const peopleCount = new Set(data.staff.map((item) => item.peopleId)).size;

    return (
        <main className="grid gap-4">
            <Breadcrumbs
                items={[
                    {label: "Каталог аніме", href: "/anime"},
                    {label: title, href: `/anime/${data.id}`},
                    {label: "Люди"},
                ]}
            />
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-am-ink">Команда та виробництво</h1>
                {data.staff.length > 0 && (
                    <p className="mt-1 text-sm tabular-nums text-am-ink-3">{peopleCount} осіб у титрах</p>
                )}
            </div>
            {data.staff.length > 0 ? (
                <PeopleCastGrid people={data.staff} />
            ) : (
                <EmptyState
                    action="Запропонувати правку"
                    actionIcon={<EditIcon size={13} />}
                    actionSize="sm"
                    actionVariant="outline"
                    href={`/suggestions/anime/${data.id}`}
                    icon={<UserIcon size={18} />}
                    message="Поки що для цього тайтлу немає записів про режисера, сценариста чи інших учасників виробництва. Запропонуйте правку — і ваш внесок з’явиться тут після перевірки."
                    title="Команду ще не додано"
                />
            )}
        </main>
    );
}
