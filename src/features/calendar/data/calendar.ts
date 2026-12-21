import {prisma} from "@/lib/prisma";
import {addKyivDays, kyivDateKey, kyivDayLabel, kyivStartOfDay, kyivWeekdayLabel} from "@/features/calendar/helpers/kyivTime";

export type CalendarAnime = {
    id: number;
    titleUa: string | null;
    titleRomaji: string;
    imageUrl: string | null;
    kind: string;
    episodes: number | null;
};

export type CalendarItem = {anime: CalendarAnime; episode: number; airingAt: Date};

export type CalendarDay = {
    dateKey: string;
    weekdayLabel: string;
    dayLabel: string;
    dayStart: Date;
    items: CalendarItem[];
};

// Forward-вигляд від сьогодні на `days` днів: сьогодні (завжди) + майбутні дні, де щось виходить.
// Минулі дні не показуємо; «вже вийшло» лишається лише для сьогоднішніх серій.
export async function getUpcomingCalendar(now: Date, days: number): Promise<CalendarDay[]> {
    const startUtc = kyivStartOfDay(now);
    const endUtc = addKyivDays(startUtc, days);
    const todayKey = kyivDateKey(now);

    const episodes = await prisma.airingEpisode.findMany({
        where: {airingAt: {gte: startUtc, lt: endUtc}},
        orderBy: {airingAt: "asc"},
        include: {
            anime: {select: {id: true, titleUa: true, titleRomaji: true, imageUrl: true, kind: true, episodes: true}},
        },
    });

    const itemsByDay = new Map<string, CalendarItem[]>();
    for (const episode of episodes) {
        const key = kyivDateKey(episode.airingAt);
        const item: CalendarItem = {anime: episode.anime, episode: episode.episode, airingAt: episode.airingAt};
        const existing = itemsByDay.get(key);
        if (existing) {
            existing.push(item);
        } else {
            itemsByDay.set(key, [item]);
        }
    }

    const result: CalendarDay[] = [];
    for (let index = 0; index < days; index += 1) {
        const dayStart = addKyivDays(startUtc, index);
        const dateKey = kyivDateKey(dayStart);
        const items = itemsByDay.get(dateKey) ?? [];
        if (items.length > 0 || dateKey === todayKey) {
            result.push({
                dateKey,
                weekdayLabel: kyivWeekdayLabel(dayStart),
                dayLabel: kyivDayLabel(dayStart),
                dayStart,
                items,
            });
        }
    }

    return result;
}
