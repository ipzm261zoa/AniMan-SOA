import StudioFormCU from "@/features/company/components/StudioFormCU";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {buildMetadata} from "@/lib/helpers/metadata";

export const metadata = buildMetadata({
    title: "Нова студія",
    description: "Додавання нової студії на AniMan.",
    noindex: true,
});

export default function CreateStudioPage() {
    return (
        <main>
            <Breadcrumbs
                items={[
                    {label: "Студії", href: "/studio"},
                    {label: "Створення студії"},
                ]}
            />
            <h1 className="mb-4 mt-3 text-2xl font-bold">Створення студії</h1>
            <StudioFormCU />
        </main>
    );
}
