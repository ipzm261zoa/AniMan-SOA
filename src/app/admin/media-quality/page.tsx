import Link from "next/link";
import {redirect} from "next/navigation";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {getCurrentUser} from "@/lib/auth";
import {can} from "@/features/auth/helpers/permissions";
import {
    createMediaQualitySummary,
    createMediaQualitySummaryByType,
    filterMediaQualityReport,
    getMediaQualityReport,
} from "@/lib/media-quality/report";
import type {
    MediaQualityIssue,
    MediaQualityReportItem,
    MediaQualitySeverity,
    MediaQualityType,
} from "@/lib/media-quality/types";
import {buildMetadata} from "@/lib/helpers/metadata";

export const metadata = buildMetadata({
    title: "Якість даних",
    description: "Контроль якості даних каталогу AniMan.",
    noindex: true,
});

type SearchParams = Record<string, string | string[] | undefined>;

type Props = {
    searchParams: Promise<SearchParams>;
};

const TYPE_FILTERS: {label: string; value: "all" | MediaQualityType}[] = [
    {label: "Усі", value: "all"},
    {label: "Аніме", value: "anime"},
    {label: "Манга", value: "manga"},
];

const SEVERITY_FILTERS: {label: string; value: "all" | MediaQualitySeverity}[] = [
    {label: "Усі", value: "all"},
    {label: "Помилки", value: "error"},
    {label: "Попередження", value: "warning"},
    {label: "Інформація", value: "info"},
];

const TYPE_LABELS: Record<MediaQualityType, string> = {
    anime: "Аніме",
    manga: "Манга",
};

const SEVERITY_LABELS: Record<MediaQualitySeverity, string> = {
    error: "Помилки",
    warning: "Попередження",
    info: "Інформація",
};

