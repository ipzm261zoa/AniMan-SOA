import type {Metadata} from "next";
import {notFound} from "next/navigation";
import CommentSection from "@/features/comments/components/CommentSection";
import {getMediaComments} from "@/features/comments/data/comments";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {getCurrentUser} from "@/lib/auth";
import {getCharacterId} from "@/lib/data/characters";
import {getImageSrc, getLocalizedName} from "@/lib/helpers/display";
import {buildMetadata} from "@/lib/helpers/metadata";

type Props = {
    params: Promise<{id: string}>;
};

export async function generateMetadata({params}: Props): Promise<Metadata> {
    const {id} = await params;
    const character = await getCharacterId(Number(id));

    if (!character) {
        return {title: "Персонажа не знайдено"};
    }

    const name = getLocalizedName(character, "Персонаж");

    return buildMetadata({
        title: `Коментарі · ${name}`,
        description: `Коментарі та обговорення персонажа «${name}» на AniMan.`,
        path: `/character/${id}/comments`,
        image: getImageSrc(character),
    });
}

export default async function CharacterCommentsPage({params}: Props) {
    const {id} = await params;
    const characterId = Number(id);
    const [character, user, commentPage] = await Promise.all([
        getCharacterId(characterId),
        getCurrentUser(),
        getMediaComments("character", characterId),
    ]);

    if (!character) {
        notFound();
    }

    const title = character.nameUa || character.nameEn;

    return (
        <main className="grid gap-5">
            <Breadcrumbs
                items={[
                    {label: "Персонажі", href: "/character"},
                    {label: title, href: `/character/${character.id}`},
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
                mediaId={character.id}
                totalCount={commentPage.totalCount}
                type="character"
            />
        </main>
    );
}
