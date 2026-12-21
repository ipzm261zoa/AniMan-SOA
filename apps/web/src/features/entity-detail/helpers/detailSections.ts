import type {TabItem} from "@/components/ui/Tabs";

export const DETAIL_WORKS_LIMIT = 10;
export const DETAIL_VOICES_LIMIT = 6;

/// Якірні вкладки детальної сторінки персонажа/людини (як sectionTabs в аніме).
/// «Огляд» і «Обговорення» — завжди; роботи/озвучування — лише за наявності.
export function getDetailTabs(counts: {anime: number; manga: number; voices: number; comments: number}): TabItem[] {
    return [
        {label: "Огляд", href: "#overview", active: true},
        ...(counts.anime > 0 ? [{label: "Аніме", href: "#anime", count: counts.anime}] : []),
        ...(counts.manga > 0 ? [{label: "Манга", href: "#manga", count: counts.manga}] : []),
        ...(counts.voices > 0 ? [{label: "Озвучування", href: "#voices", count: counts.voices}] : []),
        {label: "Обговорення", href: "#discussion", count: counts.comments},
    ];
}
