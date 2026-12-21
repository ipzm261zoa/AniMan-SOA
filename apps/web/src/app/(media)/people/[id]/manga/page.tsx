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
        title: `Манга · ${name}`,
        description: `Манга за участю «${name}» на AniMan.`,
        path: `/people/${id}/manga`,
        image: person.imageUrl ?? undefined,
    });
}

export default async function PeopleMangaPage({params}: Props) {
    const {id} = await params;
    const peopleId = Number(id);
    const person = await getPeopleId(peopleId);

    if (!person) {
        notFound();
    }

    const title = person.nameUa || person.nameEn;
    const mangaWorks = groupRoleRelationsById(person.mangaWorks, (item) => item.mangaId, (item) => item.manga, (item) => item.roleType);

    return (
        <main className="grid gap-5">
            <Breadcrumbs
                items={[
                    {label: "Люди", href: "/people"},
                    {label: title, href: `/people/${person.id}`},
                    {label: "Манга"},
                ]}
            />
            <h1 className="text-2xl font-bold">Манга: {title}</h1>
            <WorksGrid emptyText="Манга ще не додана." items={mangaWorks.map((work) => ({target: work.target, roleTypes: work.roles}))} type="manga" />
        </main>
    );
}
