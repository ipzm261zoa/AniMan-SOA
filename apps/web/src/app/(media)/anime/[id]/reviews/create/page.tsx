import type {Metadata} from "next";
import Link from "next/link";
import {notFound} from "next/navigation";
import ReviewForm from "@/features/reviews/components/ReviewForm";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {getCurrentUser} from "@/lib/auth";
import {getAnimeId} from "@/lib/data/anime";
import {getImageSrc, getMediaTitle} from "@/lib/helpers/display";
import {buildMetadata} from "@/lib/helpers/metadata";
import {getUserAnimeListItem} from "@/lib/data/mediaList";
import {getUserMediaReview} from "@/features/reviews/data/reviews";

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
        title: `Нова рецензія · ${title}`,
        description: `Написати рецензію на аніме «${title}».`,
        path: `/anime/${id}/reviews/create`,
        image: getImageSrc(data),
        noindex: true,
    });
}

export default async function CreateAnimeReviewPage({params}: Props) {
    const {id} = await params;
    const animeId = Number(id);
    const anime = await getAnimeId(animeId);

    if (!anime) {
        notFound();
    }

    const user = await getCurrentUser();
    const title = anime.titleUa || anime.titleRomaji;

    if (!user) {
        return (
            <main>
                <Breadcrumbs
                    items={[
                        {label: "Каталог аніме", href: "/anime"},
                        {label: title, href: `/anime/${anime.id}`},
                        {label: "Написати відгук"},
                    ]}
                />
                <div className="mt-5 border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700">
                    Щоб написати відгук, потрібно{" "}
                    <Link className="font-medium underline" href={`/auth/login?next=/anime/${anime.id}/reviews/create`}>
                        увійти
                    </Link>
                    .
                </div>
            </main>
        );
    }

    const [listItem, review] = await Promise.all([
        getUserAnimeListItem(user.id, anime.id),
        getUserMediaReview(user.id, "anime", anime.id),
    ]);

    return (
        <main>
            <Breadcrumbs
                items={[
                    {label: "Каталог аніме", href: "/anime"},
                    {label: title, href: `/anime/${anime.id}`},
                    {label: "Написати відгук"},
                ]}
            />
            <h1 className="mt-4 text-2xl font-bold">{review ? "Редагувати відгук" : "Написати відгук"}</h1>
            {listItem ? (
                <ReviewForm
                    initialReview={review}
                    listScore={listItem.score}
                    mediaId={anime.id}
                    mediaTitle={title}
                    reviewId={review?.id}
                    type="anime"
                />
            ) : (
                <div className="mt-5 border border-yellow-200 bg-yellow-50 p-4 text-sm text-yellow-900">
                    Відгук можна написати тільки після додавання твору у свій список. Додай аніме до списку на{" "}
                    <Link className="font-medium underline" href={`/anime/${anime.id}`}>
                        сторінці твору
                    </Link>
                    .
                </div>
            )}
        </main>
    );
}
