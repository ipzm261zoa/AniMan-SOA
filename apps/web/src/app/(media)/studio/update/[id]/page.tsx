import {notFound} from "next/navigation";
import StudioFormCU from "@/features/company/components/StudioFormCU";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {getStudioById} from "@/lib/data/studios";
import {buildMetadata} from "@/lib/helpers/metadata";
import {IdPromise} from "@/types/interfaces";

export const metadata = buildMetadata({
    title: "Редагування студії",
    description: "Редагування студії на AniMan.",
    noindex: true,
});

export default async function UpdateStudioPage({params}: IdPromise) {
    const {id} = await params;
    const studioId = Number(id);
    const studio = await getStudioById(studioId);

    if (!studio) {
        notFound();
    }

    return (
        <main>
            <Breadcrumbs
                items={[
                    {label: "Студії", href: "/studio"},
                    {label: studio.name, href: `/studio/${studio.id}`},
                    {label: "Редагування"},
                ]}
            />
            <h1 className="mb-4 mt-3 text-2xl font-bold">Редагування студії</h1>
            <StudioFormCU initialData={studio} studioId={studioId} />
        </main>
    );
}
