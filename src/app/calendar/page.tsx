import type {Metadata} from "next";
import PageHeader from "@/components/ui/PageHeader";
import CalendarDaySection from "@/features/calendar/components/CalendarDaySection";
import {getUpcomingCalendar} from "@/features/calendar/data/calendar";
import {kyivDateKey} from "@/features/calendar/helpers/kyivTime";

export const metadata: Metadata = {
    title: "Календар виходу серій",
    description: "Розклад виходу серій аніме на наступні 4 тижні",
};

// Статус «вже вийшло / скоро» залежить від поточного часу — рендеримо динамічно.
export const dynamic = "force-dynamic";

const CALENDAR_DAYS = 28;

export default async function CalendarPage() {
    const now = new Date();
    const days = await getUpcomingCalendar(now, CALENDAR_DAYS);
    const todayKey = kyivDateKey(now);

    return (
        <main className="grid gap-5">
            <PageHeader
                description="Що виходить найближчі 4 тижні (час за Києвом)."
                title="Календар виходу серій"
            />

            {days.length > 0 ? (
                <div className="grid gap-6">
                    {days.map((day) => (
                        <CalendarDaySection day={day} isToday={day.dateKey === todayKey} key={day.dateKey} now={now} />
                    ))}
                </div>
            ) : (
                <div className="rounded-am-md border border-am-border bg-am-surface-2 p-6 text-center text-am-ink-3">
                    Найближчим часом нічого не виходить.
                </div>
            )}
        </main>
    );
}