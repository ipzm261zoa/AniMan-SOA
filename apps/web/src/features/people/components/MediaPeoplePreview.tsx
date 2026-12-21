import Link from "next/link";
import type {MediaPeopleItem} from "@/features/people/components/MediaPeopleGrid";
import {Card, SectionHeader} from "@/components/ui/Card";
import {ChevronRightIcon} from "@/components/ui/icons";
import {groupRoleRelationsById} from "@/lib/helpers/mediaPeople";
import MediaPeopleCard from "@/features/people/components/MediaPeopleCard";

const PREVIEW_LIMIT = 6;

type Props = {
    people: MediaPeopleItem[];
    mediaId: number;
    type: "anime" | "manga";
};

export default function MediaPeoplePreview({people, mediaId, type}: Props) {
    const hasPeople = people.length > 0;
    const groupedPeople = groupRoleRelationsById(
        people,
        (item) => item.peopleId,
        (item) => item.people,
        (item) => item.roleType,
    ).slice(0, PREVIEW_LIMIT);

    return (
        <Card className="grid gap-3.5" pad="lg">
            <SectionHeader
                action={
                    hasPeople && (
                        <Link
                            className="inline-flex items-center gap-1 text-[13px] font-semibold text-am-primary-ink hover:underline"
                            href={`/${type}/${mediaId}/people`}
                        >
                            Увесь склад <ChevronRightIcon size={12} />
                        </Link>
                    )
                }
                count={people.length}
                title="Команда"
            />

            {groupedPeople.length > 0 ? (
                <div className="grid gap-2.5 sm:grid-cols-2">
                    {groupedPeople.map((item) => (
                        <MediaPeopleCard item={item} key={item.target.id} />
                    ))}
                </div>
            ) : (
                <p className="text-sm text-am-ink-3">Люди ще не додані.</p>
            )}
        </Card>
    );
}
