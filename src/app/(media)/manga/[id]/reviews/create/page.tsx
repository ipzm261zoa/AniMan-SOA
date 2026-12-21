import type {Metadata} from "next";
import Link from "next/link";
import {notFound} from "next/navigation";
import ReviewForm from "@/features/reviews/components/ReviewForm";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {getCurrentUser} from "@/lib/auth";
import {getMangaId} from "@/lib/data/manga";
import {getUserMangaListItem} from "@/lib/data/mediaList";
import {getUserMediaReview} from "@/features/reviews/data/reviews";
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
        title: `Нова рецензія · ${title}`,
        description: `Написати рецензію на мангу «${title}».`,
        path: `/manga/${id}/reviews/create`,
        image: getImageSrc(data),
        noindex: true,
    });
}

export default async function CreateMangaReviewPage({params}: Props) {
    const {id} = await params;
    const mangaId = Number(id);
    const manga = await getMangaId(mangaId);

    if (!manga) {
        notFound();
    }

    const user = await getCurrentUser();
    const title = manga.titleUa || manga.titleRomaji;

    if (!user) {
        return (
            <main>
                <Breadcrumbs
                    items={[
                        {label: "Каталог манги", href: "/manga"},
                        {label: title, href: `/manga/${manga.id}`},
                        {label: "Написати відгук"},
                    ]}
                />
                <div className="mt-5 border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700">
                    Щоб написати відгук, потрібно{" "}
                    <Link className="font-medium underline" href={`/auth/login?next=/manga/${manga.id}/reviews/create`}>
                        увійти
                    </Link>
                    .
                </div>
            </main>
        );
    }

    const [listItem, review] = await Promise.all([
        getUserMangaListItem(user.id, manga.id),
        getUserMediaReview(user.id, "manga", manga.id),
    ]);

    return (
        <main>
            <Breadcrumbs
                items={[
                    {label: "Каталог манги", href: "/manga"},
                    {label: title, href: `/manga/${manga.id}`},
                    {label: "Написати відгук"},
                ]}
            />
            <h1 className="mt-4 text-2xl font-bold">{review ? "Редагувати відгук" : "Написати відгук"}</h1>
            {listItem ? (
                <ReviewForm
                    initialReview={review}
                    listScore={listItem.score}
                    mediaId={manga.id}
                    mediaTitle={title}
                    reviewId={review?.id}
                    type="manga"
                />
            ) : (
                <div className="mt-5 border border-yellow-200 bg-yellow-50 p-4 text-sm text-yellow-900">
                    Відгук можна написати тільки після додавання твору у свій список. Додай мангу до списку на{" "}
                    <Link className="font-medium underline" href={`/manga/${manga.id}`}>
                        сторінці твору
                    </Link>
                    .
                </div>
            )}
        </main>
    );
}
