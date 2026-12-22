import {RECOMMENDATION_CANDIDATE_LIMIT, type RecommendationStatsData} from "@animan/contracts";

type Props = {
    stats: RecommendationStatsData;
};

const numberFormat = new Intl.NumberFormat("uk-UA");

function formatCount(value: number) {
    return numberFormat.format(value);
}

export default function RecommendationStats({stats}: Props) {
    const totalListCount = stats.animeListCount + stats.mangaListCount;
    const totalFavoriteCount = stats.favoriteSignalCount + stats.peopleFavoriteCount;
    const items = [
        {label: "У списках", value: totalListCount, hint: `${stats.animeListCount} аніме / ${stats.mangaListCount} манга`},
        {label: "Оцінено", value: stats.ratedCount, hint: "Впливає на силу вподобань"},
        {label: "Відгуки та реакції", value: stats.reviewSignalCount, hint: "Додаткові сигнали інтересу"},
        {label: "Улюблене", value: totalFavoriteCount, hint: "Твори та люди"},
        {label: "Реакції", value: stats.feedbackSignalCount, hint: "Реакції на рекомендації"},
        {label: "Схожі користувачі", value: stats.similarUserCount, hint: "Для спільнотного методу"},
        {label: "Кинуто", value: stats.droppedCount, hint: "Такі франшизи не просуваються"},
    ];

    return (
        <section className="rounded-am-md border border-am-border bg-am-surface p-4 shadow-am-1">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-am-border pb-3">
                <div>
                    <h2 className="text-lg font-bold text-am-ink">Статистика рекомендацій</h2>
                    <p className="mt-1 text-sm text-am-ink-3">
                        Система перевіряє до {formatCount(RECOMMENDATION_CANDIDATE_LIMIT)} кандидатів і прибирає твори, які вже є у списку, крім запланованих.
                    </p>
                </div>
                {stats.droppedRelatedExclusionCount > 0 && (
                    <div className="rounded-am-sm border border-am-warn-soft bg-am-warn-soft px-3 py-2 text-sm text-am-warn-ink">
                        Приховано пов&apos;язаних з “Кинуто”: <b>{formatCount(stats.droppedRelatedExclusionCount)}</b>
                    </div>
                )}
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((item) => (
                    <div className="rounded-am-sm border border-am-border bg-am-surface-2 p-3" key={item.label}>
                        <div className="text-2xl font-bold tabular-nums text-am-ink">{formatCount(item.value)}</div>
                        <div className="mt-1 text-sm font-semibold text-am-ink-2">{item.label}</div>
                        <div className="mt-1 text-xs text-am-ink-3">{item.hint}</div>
                    </div>
                ))}
            </div>
        </section>
    );
}
