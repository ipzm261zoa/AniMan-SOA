const MINUTE = 60;
const HOUR = 3600;
const DAY = 86400;

const KYIV_DATE = new Intl.DateTimeFormat("uk-UA", {
    timeZone: "Europe/Kyiv",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
});

export function pluralUk(n: number, forms: [string, string, string]): string {
    const mod10 = n % 10;
    const mod100 = n % 100;

    if (mod10 === 1 && mod100 !== 11) {
        return forms[0];
    }

    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
        return forms[1];
    }

    return forms[2];
}

export function formatRelativeUk(date: Date, now: Date): string {
    const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diffSec < MINUTE) {
        return "щойно";
    }

    if (diffSec < HOUR) {
        const m = Math.floor(diffSec / MINUTE);
        return `${m} ${pluralUk(m, ["хвилину", "хвилини", "хвилин"])} тому`;
    }

    if (diffSec < DAY) {
        const h = Math.floor(diffSec / HOUR);
        return `${h} ${pluralUk(h, ["годину", "години", "годин"])} тому`;
    }

    const days = Math.floor(diffSec / DAY);

    if (days === 1) {
        return "вчора";
    }

    if (days < 7) {
        return `${days} ${pluralUk(days, ["день", "дні", "днів"])} тому`;
    }

    return KYIV_DATE.format(date);
}
