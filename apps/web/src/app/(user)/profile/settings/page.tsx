import {redirect} from "next/navigation";
import {PasswordSettingsForm} from "@/features/auth/components/PasswordSettingsForm";
import {ProfileSettingsForm} from "@/features/auth/components/ProfileSettingsForm";
import {buildMetadata} from "@/lib/helpers/metadata";
import {RecommendationExclusionsSettings} from "@/features/recommendations/components/RecommendationExclusionsSettings";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {getAllGenres} from "@/lib/data/genre";
import {EmptyState} from "@/components/ui/StateBlocks";
import {recommendationClient} from "@/lib/services/recommendationClient";
import {withServiceFallback} from "@/lib/services/serviceFallback";

export const metadata = buildMetadata({
    title: "Налаштування",
    description: "Налаштування профілю на AniMan.",
    noindex: true,
});

export default async function ProfileSettingsPage() {
    const user = await getCurrentUser();

    if (!user) {
        redirect("/auth/login?next=/profile/settings");
    }

    const [genres, excluded, account] = await Promise.all([
        getAllGenres(),
        withServiceFallback(() => recommendationClient.excludedGenres(user.id), null),
        prisma.user.findUnique({where: {id: user.id}, select: {password: true}}),
    ]);
    const hasPassword = Boolean(account?.password);

    return (
        <section className="mx-auto grid max-w-2xl gap-5">
            <Breadcrumbs
                items={[
                    {label: "Профіль", href: `/profile/${encodeURIComponent(user.nickname)}`},
                    {label: "Налаштування"},
                ]}
            />
            <h1 className="text-2xl font-semibold text-black">Налаштування профілю</h1>
            <ProfileSettingsForm passwordSlot={<PasswordSettingsForm hasPassword={hasPassword} />} user={user} />
            {/* Без поточного списку форму не показуємо: збереження стерло б наявні виключення. */}
            {excluded ? (
                <RecommendationExclusionsSettings
                    genres={genres.map((genre) => ({id: genre.id, name: genre.name}))}
                    initialExcludedGenreIds={excluded.genreIds}
                />
            ) : (
                <EmptyState message="Спробуйте оновити сторінку за кілька хвилин." title="Налаштування рекомендацій тимчасово недоступні" />
            )}
        </section>
    );
}
