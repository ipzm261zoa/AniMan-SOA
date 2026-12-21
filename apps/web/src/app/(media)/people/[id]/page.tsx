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
import {getPeopleId} from "@/lib/data/people";
import {getImageSrc, getLocalizedName} from "@/lib/helpers/display";
import {buildMetadata, metaDescription} from "@/lib/helpers/metadata";
import {groupRoleRelationsById} from "@/lib/helpers/mediaPeople";
import {IdPromise} from "@/types/interfaces";

export async function generateMetadata({params}: IdPromise): Promise<Metadata> {
    const {id} = await params;
    const person = await getPeopleId(Number(id));

    if (!person) {
        return {title: "Людину не знайдено"};
    }

    const name = getLocalizedName(person, "Людина");

    return buildMetadata({
        title: `${name} · Людина`,
        description: metaDescription(person.biography, `«${name}»: ролі, роботи в аніме та манзі, акторське озвучення — на AniMan.`),
        path: `/people/${id}`,
        image: `/api/og/people/${id}`,
    });
}

export default async function PeopleDetailPage({params}: IdPromise) {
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

    const [favoriteCount, favoriteState] = await Promise.all([
        getFavoriteCount("people", peopleId),
        user ? getUserFavoriteState(user.id, "people", peopleId) : Promise.resolve({isFavorite: false}),
    ]);

    const name = getLocalizedName(person, "Людина");
    const altNames = getVisibleAltNames(person);
    const birthday = person.birthday ? new Date(person.birthday).toLocaleDateString("uk-UA") : null;
    const animeWorks = groupRoleRelationsById(person.animeWorks, (item) => item.animeId, (item) => item.anime, (item) => item.roleType);
    const mangaWorks = groupRoleRelationsById(person.mangaWorks, (item) => item.mangaId, (item) => item.manga, (item) => item.roleType);

    return (
        <main className="min-w-0">
            <div className="grid gap-6">
                <DetailHeader
                    altNames={altNames}
                    badges={
                        <>
                            {birthday && <Badge size="lg" tone="neutral">🎂 {birthday}</Badge>}
                            {animeWorks.length > 0 && <Badge size="lg" tone="neutral">{animeWorks.length} аніме</Badge>}
                            {mangaWorks.length > 0 && <Badge size="lg" tone="neutral">{mangaWorks.length} манга</Badge>}
                            {person.voiceRoles.length > 0 && <Badge size="lg" tone="neutral">{person.voiceRoles.length} озвучень</Badge>}
                        </>
                    }
                    breadcrumbs={[{label: "Каталог", href: "/"}, {label: "Люди", href: "/people"}, {label: name}]}
                    title={person.nameUa || person.nameEn}
                    titleSecondary={person.nameUa ? person.nameEn : null}
                />

                <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
                    <EntitySidebar
                        favoriteCount={favoriteCount}
                        id={person.id}
                        imageSrc={getImageSrc(person)}
                        capabilities={user?.capabilities}
                        isAuthenticated={Boolean(user)}
                        isFavorite={favoriteState.isFavorite}
                        name={name}
                        type="people"
                    />

                    <div className="grid min-w-0 gap-4 lg:gap-6">
                        <Tabs
                            items={getDetailTabs({
                                anime: animeWorks.length,
                                manga: mangaWorks.length,
                                voices: person.voiceRoles.length,
                                comments: commentPage.totalCount,
                            })}
                        />

                        <section className="grid scroll-mt-24 gap-4 lg:gap-6" id="overview">
                            <Card>
                                <SectionHeader className="mb-2.5" title="Інформація" />
                                <div className="grid gap-x-8 sm:grid-cols-2">
                                    <StatRow label="Англійське ім’я" value={person.nameEn} />
                                    {person.nameUa && <StatRow label="Українське ім’я" value={person.nameUa} />}
                                    {person.nameJp && <StatRow label="Японське ім’я" value={person.nameJp} />}
                                    {birthday && <StatRow label="День народження" value={birthday} />}
                                    {altNames.length > 0 && <StatRow label="Альтернативні імена" value={altNames.join(" / ")} />}
                                </div>
                            </Card>

                            <Card>
                                <SectionHeader className="mb-2.5" title="Опис людини" />
                                {person.biography
                                    ? <p className="whitespace-pre-line text-sm leading-relaxed text-am-ink-2">{person.biography}</p>
                                    : <p className="text-sm text-am-ink-3">Опис людини ще не додано.</p>}
                                {person.other && <p className="mt-3 border-t border-am-border pt-3 text-sm text-am-ink-3">{person.other}</p>}
                            </Card>
                        </section>

                        {animeWorks.length > 0 && (
                            <section className="scroll-mt-24" id="anime">
                                <Card>
                                    <SectionHeader
                                        action={animeWorks.length > DETAIL_WORKS_LIMIT && (
                                            <Link className={buttonClasses({variant: "outline", size: "sm"})} href={`/people/${peopleId}/anime`}>
                                                Показати всі ({animeWorks.length})
                                            </Link>
                                        )}
                                        className="mb-3"
                                        count={animeWorks.length}
                                        title="Аніме"
                                    />
                                    <WorksGrid emptyText="Аніме ще не додано." items={animeWorks.slice(0, DETAIL_WORKS_LIMIT).map((work) => ({target: work.target, roleTypes: work.roles}))} type="anime" />
                                </Card>
                            </section>
                        )}

                        {mangaWorks.length > 0 && (
                            <section className="scroll-mt-24" id="manga">
                                <Card>
                                    <SectionHeader
                                        action={mangaWorks.length > DETAIL_WORKS_LIMIT && (
                                            <Link className={buttonClasses({variant: "outline", size: "sm"})} href={`/people/${peopleId}/manga`}>
                                                Показати всі ({mangaWorks.length})
                                            </Link>
                                        )}
                                        className="mb-3"
                                        count={mangaWorks.length}
                                        title="Манга"
                                    />
                                    <WorksGrid emptyText="Манга ще не додана." items={mangaWorks.slice(0, DETAIL_WORKS_LIMIT).map((work) => ({target: work.target, roleTypes: work.roles}))} type="manga" />
                                </Card>
                            </section>
                        )}

                        {person.voiceRoles.length > 0 && (
                            <section className="scroll-mt-24" id="voices">
                                <Card>
                                    <SectionHeader
                                        action={person.voiceRoles.length > DETAIL_VOICES_LIMIT && (
                                            <Link className={buttonClasses({variant: "outline", size: "sm"})} href={`/people/${peopleId}/voices`}>
                                                Показати всі ({person.voiceRoles.length})
                                            </Link>
                                        )}
                                        className="mb-3"
                                        count={person.voiceRoles.length}
                                        title="Озвучування"
                                    />
                                    <VoiceRows
                                        emptyText="Озвучених персонажів ще не додано."
                                        items={person.voiceRoles.slice(0, DETAIL_VOICES_LIMIT).map((voice) => ({
                                            id: voice.id,
                                            name: getLocalizedName(voice.character, "Персонаж"),
                                            imageSrc: getImageSrc(voice.character),
                                            href: `/character/${voice.character.id}`,
                                            sublabel: voice.language,
                                        }))}
                                    />
                                </Card>
                            </section>
                        )}

                        <section className="scroll-mt-24" id="discussion">
                            <CommentSection
                                allHref={`/people/${peopleId}/comments`}
                                comments={commentPage.comments}
                                currentUserId={user?.id ?? null}
                                hasMore={commentPage.hasMore}
                                capabilities={user?.capabilities}
                                isAuthenticated={Boolean(user)}
                                mediaId={peopleId}
                                totalCount={commentPage.totalCount}
                                type="people"
                            />
                        </section>
                    </div>
                </div>
            </div>
        </main>
    );
}
