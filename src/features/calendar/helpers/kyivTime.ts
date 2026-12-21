// Часові хелпери для київського поясу (Europe/Kyiv) без зовнішніх залежностей — на нативному Intl.
// Усі публічні функції приймають/повертають UTC-моменти (Date); «київські» — лише в поданні.

export const KYIV_TZ = "Europe/Kyiv";

type KyivParts = {year: number; month: number; day: number; hour: number; minute: number; second: number};

// Календарні компоненти моменту у київському поясі.
function kyivParts(instant: Date): KyivParts {
    const dtf = new Intl.DateTimeFormat("en-US", {
        timeZone: KYIV_TZ,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
    });
    const parts = dtf.formatToParts(instant);
    const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? "0");
    let hour = get("hour");
    if (hour === 24) {
        hour = 0; // деякі рантайми дають "24" для опівночі
    }
    return {year: get("year"), month: get("month"), day: get("day"), hour, minute: get("minute"), second: get("second")};
}

// Зміщення Києва (у хвилинах) у конкретний момент (враховує DST +2/+3).
function kyivOffsetMinutes(instant: Date): number {
    const parts = kyivParts(instant);
    const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    return Math.round((asUtc - instant.getTime()) / 60000);
}

// UTC-момент для заданого київського стінного часу.
function kyivWallToUtc(year: number, month: number, day: number, hour = 0, minute = 0): Date {
    const guess = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
    const offset = kyivOffsetMinutes(guess);
    return new Date(guess.getTime() - offset * 60000);
}

// Понеділок 00:00 за Києвом (як UTC-момент) для тижня, що містить instant.
export function kyivStartOfWeek(instant: Date): Date {
    const parts = kyivParts(instant);
    const dateOnly = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
    const daysFromMonday = (dateOnly.getUTCDay() + 6) % 7; // 0 = понеділок
    dateOnly.setUTCDate(dateOnly.getUTCDate() - daysFromMonday);
    return kyivWallToUtc(dateOnly.getUTCFullYear(), dateOnly.getUTCMonth() + 1, dateOnly.getUTCDate(), 0, 0);
}

// Початок київського дня (00:00) для дня, що містить instant — як UTC-момент.
export function kyivStartOfDay(instant: Date): Date {
    const parts = kyivParts(instant);
    return kyivWallToUtc(parts.year, parts.month, parts.day, 0, 0);
}

// Зсув на n київських днів від початку дня (за стінним часом).
export function addKyivDays(dayStart: Date, days: number): Date {
    const parts = kyivParts(dayStart);
    const dateOnly = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
    dateOnly.setUTCDate(dateOnly.getUTCDate() + days);
    return kyivWallToUtc(dateOnly.getUTCFullYear(), dateOnly.getUTCMonth() + 1, dateOnly.getUTCDate(), 0, 0);
}

// Зсув на n тижнів від початку тижня (за київським стінним часом).
export function shiftKyivWeeks(weekStart: Date, weeks: number): Date {
    const parts = kyivParts(weekStart);
    const dateOnly = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
    dateOnly.setUTCDate(dateOnly.getUTCDate() + weeks * 7);
    return kyivWallToUtc(dateOnly.getUTCFullYear(), dateOnly.getUTCMonth() + 1, dateOnly.getUTCDate(), 0, 0);
}

// Діапазон [початок тижня, +7 днів) як UTC-моменти.
export function kyivWeekRange(weekStart: Date): {startUtc: Date; endUtc: Date} {
    return {startUtc: weekStart, endUtc: shiftKyivWeeks(weekStart, 1)};
}

// 7 київських днів (UTC-моменти 00:00) від weekStart.
export function kyivWeekDays(weekStart: Date): Date[] {
    const parts = kyivParts(weekStart);
    const days: Date[] = [];
    for (let index = 0; index < 7; index += 1) {
        const dateOnly = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
        dateOnly.setUTCDate(dateOnly.getUTCDate() + index);
        days.push(kyivWallToUtc(dateOnly.getUTCFullYear(), dateOnly.getUTCMonth() + 1, dateOnly.getUTCDate(), 0, 0));
    }
    return days;
}

// Ключ дати YYYY-MM-DD за Києвом (для групування).
export function kyivDateKey(instant: Date): string {
    const parts = kyivParts(instant);
    return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

// «18:30» за Києвом.
export function kyivTimeLabel(instant: Date): string {
    return new Intl.DateTimeFormat("uk-UA", {timeZone: KYIV_TZ, hour: "2-digit", minute: "2-digit", hour12: false}).format(instant);
}

// «Понеділок» (з великої літери) за Києвом.
export function kyivWeekdayLabel(instant: Date): string {
    const weekday = new Intl.DateTimeFormat("uk-UA", {timeZone: KYIV_TZ, weekday: "long"}).format(instant);
    return weekday.charAt(0).toUpperCase() + weekday.slice(1);
}

// «9 червня» за Києвом.
export function kyivDayLabel(instant: Date): string {
    return new Intl.DateTimeFormat("uk-UA", {timeZone: KYIV_TZ, day: "numeric", month: "long"}).format(instant);
}

// Параметр ?week=YYYY-MM-DD → початок київського тижня; інакше — поточний тиждень.
export function parseKyivWeekStart(weekParam: string | undefined | null, now: Date): Date {
    if (weekParam && /^\d{4}-\d{2}-\d{2}$/.test(weekParam)) {
        const [year, month, day] = weekParam.split("-").map(Number);
        // полудень, щоб уникнути граничних випадків DST, далі нормалізуємо до понеділка
        return kyivStartOfWeek(kyivWallToUtc(year, month, day, 12, 0));
    }
    return kyivStartOfWeek(now);
}
