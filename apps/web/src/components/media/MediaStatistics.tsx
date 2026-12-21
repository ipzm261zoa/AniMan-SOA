import type {MediaStats} from "@/lib/data/mediaStats";
import {StatusBar} from "@/components/ui/StatusBar";

type Props = {
    stats: MediaStats;
};

const countFormatter = new Intl.NumberFormat("uk-UA");

const STATUS_COLORS = [
    "var(--am-primary)",
    "var(--am-success)",
    "var(--am-warn)",
    "var(--am-danger)",
    "var(--am-ink-4)",
];

function formatCount(value: number) {
    return countFormatter.format(value);
}

function scoreBarColor(score: number) {
    if (score >= 8) return "var(--am-success)";
    if (score >= 6.5) return "var(--am-primary)";
    if (score >= 5) return "var(--am-warn)";
    return "var(--am-danger)";
}

export function MediaActivityStats({stats}: Props) {
    const items = [
        {label: "Відгуків", value: stats.reviewCount},
        {label: "Коментарів", value: stats.commentCount},
        {label: "В улюбленому", value: stats.favoriteCount},
    ].filter((item) => item.value > 0);

    if (items.length === 0) {
        return null;
    }

    return (
        <div className="mt-4 grid gap-1 text-[13px]">
            {items.map((item) => (
                <div className="flex justify-between gap-3" key={item.label}>
                    <span className="text-am-ink-3">{item.label}</span>
                    <span className="font-semibold tabular-nums text-am-ink">{formatCount(item.value)}</span>
                </div>
            ))}
        </div>
    );
}

export default function MediaStatistics({stats}: Props) {
    const averageScore = stats.averageScore !== null ? Number(stats.averageScore.toFixed(2)) : null;
    const maxScoreCount = Math.max(...stats.scoreDistribution.map((item) => item.count), 0);
    const hasAnyStats = stats.scoreCount > 0 || stats.listTotalCount > 0;

    if (!hasAnyStats) {
        return <p className="text-sm text-am-ink-3">Статистики ще немає</p>;
    }

    const segments = stats.statusDistribution.map((item, index) => ({
        label: item.label,
        value: item.count,
        color: STATUS_COLORS[index % STATUS_COLORS.length],
    }));

    const tiles: {label: string; value: string}[] = [];
    if (averageScore !== null && averageScore > 0) {
        tiles.push({label: "Середня оцінка", value: averageScore.toFixed(2)});
    }
    if (stats.scoreCount > 0) {
        tiles.push({label: "Оцінили", value: formatCount(stats.scoreCount)});
    }
    if (stats.listTotalCount > 0) {
        tiles.push({label: "У списках", value: formatCount(stats.listTotalCount)});
    }
    if (stats.reviewCount > 0) {
        tiles.push({label: "Відгуків", value: formatCount(stats.reviewCount)});
    }

    return (
        <div className="grid gap-4">
            {segments.length > 0 && (
                <div className="grid gap-2">
                    <div className="flex justify-between text-[11px] text-am-ink-3">
                        <span>Розподіл у списках</span>
                        <span className="tabular-nums">{formatCount(stats.listTotalCount)}</span>
                    </div>
                    <StatusBar segments={segments} />
                    <div className="flex flex-wrap gap-x-3 gap-y-1">
                        {segments.map((segment) => (
                            <span className="inline-flex items-center gap-1.5 text-[11px] text-am-ink-3" key={segment.label}>
                                <span className="h-2 w-2 rounded-[2px]" style={{backgroundColor: segment.color}} />
                                {segment.label}
                                <b className="tabular-nums text-am-ink-2">{formatCount(segment.value)}</b>
                            </span>
                        ))}
                    </div>
                </div>
            )}

            {tiles.length > 0 && (
                <div className="grid grid-cols-2 gap-2.5">
                    {tiles.map((tile) => (
                        <div className="rounded-am-sm border border-am-border bg-am-surface-2 px-3 py-2" key={tile.label}>
                            <div className="text-[11px] text-am-ink-3">{tile.label}</div>
                            <div className="text-lg font-bold tabular-nums text-am-ink">{tile.value}</div>
                        </div>
                    ))}
                </div>
            )}

            {stats.scoreCount > 0 && (
                <div className="grid gap-2">
                    <div className="text-[11px] text-am-ink-3">Розподіл оцінок</div>
                    <div className="flex h-16 items-end gap-1">
                        {stats.scoreDistribution.map((item) => (
                            <div className="grid flex-1 content-end gap-1" key={item.score}>
                                <div
                                    className="rounded-[2px]"
                                    style={{
                                        height: item.count > 0 && maxScoreCount > 0 ? `${Math.max((item.count / maxScoreCount) * 52, 2)}px` : "0",
                                        backgroundColor: scoreBarColor(item.score),
                                        opacity: 0.85,
                                    }}
                                    title={`${item.score}: ${formatCount(item.count)}`}
                                />
                                <div className="text-center text-[10px] tabular-nums text-am-ink-4">{item.score}</div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
