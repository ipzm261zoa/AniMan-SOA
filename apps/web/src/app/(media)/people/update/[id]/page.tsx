import type {Metadata} from "next";
import {notFound} from "next/navigation";
import PeopleFormCU from "@/features/people/components/PeopleFormCU";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {getPeopleId} from "@/lib/data/people";
import {buildMetadata} from "@/lib/helpers/metadata";
import {IdPromise} from "@/types/interfaces";

export const metadata: Metadata = buildMetadata({
    title: "Редагування людини",
    description: "Редагування даних людини на AniMan.",
    noindex: true,
});

export default async function UpdatePeoplePage({params}: IdPromise) {
    const {id} = await params;
    const peopleId = Number(id);
    const data = await getPeopleId(peopleId);

    if (!data) {
        notFound();
    }

    const title = data.nameUa || data.nameEn || data.nameJp || "Людина";

    return (
        <main>
            <Breadcrumbs
                items={[
                    {label: "Люди", href: "/people"},
                    {label: title, href: `/people/${data.id}`},
                    {label: "Редагування"},
                ]}
            />
            <h1 className="mb-4 mt-3 text-2xl font-bold">Редагування людини</h1>
            <PeopleFormCU peopleId={peopleId} initialData={data} />
        </main>
    );
}
