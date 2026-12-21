import type {Metadata} from "next";
import Link from "next/link";
import {notFound, redirect} from "next/navigation";
import ContentSuggestionForm from "@/features/content-suggestions/components/ContentSuggestionForm";
import ContentSuggestionListItem from "@/features/content-suggestions/components/ContentSuggestionListItem";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {EmptyState} from "@/components/ui/StateBlocks";
import {getCurrentUser} from "@/lib/auth";
import {parseContentSuggestionTargetType} from "@/lib/content-suggestions/fields";
import {getContentSuggestions, getContentSuggestionTargetData} from "@/lib/data/contentSuggestions";
import {buildMetadata} from "@/lib/helpers/metadata";

type Props = {
    params: Promise<{
        id: string;
        type: string;
    }>;
};

export async function generateMetadata({params}: Props): Promise<Metadata> {
    const {id, type} = await params;
    const targetId = Number(id);
    const targetType = parseContentSuggestionTargetType(type);

    const description = "Пропозиції змін до контенту на AniMan.";

    if (!targetType || !Number.isInteger(targetId) || targetId <= 0) {
        return buildMetadata({title: "Пропозиції змін", description, noindex: true});
    }

    const targetData = await getContentSuggestionTargetData(targetType, targetId);

    if (!targetData) {
        return buildMetadata({title: "Пропозиції змін", description, noindex: true});
    }

    return buildMetadata({
        title: `Пропозиції · ${targetData.targetTitle}`,
        description,
        noindex: true,
    });
}

export default async function SuggestionPage({params}: Props) {
    const {id, type} = await params;
    const targetId = Number(id);
    const targetType = parseContentSuggestionTargetType(type);

    if (!targetType || !Number.isInteger(targetId) || targetId <= 0) {
        notFound();
    }

    const user = await getCurrentUser();

    if (!user) {
        redirect(`/auth/login?next=/suggestions/${type}/${id}`);
    }

    const targetData = await getContentSuggestionTargetData(targetType, targetId);
    const suggestions = await getContentSuggestions({targetId, targetType});

    if (!targetData) {
        notFound();
    }

    return (
        <main className="grid gap-5">
            <Breadcrumbs
                items={[
                    {label: targetData.targetLabel, href: targetData.targetHref},
                    {label: "Пропозиція виправлення"},
                ]}
            />

            <ContentSuggestionForm
                targetData={targetData}
                targetId={targetId}
                targetType={targetType}
            />

            <section className="grid gap-3">
                <h2 className="text-xl font-bold text-am-ink">Історія пропозицій</h2>

                {suggestions.length > 0 ? (
                    <div className="grid gap-2">
                        {suggestions.map((suggestion) => (
                            <ContentSuggestionListItem
                                key={suggestion.id}
                                showModerationActions={false}
                                suggestion={suggestion}
                            />
                        ))}
                    </div>
                ) : (
                    <EmptyState
                        title="Пропозицій ще немає"
                        message="Для цієї сторінки ще немає пропозицій."
                    />
                )}
            </section>

            <Link className="text-sm font-semibold text-am-primary-ink hover:underline" href={targetData.targetHref}>
                ← Повернутися до сторінки
            </Link>
        </main>
    );
}
