import PublisherFormCU from "@/features/company/components/PublisherFormCU";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {buildMetadata} from "@/lib/helpers/metadata";

export const metadata = buildMetadata({
    title: "Нове видавництво",
    description: "Додавання нового видавництва на AniMan.",
    noindex: true,
});

export default function CreatePublisherPage() {
    return (
        <main>
            <Breadcrumbs
                items={[
                    {label: "Видавництва", href: "/publisher"},
                    {label: "Створення видавництва"},
                ]}
            />
            <h1 className="mb-4 mt-3 text-2xl font-bold">Створення видавництва</h1>
            <PublisherFormCU />
        </main>
    );
}
