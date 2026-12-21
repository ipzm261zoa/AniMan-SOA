import type {Metadata} from "next";
import {notFound} from "next/navigation";
import CommentSection from "@/features/comments/components/CommentSection";
import {getMediaComments} from "@/features/comments/data/comments";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {getCurrentUser} from "@/lib/auth";
import {getMangaId} from "@/lib/data/manga";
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
        title: `Коментарі · ${title}`,
        description: `Коментарі та обговорення манги «${title}» на AniMan.`,
        path: `/manga/${id}/comments`,
        image: getImageSrc(data),
    });
}

export default async function MangaCommentsPage({params}: Props) {
    const {id} = await params;
    const mangaId = Number(id);
    const [manga, user, commentPage] = await Promise.all([
        getMangaId(mangaId),
        getCurrentUser(),
        getMediaComments("manga", mangaId),
    ]);

    if (!manga) {
        notFound();
    }

    const title = manga.titleUa || manga.titleRomaji;

    return (
        <main className="grid gap-5">
            <Breadcrumbs
                items={[
                    {label: "Каталог манги", href: "/manga"},
                    {label: title, href: `/manga/${manga.id}`},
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
                mediaId={manga.id}
                totalCount={commentPage.totalCount}
                type="manga"
            />
        </main>
    );
}
