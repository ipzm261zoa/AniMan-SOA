import {notFound} from "next/navigation";
import PublisherFormCU from "@/features/company/components/PublisherFormCU";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {getPublisherById} from "@/lib/data/publishers";
import {buildMetadata} from "@/lib/helpers/metadata";
import {IdPromise} from "@/types/interfaces";

export const metadata = buildMetadata({
    title: "Редагування видавництва",
    description: "Редагування видавництва на AniMan.",
    noindex: true,
});

export default async function UpdatePublisherPage({params}: IdPromise) {
    const {id} = await params;
    const publisherId = Number(id);
    const publisher = await getPublisherById(publisherId);

    if (!publisher) {
        notFound();
    }

    return (
        <main>
            <Breadcrumbs
                items={[
                    {label: "Видавництва", href: "/publisher"},
                    {label: publisher.name, href: `/publisher/${publisher.id}`},
                    {label: "Редагування"},
                ]}
            />
            <h1 className="mb-4 mt-3 text-2xl font-bold">Редагування видавництва</h1>
            <PublisherFormCU initialData={publisher} publisherId={publisherId} />
        </main>
    );
}
