import type {Metadata} from "next";
import Link from "next/link";
import {notFound} from "next/navigation";
import {Badge} from "@/components/ui/Badge";
import {Card, SectionHeader, StatRow} from "@/components/ui/Card";
import {Tabs} from "@/components/ui/Tabs";
import {buttonClasses} from "@/components/ui/button";
import CommentSection from "@/features/comments/components/CommentSection";
import {getMediaComments} from "@/features/comments/data/comments";
import DetailHeader from "@/features/entity-detail/components/DetailHeader";
import EntitySidebar from "@/features/entity-detail/components/EntitySidebar";
import VoiceRows from "@/features/entity-detail/components/VoiceRows";
import WorksGrid from "@/features/entity-detail/components/WorksGrid";
import {getVisibleAltNames} from "@/features/entity-detail/helpers/altNames";
import {DETAIL_VOICES_LIMIT, DETAIL_WORKS_LIMIT, getDetailTabs} from "@/features/entity-detail/helpers/detailSections";
import {getFavoriteCount, getUserFavoriteState} from "@/features/favorites/data/favorites";
import {getCurrentUser} from "@/lib/auth";
import {getCharacterId} from "@/lib/data/characters";
import {getImageSrc, getLocalizedName} from "@/lib/helpers/display";
import {buildMetadata, metaDescription} from "@/lib/helpers/metadata";
import {IdPromise} from "@/types/interfaces";

export async function generateMetadata({params}: IdPromise): Promise<Metadata> {
    const {id} = await params;
    const character = await getCharacterId(Number(id));

    if (!character) {
        return {title: "Персонажа не знайдено"};
    }

    const name = getLocalizedName(character, "Персонаж");

    return buildMetadata({
        title: `${name} · Персонаж`,
        description: metaDescription(character.biography, `Персонаж «${name}»: опис, аніме та манга, де зʼявляється, актори озвучення — на AniMan.`),
        path: `/character/${id}`,
        image: `/api/og/character/${id}`,
    });
}