function getParam(searchParams: SearchParams, key: string) {
    const value = searchParams[key];

    return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function getTypeFilter(value: string): "all" | MediaQualityType {
    return value === "anime" || value === "manga" ? value : "all";
}

function getSeverityFilter(value: string): "all" | MediaQualitySeverity {
    return value === "error" || value === "warning" || value === "info" ? value : "all";
}

function getFilterHref(type: "all" | MediaQualityType, severity: "all" | MediaQualitySeverity) {
    const params = new URLSearchParams();

    if (type !== "all") {
        params.set("type", type);
    }

    if (severity !== "all") {
        params.set("severity", severity);
    }

    const query = params.toString();

    return query ? `/admin/media-quality?${query}` : "/admin/media-quality";
}

function getSeverityClassName(severity: MediaQualitySeverity) {
    switch (severity) {
        case "error":
            return "border-red-200 bg-red-50 text-red-700";
        case "warning":
            return "border-amber-200 bg-amber-50 text-amber-800";
        case "info":
            return "border-blue-200 bg-blue-50 text-blue-700";
    }
}

function getIssueCounts(item: MediaQualityReportItem) {
    return item.issues.reduce<Record<MediaQualitySeverity, number>>((counts, issue) => {
        counts[issue.severity] += 1;

        return counts;
    }, {
        error: 0,
        warning: 0,
        info: 0,
    });
}

function getViewHref(item: MediaQualityReportItem) {
    return `/${item.type}/${item.id}`;
}

function getEditHref(item: MediaQualityReportItem) {
    return `/${item.type}/update/${item.id}`;
}

function QualityTypeSummary({
    items,
    label,
    summary,
}: {
    items: number;
    label: string;
    summary: Record<MediaQualitySeverity, number>;
}) {
    return (
        <div className="border border-gray-200 bg-white px-4 py-3">
            <div className="text-xs font-medium uppercase text-gray-500">{label}</div>
            <div className="mt-1 text-sm">
                Творів: <b>{items}</b> / Помилок: <b>{summary.error}</b> / Попереджень: <b>{summary.warning}</b> / Інформаційних: <b>{summary.info}</b>
            </div>
        </div>
    );
}

function SummaryTile({label, value, tone = "default"}: {label: string; value: number; tone?: "default" | "error" | "warning" | "info"}) {
    const toneClassName = {
        default: "border-gray-200 bg-white text-gray-900",
        error: "border-red-200 bg-red-50 text-red-800",
        warning: "border-amber-200 bg-amber-50 text-amber-900",
        info: "border-blue-200 bg-blue-50 text-blue-800",
    }[tone];

    return (
        <div className={`border px-4 py-3 ${toneClassName}`}>
            <div className="text-xs font-medium uppercase text-gray-500">{label}</div>
            <div className="mt-1 text-2xl font-semibold">{value}</div>
        </div>
    );
}

function FilterLink({
    active,
    href,
    label,
}: {
    active: boolean;
    href: string;
    label: string;
}) {
    return (
        <Link
            className={active
                ? "border border-gray-900 bg-gray-900 px-3 py-1.5 text-sm font-medium text-white"
                : "border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:border-gray-500"}
            href={href}
        >
            {label}
        </Link>
    );
}

function IssueRow({issue}: {issue: MediaQualityIssue}) {
    return (
        <li className={`border px-3 py-2 text-sm ${getSeverityClassName(issue.severity)}`}>
            <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold uppercase">{SEVERITY_LABELS[issue.severity]}</span>
                {issue.field && <span className="text-xs text-gray-600">{issue.field}</span>}
                <span>{issue.message}</span>
            </div>
            {issue.relatedMedia && (
                <div className="mt-1 text-xs">
                    Збіг з альтернативною назвою:
                    {" "}
                    <Link className="font-medium underline" href={`/${issue.relatedMedia.type}/${issue.relatedMedia.id}`}>
                        {TYPE_LABELS[issue.relatedMedia.type]} #{issue.relatedMedia.id} {issue.relatedMedia.title}
                    </Link>
                    {" "}
                    ({issue.relatedMedia.matchedTitle})
                </div>
            )}
        </li>
    );
}

function QualityItem({item}: {item: MediaQualityReportItem}) {
    const counts = getIssueCounts(item);

    return (
        <details className="border border-gray-200 bg-white" open={counts.error > 0}>
            <summary className="grid cursor-pointer gap-3 px-4 py-3 md:grid-cols-[1fr_auto] md:items-center">
                <div>
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold uppercase text-gray-500">{TYPE_LABELS[item.type]}</span>
                        <span className="text-xs text-gray-500">#{item.id}</span>
                        <span className="font-semibold text-black">{item.title}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-2 text-xs">
                        {counts.error > 0 && <span className="text-red-700">Помилок: {counts.error}</span>}
                        {counts.warning > 0 && <span className="text-amber-700">Попереджень: {counts.warning}</span>}
                        {counts.info > 0 && <span className="text-blue-700">Інформаційних: {counts.info}</span>}
                    </div>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Link className="border border-gray-300 px-3 py-1 text-sm hover:bg-gray-50" href={getViewHref(item)}>
                        Відкрити
                    </Link>
                    <Link className="border border-blue-300 px-3 py-1 text-sm text-blue-700 hover:bg-blue-50" href={getEditHref(item)}>
                        Редагувати
                    </Link>
                </div>
            </summary>
            <ul className="grid gap-2 border-t border-gray-100 p-4">
                {item.issues.map((issue, index) => (
                    <IssueRow issue={issue} key={`${issue.code}-${issue.field ?? "field"}-${index}`} />
                ))}
            </ul>
        </details>
    );
}

export default async function MediaQualityPage({searchParams}: Props) {
    const user = await getCurrentUser();

    if (!user) {
        redirect("/auth/login?next=/admin/media-quality");
    }

    if (!can(user.capabilities, "media.audit")) {
        redirect("/");
    }

    const params = await searchParams;
    const type = getTypeFilter(getParam(params, "type"));
    const severity = getSeverityFilter(getParam(params, "severity"));
    const report = await getMediaQualityReport();
    const filteredReport = filterMediaQualityReport(report, {type, severity});
    const summary = createMediaQualitySummary(report);
    const summaryByType = createMediaQualitySummaryByType(report);

    return (
        <main className="grid gap-5">
            <Breadcrumbs
                items={[
                    {label: "Адмін"},
                    {label: "Аудит медіа"},
                ]}
            />

            <header className="grid gap-2">
                <h1 className="text-3xl font-semibold text-black">Аудит якості медіа</h1>
                <p className="text-sm text-gray-600">
                    Звіт лише для перегляду: неповні дані, неправильна писемність назв і підозрілі переклади.
                </p>
            </header>

            <section className="grid gap-3">
                <div className="grid gap-3 md:grid-cols-4">
                    <SummaryTile label="Проблемні твори" value={summary.items} />
                    <SummaryTile label="Помилки" tone="error" value={summary.error} />
                    <SummaryTile label="Попередження" tone="warning" value={summary.warning} />
                    <SummaryTile label="Інформація" tone="info" value={summary.info} />
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                    <QualityTypeSummary
                        items={summaryByType.anime.items}
                        label="Аніме"
                        summary={summaryByType.anime}
                    />
                    <QualityTypeSummary
                        items={summaryByType.manga.items}
                        label="Манга"
                        summary={summaryByType.manga}
                    />
                </div>
            </section>

            <section className="grid gap-3 border-y border-gray-300 py-4">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-gray-700">Тип:</span>
                    {TYPE_FILTERS.map((option) => (
                        <FilterLink
                            active={type === option.value}
                            href={getFilterHref(option.value, severity)}
                            key={option.value}
                            label={option.label}
                        />
                    ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-gray-700">Рівень:</span>
                    {SEVERITY_FILTERS.map((option) => (
                        <FilterLink
                            active={severity === option.value}
                            href={getFilterHref(type, option.value)}
                            key={option.value}
                            label={option.label}
                        />
                    ))}
                </div>
            </section>

            <section className="grid gap-3">
                <div className="text-sm text-gray-600">
                    Показано: {filteredReport.length}
                </div>

                {filteredReport.length > 0 ? (
                    <div className="grid gap-3">
                        {filteredReport.map((item) => (
                            <QualityItem item={item} key={`${item.type}-${item.id}`} />
                        ))}
                    </div>
                ) : (
                    <div className="border border-gray-200 bg-white p-6 text-center text-gray-500">
                        За цими фільтрами проблем не знайдено.
                    </div>
                )}
            </section>
        </main>
    );
}
