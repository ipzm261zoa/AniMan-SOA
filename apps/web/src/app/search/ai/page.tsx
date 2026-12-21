import Link from "next/link";
import {getCurrentUser} from "@/lib/auth";
import {buttonClasses} from "@/components/ui/button";
import {getAiSearchHistory} from "@/features/search/data/searchHistory";
import {getAiRateStatus} from "@/lib/ai/rateLimit";
import {getAiExamplePrompts} from "@/features/search/data/aiExamples";
import AiSearchPanel from "@/features/search/components/AiSearchPanel";
import {buildMetadata} from "@/lib/helpers/metadata";

export const metadata = buildMetadata({
    title: "AI-пошук",
    description: "Розумний AI-пошук аніме й манги за описом, сюжетом чи настроєм — на AniMan.",
    path: "/search/ai",
});

export default async function AiSearchPage({searchParams}: {searchParams: Promise<{q?: string}>}) {
    const user = await getCurrentUser();
    const {q} = await searchParams;

    if (!user) {
        return (
            <div className="mx-auto grid max-w-md gap-3 py-12 text-center">
                <h1 className="text-lg font-bold text-am-ink">AI-пошук</h1>
                <p className="text-sm text-am-ink-3">AI-пошук доступний лише після входу.</p>
                <div className="flex justify-center gap-2">
                    <Link className={buttonClasses({variant: "primary", size: "sm"})} href="/auth/login">Увійти</Link>
                    <Link className={buttonClasses({variant: "ghost", size: "sm"})} href="/auth/register">Реєстрація</Link>
                </div>
            </div>
        );
    }

    const [initialHistory, initialRateStatus, examplePrompts] = await Promise.all([
        getAiSearchHistory(user.id),
        getAiRateStatus(user.id),
        getAiExamplePrompts(),
    ]);

    return (
        <AiSearchPanel
            examplePrompts={examplePrompts}
            initialHistory={initialHistory}
            initialQuery={q?.trim() ?? ""}
            initialRateStatus={initialRateStatus}
        />
    );
}