export default async function CharacterDetailPage({params}: IdPromise) {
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

    const [favoriteCount, favoriteState] = await Promise.all([
        getFavoriteCount("character", characterId),
        user ? getUserFavoriteState(user.id, "character", characterId) : Promise.resolve({isFavorite: false}),
    ]);

    const name = getLocalizedName(character, "Персонаж");
    const altNames = getVisibleAltNames(character);
    const birthday = character.birthday ? new Date(character.birthday).toLocaleDateString("uk-UA") : null;

    return (
        <main className="min-w-0">
            <div className="grid gap-6">
                <DetailHeader
                    altNames={altNames}
                    badges={
                        <>
                            {birthday && <Badge size="lg" tone="neutral">🎂 {birthday}</Badge>}
                            {character.animes.length > 0 && <Badge size="lg" tone="neutral">{character.animes.length} аніме</Badge>}
                            {character.mangas.length > 0 && <Badge size="lg" tone="neutral">{character.mangas.length} манга</Badge>}
                        </>
                    }
                    breadcrumbs={[{label: "Каталог", href: "/"}, {label: "Персонажі", href: "/character"}, {label: name}]}
                    title={character.nameUa || character.nameEn}
                    titleSecondary={character.nameUa ? character.nameEn : null}
                />

                <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
                    <EntitySidebar
                        favoriteCount={favoriteCount}
                        id={character.id}
                        imageSrc={getImageSrc(character)}
                        capabilities={user?.capabilities}
                        isAuthenticated={Boolean(user)}
                        isFavorite={favoriteState.isFavorite}
                        name={name}
                        type="character"
                    />

                    <div className="grid min-w-0 gap-4 lg:gap-6">
                        <Tabs
                            items={getDetailTabs({
                                anime: character.animes.length,
                                manga: character.mangas.length,
                                voices: character.voices.length,
                                comments: commentPage.totalCount,
                            })}
                        />

                        <section className="grid scroll-mt-24 gap-4 lg:gap-6" id="overview">
                            <Card>
                                <SectionHeader className="mb-2.5" title="Інформація" />
                                <div className="grid gap-x-8 sm:grid-cols-2">
                                    <StatRow label="Англійське ім’я" value={character.nameEn} />
                                    {character.nameUa && <StatRow label="Українське ім’я" value={character.nameUa} />}
                                    {character.nameJp && <StatRow label="Японське ім’я" value={character.nameJp} />}
                                    {birthday && <StatRow label="День народження" value={birthday} />}
                                    {altNames.length > 0 && <StatRow label="Альтернативні імена" value={altNames.join(" / ")} />}
                                </div>
                            </Card>

                            <Card>
                                <SectionHeader className="mb-2.5" title="Опис персонажу" />
                                {character.biography
                                    ? <p className="whitespace-pre-line text-sm leading-relaxed text-am-ink-2">{character.biography}</p>
                                    : <p className="text-sm text-am-ink-3">Опис персонажу ще не додано.</p>}
                            </Card>
                        </section>

                        {character.animes.length > 0 && (
                            <section className="scroll-mt-24" id="anime">
                                <Card>
                                    <SectionHeader
                                        action={character.animes.length > DETAIL_WORKS_LIMIT && (
                                            <Link className={buttonClasses({variant: "outline", size: "sm"})} href={`/character/${characterId}/anime`}>
                                                Показати всі ({character.animes.length})
                                            </Link>
                                        )}
                                        className="mb-3"
                                        count={character.animes.length}
                                        title="Аніме"
                                    />
                                    <WorksGrid emptyText="Аніме ще не додано." items={character.animes.slice(0, DETAIL_WORKS_LIMIT).map((item) => ({target: item.anime}))} type="anime" />
                                </Card>
                            </section>
                        )}

                        {character.mangas.length > 0 && (
                            <section className="scroll-mt-24" id="manga">
                                <Card>
                                    <SectionHeader
                                        action={character.mangas.length > DETAIL_WORKS_LIMIT && (
                                            <Link className={buttonClasses({variant: "outline", size: "sm"})} href={`/character/${characterId}/manga`}>
                                                Показати всі ({character.mangas.length})
                                            </Link>
                                        )}
                                        className="mb-3"
                                        count={character.mangas.length}
                                        title="Манга"
                                    />
                                    <WorksGrid emptyText="Манга ще не додана." items={character.mangas.slice(0, DETAIL_WORKS_LIMIT).map((item) => ({target: item.manga}))} type="manga" />
                                </Card>
                            </section>
                        )}

                        {character.voices.length > 0 && (
                            <section className="scroll-mt-24" id="voices">
                                <Card>
                                    <SectionHeader
                                        action={character.voices.length > DETAIL_VOICES_LIMIT && (
                                            <Link className={buttonClasses({variant: "outline", size: "sm"})} href={`/character/${characterId}/voices`}>
                                                Показати всі ({character.voices.length})
                                            </Link>
                                        )}
                                        className="mb-3"
                                        count={character.voices.length}
                                        title="Озвучування"
                                    />
                                    <VoiceRows
                                        emptyText="Озвучування ще не додано."
                                        items={character.voices.slice(0, DETAIL_VOICES_LIMIT).map((voice) => ({
                                            id: voice.id,
                                            name: getLocalizedName(voice.people, "Людина"),
                                            imageSrc: getImageSrc(voice.people),
                                            href: `/people/${voice.people.id}`,
                                            sublabel: voice.language,
                                        }))}
                                    />
                                </Card>
                            </section>
                        )}

                        <section className="scroll-mt-24" id="discussion">
                            <CommentSection
                                allHref={`/character/${characterId}/comments`}
                                comments={commentPage.comments}
                                currentUserId={user?.id ?? null}
                                hasMore={commentPage.hasMore}
                                capabilities={user?.capabilities}
                                isAuthenticated={Boolean(user)}
                                mediaId={characterId}
                                totalCount={commentPage.totalCount}
                                type="character"
                            />
                        </section>
                    </div>
                </div>
            </div>
        </main>
    );
}
