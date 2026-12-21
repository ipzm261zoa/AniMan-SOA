import Link from "next/link";
import type {MediaCharacterItem} from "@/features/characters/components/MediaCharacterGrid";
import {Card, SectionHeader} from "@/components/ui/Card";
import {ChevronRightIcon} from "@/components/ui/icons";
import MediaCharacterCard from "@/features/characters/components/MediaCharacterCard";

const PREVIEW_LIMIT = 6;

type Props = {
    characters: MediaCharacterItem[];
    mediaId: number;
    type: "anime" | "manga";
};

export default function MediaCharactersPreview({characters, mediaId, type}: Props) {
    const hasCharacters = characters.length > 0;
    const visibleCharacters = characters
        .filter((item) => !item.role || item.role === "Головна")
        .slice(0, PREVIEW_LIMIT);

    return (
        <Card className="grid gap-3.5" pad="lg">
            <SectionHeader
                action={
                    hasCharacters && (
                        <Link
                            className="inline-flex items-center gap-1 text-[13px] font-semibold text-am-primary-ink hover:underline"
                            href={`/${type}/${mediaId}/characters`}
                        >
                            Увесь склад <ChevronRightIcon size={12} />
                        </Link>
                    )
                }
                count={characters.length}
                subtitle="та ролі"
                title="Персонажі"
            />

            {visibleCharacters.length > 0 ? (
                <div className="grid gap-2.5 sm:grid-cols-2">
                    {visibleCharacters.map((item) => (
                        <MediaCharacterCard item={item} key={`${item.characterId}-${item.role ?? "role"}`} />
                    ))}
                </div>
            ) : (
                <p className="text-sm text-am-ink-3">Головні персонажі ще не додані.</p>
            )}
        </Card>
    );
}
