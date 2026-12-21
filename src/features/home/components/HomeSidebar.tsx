import Link from "next/link";
import {Card} from "@/components/ui/Card";
import {StatusBar} from "@/components/ui/StatusBar";
import {BookmarkIcon, ChevronRightIcon, PlayIcon, PlusIcon, StarIcon} from "@/components/ui/icons";
import {getListStatusColor} from "@/lib/helpers/mediaList";

type StatusSummary = {label: string; value: string; count: number};
type ListSummary = {total: number; statuses: StatusSummary[]};

type Props = {
    nickname: string;
    anime: ListSummary;
    manga: ListSummary;
};

const animeChips = [
    {label: "Що виходить", href: `/anime?status=${encodeURIComponent("Виходить")}&sort=popularity-desc`},
    {label: "Популярні", href: "/anime?sort=popularity-desc"},
    {label: "За рейтингом", href: "/anime?sort=rating-desc"},
    {label: "ТБ-серіали", href: `/anime?kind=${encodeURIComponent("ТБ-серіал")}`},
    {label: "Фільми", href: `/anime?kind=${encodeURIComponent("Фільм")}`},
    {label: "Студії", href: "/studio"},
];

const mangaChips = [
    {label: "Манхва", href: `/manga?kind=${encodeURIComponent("Манхва")}`},
    {label: "Маньхуа", href: `/manga?kind=${encodeURIComponent("Маньхуа")}`},
    {label: "Ваншот", href: `/manga?kind=${encodeURIComponent("Ваншот")}`},
    {label: "Додзінсі", href: `/manga?kind=${encodeURIComponent("Додзінсі")}`},
    {label: "Видавництва", href: "/publisher"},
];

const quickLinks = [
    {label: "Рекомендації для вас", href: "/recommendations", icon: <PlusIcon size={14} />, tone: "bg-am-primary-soft text-am-primary-ink"},
    {label: "Список перегляду", href: "/profile", icon: <BookmarkIcon size={14} />, tone: "bg-am-secondary-soft text-am-secondary-ink"},
    {label: "Топ цього сезону", href: `/anime?status=${encodeURIComponent("Виходить")}&sort=popularity-desc`, icon: <StarIcon size={14} />, tone: "bg-am-success-soft text-am-success-ink"},
    // TODO: розкоментувати, коли з'явиться логіка активності друзів (поки такої немає)
    // {label: "Активність друзів", href: "/profile", icon: <ChevronRightIcon size={14} />, tone: "bg-am-surface-2 text-am-ink-3"},
];

function ListSummaryCard({title, href, summary, accent}: {title: string; href: string; summary: ListSummary; accent: "primary" | "secondary"}) {
    const segments = summary.statuses
        .filter((status) => status.count > 0)
        .map((status) => ({label: status.label, value: status.count, color: getListStatusColor(status.value)}));

    return (
        <Card className="grid gap-3" pad="lg">
            <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                    <span className={`inline-flex h-7 w-7 items-center justify-center rounded-am-sm ${accent === "primary" ? "bg-am-primary-soft text-am-primary-ink" : "bg-am-secondary-soft text-am-secondary-ink"}`}>
                        {accent === "primary" ? <PlayIcon size={14} /> : <BookmarkIcon size={14} />}
                    </span>
                    <div>
                        <div className="text-sm font-bold text-am-ink">{title}</div>
                        <div className="text-[11px] tabular-nums text-am-ink-3">{summary.total} тайтлів усього</div>
                    </div>
                </div>
                <Link className="inline-flex items-center gap-1 text-xs font-semibold text-am-primary-ink hover:underline" href={href}>
                    Відкрити <ChevronRightIcon size={11} />
                </Link>
            </div>
            {segments.length > 0 ? (
                <>
                    <StatusBar segments={segments} />
                    <div className="grid grid-cols-3 gap-x-3 gap-y-1.5">
                        {segments.map((segment) => (
                            <div className="min-w-0" key={segment.label}>
                                <div className="flex items-center gap-1.5">
                                    <span className="h-2 w-2 shrink-0 rounded-[2px]" style={{backgroundColor: segment.color}} />
                                    <span className="truncate text-[11px] text-am-ink-3">{segment.label}</span>
                                </div>
                                <div className="text-sm font-bold tabular-nums text-am-ink">{segment.value}</div>
                            </div>
                        ))}
                    </div>
                </>
            ) : (
                <p className="text-sm text-am-ink-3">Список порожній</p>
            )}
        </Card>
    );
}

function QuickNavigation() {
    return (
        <Card className="grid gap-2.5" pad="lg">
            <div className="text-[11px] font-bold uppercase tracking-wide text-am-ink-3">Швидка навігація</div>
            <div className="grid gap-2">
                {quickLinks.map((item) => (
                    <Link
                        className="flex items-center gap-2.5 rounded-am-sm border border-am-border bg-am-surface px-3 py-2.5 text-sm font-bold text-am-ink transition hover:border-am-border-strong hover:bg-am-surface-2"
                        href={item.href}
                        key={item.label}
                    >
                        <span className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-am-sm ${item.tone}`}>
                            {item.icon}
                        </span>
                        <span className="truncate">{item.label}</span>
                    </Link>
                ))}
            </div>
        </Card>
    );
}

function ChipList({label, chips}: {label: string; chips: {label: string; href: string}[]}) {
    return (
        <div>
            <div className="mb-2 text-[11px] font-bold uppercase tracking-wide text-am-ink-3">{label}</div>
            <div className="flex flex-wrap gap-1.5">
                {chips.map((chip) => (
                    <Link
                        className="rounded-full border border-am-border bg-am-surface px-2.5 py-1 text-xs font-semibold text-am-ink-2 transition hover:border-am-border-strong"
                        href={chip.href}
                        key={chip.label}
                    >
                        {chip.label}
                    </Link>
                ))}
            </div>
        </div>
    );
}

export default function HomeSidebar({nickname, anime, manga}: Props) {
    const profilePath = `/profile/${encodeURIComponent(nickname)}`;

    return (
        <div className="grid content-start gap-4">
            <ListSummaryCard accent="primary" href={`${profilePath}/list/anime`} summary={anime} title="Аніме-список" />
            <ListSummaryCard accent="secondary" href={`${profilePath}/list/manga`} summary={manga} title="Манґа-список" />
            <QuickNavigation />
            <Card className="grid gap-4" pad="lg">
                <ChipList chips={animeChips} label="Каталог · Аніме" />
                <ChipList chips={mangaChips} label="Каталог · Манґа" />
            </Card>
        </div>
    );
}
