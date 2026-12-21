import type {Metadata} from "next";
import PeopleFormCU from "@/features/people/components/PeopleFormCU";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {buildMetadata} from "@/lib/helpers/metadata";

export const metadata: Metadata = buildMetadata({
    title: "Нова людина",
    description: "Додавання нової людини на AniMan.",
    noindex: true,
});

export default function CreatePeoplePage() {
    return (
        <main>
            <Breadcrumbs
                items={[
                    {label: "Люди", href: "/people"},
                    {label: "Створення людини"},
                ]}
            />
            <h1 className="mb-4 mt-3 text-2xl font-bold">Створення людини</h1>
            <PeopleFormCU />
        </main>
    );
}
