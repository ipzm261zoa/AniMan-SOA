import type {Metadata} from "next";
import {notFound} from "next/navigation";
import CommentSection from "@/features/comments/components/CommentSection";
import {getMediaComments} from "@/features/comments/data/comments";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {getCurrentUser} from "@/lib/auth";
import {getPeopleId} from "@/lib/data/people";
import {getLocalizedName} from "@/lib/helpers/display";
import {buildMetadata} from "@/lib/helpers/metadata";

type Props = {
    params: Promise<{id: string}>;
};

export async function generateMetadata({params}: Props): Promise<Metadata> {
    const {id} = await params;
    const person = await getPeopleId(Number(id));

    if (!person) {
        return {title: "Людину не знайдено"};
    }

    const name = getLocalizedName(person, "Людина");

    return buildMetadata({
        title: `Коментарі · ${name}`,
        description: `Коментарі та обговорення «${name}» на AniMan.`,
        path: `/people/${id}/comments`,
        image: person.imageUrl ?? undefined,
    });
}

export default async function PeopleCommentsPage({params}: Props) {
    const {id} = await params;
    const peopleId = Number(id);
    const [person, user, commentPage] = await Promise.all([
        getPeopleId(peopleId),
        getCurrentUser(),
        getMediaComments("people", peopleId),
    ]);

    if (!person) {
        notFound();
    }

    const title = person.nameUa || person.nameEn;

    return (
        <main className="grid gap-5">
            <Breadcrumbs
                items={[
                    {label: "Люди", href: "/people"},
                    {label: title, href: `/people/${person.id}`},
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
                mediaId={person.id}
                totalCount={commentPage.totalCount}
                type="people"
            />
        </main>
    );
}
