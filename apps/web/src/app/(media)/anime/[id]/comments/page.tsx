import type {Metadata} from "next";
import {notFound} from "next/navigation";
import CommentSection from "@/features/comments/components/CommentSection";
import {getMediaComments} from "@/features/comments/data/comments";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {getCurrentUser} from "@/lib/auth";
import {getAnimeId} from "@/lib/data/anime";
import {getImageSrc, getMediaTitle} from "@/lib/helpers/display";
import {buildMetadata} from "@/lib/helpers/metadata";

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
        title: `Коментарі · ${title}`,
        description: `Коментарі та обговорення аніме «${title}» на AniMan.`,
        path: `/anime/${id}/comments`,
        image: getImageSrc(data),
    });
}

export default async function AnimeCommentsPage({params}: Props) {
    const {id} = await params;
    const animeId = Number(id);
    const [anime, user, commentPage] = await Promise.all([
        getAnimeId(animeId),
        getCurrentUser(),
        getMediaComments("anime", animeId),
    ]);

    if (!anime) {
        notFound();
    }

    const title = anime.titleUa || anime.titleRomaji;

    return (
        <main className="grid gap-5">
            <Breadcrumbs
                items={[
                    {label: "Каталог аніме", href: "/anime"},
                    {label: title, href: `/anime/${anime.id}`},
                    {label: "Обговорення"},
                ]}
            />
            <h1 className="text-2xl font-bold">Обговорення: {title}</h1>
            <CommentSection
                comments={commentPage.comments}
                currentUserId={user?.id ?? null}
                hasMore={commentPage.hasMore}
                capabilities={user?.capabilities}
                isAuthenticated={Boolean(user)}
                mediaId={anime.id}
                totalCount={commentPage.totalCount}
                type="anime"
            />
        </main>
    );
}
