import type {Metadata} from "next";
import {notFound} from "next/navigation";
import WorksGrid from "@/features/entity-detail/components/WorksGrid";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {getPeopleId} from "@/lib/data/people";
import {getLocalizedName} from "@/lib/helpers/display";
import {buildMetadata} from "@/lib/helpers/metadata";
import {groupRoleRelationsById} from "@/lib/helpers/mediaPeople";

type Props = {
    params: Promise<{id: string}>;
};

export async function generateMetadata({params}: Props): Promise<Metadata> {
    const {id} = await params;
    const person = await getPeopleId(Number(id));

    if (!person) {
        return {title: "Людину не знайдено"};
    }

    const name = getLocalizedName(person, "Людина");

    return buildMetadata({
        title: `Аніме · ${name}`,
        description: `Аніме за участю «${name}» на AniMan.`,
        path: `/people/${id}/anime`,
        image: person.imageUrl ?? undefined,
    });
}

export default async function PeopleAnimePage({params}: Props) {
    const {id} = await params;
    const peopleId = Number(id);
    const person = await getPeopleId(peopleId);

    if (!person) {
        notFound();
    }

    const title = person.nameUa || person.nameEn;
    const animeWorks = groupRoleRelationsById(person.animeWorks, (item) => item.animeId, (item) => item.anime, (item) => item.roleType);

    return (
        <main className="grid gap-5">
            <Breadcrumbs
                items={[
                    {label: "Люди", href: "/people"},
                    {label: title, href: `/people/${person.id}`},
                    {label: "Аніме"},
                ]}
            />
            <h1 className="text-2xl font-bold">Аніме: {title}</h1>
            <WorksGrid emptyText="Аніме ще не додано." items={animeWorks.map((work) => ({target: work.target, roleTypes: work.roles}))} type="anime" />
        </main>
    );
}
