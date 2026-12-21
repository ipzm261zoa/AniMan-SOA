import type {Metadata} from "next";
import {notFound} from "next/navigation";
import ReviewSection from "@/features/reviews/components/ReviewSection";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {getCurrentUser} from "@/lib/auth";
import {getMangaId} from "@/lib/data/manga";
import {getMediaReviews} from "@/features/reviews/data/reviews";
import {getImageSrc, getMediaTitle} from "@/lib/helpers/display";
import {buildMetadata} from "@/lib/helpers/metadata";

type Props = {
    params: Promise<{id: string}>;
};

export async function generateMetadata({params}: Props): Promise<Metadata> {
    const {id} = await params;
    const data = await getMangaId(Number(id));

    if (!data) {
        return {title: "Манга не знайдена"};
    }

    const title = getMediaTitle(data);

    return buildMetadata({
        title: `Рецензії · ${title}`,
        description: `Рецензії та відгуки на мангу «${title}» на AniMan.`,
        path: `/manga/${id}/reviews`,
        image: getImageSrc(data),
    });
}

export default async function MangaReviewsPage({params}: Props) {
    const {id} = await params;
    const mangaId = Number(id);
    const [manga, user] = await Promise.all([
        getMangaId(mangaId),
        getCurrentUser(),
    ]);
    const reviews = await getMediaReviews("manga", mangaId, undefined, user?.id);

    if (!manga) {
        notFound();
    }

    const title = manga.titleUa || manga.titleRomaji;

    return (
        <main>
            <Breadcrumbs
                items={[
                    {label: "Каталог манги", href: "/manga"},
                    {label: title, href: `/manga/${manga.id}`},
                    {label: "Відгуки"},
                ]}
            />
            <h1 className="mt-4 text-2xl font-bold">Відгуки: {title}</h1>
            <ReviewSection
                currentUserId={user?.id ?? null}
                capabilities={user?.capabilities}
                isAuthenticated={Boolean(user)}
                mediaId={manga.id}
                reviews={reviews}
                type="manga"
            />
        </main>
    );
}
