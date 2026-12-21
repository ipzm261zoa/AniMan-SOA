import type {Metadata} from "next";
import {notFound} from "next/navigation";
import ReviewSection from "@/features/reviews/components/ReviewSection";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {getCurrentUser} from "@/lib/auth";
import {getAnimeId} from "@/lib/data/anime";
import {getImageSrc, getMediaTitle} from "@/lib/helpers/display";
import {buildMetadata} from "@/lib/helpers/metadata";
import {getMediaReviews} from "@/features/reviews/data/reviews";

type Props = {
    params: Promise<{id: string}>;
};

export async function generateMetadata({params}: Props): Promise<Metadata> {
    const {id} = await params;
    const data = await getAnimeId(Number(id));

    if (!data) {
        return {title: "Аніме не знайдено"};
    }

    const title = getMediaTitle(data);

    return buildMetadata({
        title: `Рецензії · ${title}`,
        description: `Рецензії та відгуки на аніме «${title}» на AniMan.`,
        path: `/anime/${id}/reviews`,
        image: getImageSrc(data),
    });
}

export default async function AnimeReviewsPage({params}: Props) {
    const {id} = await params;
    const animeId = Number(id);
    const [anime, user] = await Promise.all([
        getAnimeId(animeId),
        getCurrentUser(),
    ]);
    const reviews = await getMediaReviews("anime", animeId, undefined, user?.id);

    if (!anime) {
        notFound();
    }

    const title = anime.titleUa || anime.titleRomaji;

    return (
        <main>
            <Breadcrumbs
                items={[
                    {label: "Каталог аніме", href: "/anime"},
                    {label: title, href: `/anime/${anime.id}`},
                    {label: "Відгуки"},
                ]}
            />
            <h1 className="mt-4 text-2xl font-bold">Відгуки: {title}</h1>
            <ReviewSection
                currentUserId={user?.id ?? null}
                capabilities={user?.capabilities}
                isAuthenticated={Boolean(user)}
                mediaId={anime.id}
                reviews={reviews}
                type="anime"
            />
        </main>
    );
}
