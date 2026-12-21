import Link from "next/link";
import {redirect} from "next/navigation";
import ContentSuggestionListItem from "@/features/content-suggestions/components/ContentSuggestionListItem";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {
    CONTENT_SUGGESTION_STATUS_LABELS,
    parseContentSuggestionStatus,
} from "@/lib/content-suggestions/fields";
import {can} from "@/features/auth/helpers/permissions";
import {getCurrentUser} from "@/lib/auth";
import {getContentSuggestions} from "@/lib/data/contentSuggestions";
import {buildMetadata} from "@/lib/helpers/metadata";

export const metadata = buildMetadata({
    title: "Пропозиції контенту",
    description: "Модерація пропозицій контенту на AniMan.",
    noindex: true,
});

type SearchParams = Record<string, string | string[] | undefined>;

type Props = {
    searchParams: Promise<SearchParams>;
};

const STATUS_FILTERS = [
    {label: "Усі", value: "all"},
    {label: CONTENT_SUGGESTION_STATUS_LABELS.PENDING, value: "PENDING"},
    {label: CONTENT_SUGGESTION_STATUS_LABELS.APPROVED, value: "APPROVED"},
    {label: CONTENT_SUGGESTION_STATUS_LABELS.REJECTED, value: "REJECTED"},
] as const;

function getParam(searchParams: SearchParams, key: string) {
    const value = searchParams[key];

    return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function getStatusHref(status: string) {
    return status === "all" ? "/admin/content-suggestions" : `/admin/content-suggestions?status=${status}`;
}

function FilterLink({active, href, label}: {active: boolean; href: string; label: string}) {
    return (
        <Link
            className={active
                ? "border border-gray-900 bg-gray-900 px-3 py-1.5 text-sm font-medium text-white"
                : "border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:border-gray-500"}
            href={href}
        >
            {label}
        </Link>
    );
}

export default async function ContentSuggestionsPage({searchParams}: Props) {
    const user = await getCurrentUser();

    if (!user) {
        redirect("/auth/login?next=/admin/content-suggestions");
    }

    if (!can(user.capabilities, "suggestions.moderate")) {
        redirect("/");
    }

    const params = await searchParams;
    const status = parseContentSuggestionStatus(getParam(params, "status"));
    const suggestions = await getContentSuggestions(status ?? undefined);

    return (
        <main className="grid gap-5">
            <Breadcrumbs
                items={[
                    {label: "Адмін"},
                    {label: "Пропозиції контенту"},
                ]}
            />

            <header className="grid gap-2">
                <h1 className="text-3xl font-semibold text-black">Пропозиції контенту</h1>
                <p className="text-sm text-gray-600">
                    Черга змін, які користувачі пропонують для творів, персонажів і людей.
                </p>
            </header>

            <section className="flex flex-wrap items-center gap-2 border-y border-gray-300 py-4">
                <span className="text-sm font-semibold text-gray-700">Статус:</span>
                {STATUS_FILTERS.map((option) => (
                    <FilterLink
                        active={(status ?? "all") === option.value}
                        href={getStatusHref(option.value)}
                        key={option.value}
                        label={option.label}
                    />
                ))}
            </section>

            <section className="grid gap-1">
                <div className="text-sm text-gray-600">
                    Показано: {suggestions.length}
                </div>

                {suggestions.length > 0 ? (
                    suggestions.map((suggestion) => (
                        <ContentSuggestionListItem key={suggestion.id} suggestion={suggestion} />
                    ))
                ) : (
                    <div className="border border-gray-200 bg-white p-6 text-center text-gray-500">
                        Пропозицій за цим фільтром немає.
                    </div>
                )}
            </section>
        </main>
    );
}