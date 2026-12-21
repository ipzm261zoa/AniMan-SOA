import CalendarCard from "@/features/calendar/components/CalendarCard";
import type {CalendarDay} from "@/features/calendar/data/calendar";

const WEEKEND_DAYS = new Set(["Субота", "Неділя"]);

export default function CalendarDaySection({day, now, isToday}: {day: CalendarDay; now: Date; isToday: boolean}) {
    const isWeekend = WEEKEND_DAYS.has(day.weekdayLabel);

    const headerClass = isToday
        ? "border-am-primary bg-am-primary"
        : isWeekend
            ? "border-amber-200 bg-amber-50"
            : "border-am-border bg-am-surface";
    const dateClass = isToday ? "text-white" : isWeekend ? "text-amber-900" : "text-am-ink";
    const weekdayClass = isToday ? "text-white/80" : isWeekend ? "text-amber-700" : "text-am-ink-3";

    return (
        <section className="grid gap-3">
            <header className={`flex flex-wrap items-center justify-between gap-2 rounded-am-md border px-4 py-2.5 ${headerClass}`}>
                <div className="leading-tight">
                    <div className={`text-xl font-extrabold ${dateClass}`}>{day.dayLabel}</div>
                    <div className={`text-[11px] font-bold uppercase tracking-wider ${weekdayClass}`}>{day.weekdayLabel}</div>
                </div>
                {isToday && (
                    <span className="rounded-am-sm bg-white px-2 py-0.5 text-[11px] font-bold tracking-wide text-am-primary">
                        СЬОГОДНІ
                    </span>
                )}
            </header>

            {day.items.length > 0 ? (
                <div className="grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-4 sm:grid-cols-[repeat(auto-fill,minmax(140px,1fr))]">
                    {day.items.map((item) => (
                        <CalendarCard item={item} key={`${item.anime.id}-${item.episode}`} now={now} />
                    ))}
                </div>
            ) : (
                <p className="text-sm text-am-ink-3">— нічого не виходить</p>
            )}
        </section>
    );
}
