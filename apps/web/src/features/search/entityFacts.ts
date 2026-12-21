import type {SearchEntityType} from "@/features/search/types";

// Українська плюралізація: 1 / 2-4 / 5+ (з урахуванням 11-14).
export function pluralUa(n: number, one: string, few: string, many: string): string {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
    return many;
}

export type EntityCounts = {anime?: number; manga?: number; voice?: number; works?: number};

// Короткі факти для картки сутності (студія / видавництво / персонаж / людина).
// Аніме/манга свої факти не отримують — у них уже є рік/тип/оцінка.
export function entityFacts(type: SearchEntityType, counts: EntityCounts): string[] {
    const facts: string[] = [];
    const add = (n: number | undefined, build: (value: number) => string) => {
        if (n && n > 0) facts.push(build(n));
    };

    switch (type) {
        case "studio":
            add(counts.anime, (n) => `${n} аніме`);
            break;
        case "publisher":
            add(counts.manga, (n) => `${n} ${pluralUa(n, "манґа", "манґи", "манґ")}`);
            break;
        case "character":
            add(counts.anime, (n) => `${n} аніме`);
            add(counts.manga, (n) => `${n} ${pluralUa(n, "манґа", "манґи", "манґ")}`);
            break;
        case "people":
            add(counts.voice, (n) => `${n} ${pluralUa(n, "роль", "ролі", "ролей")} озвучення`);
            add(counts.works, (n) => `${n} ${pluralUa(n, "робота", "роботи", "робіт")}`);
            break;
        default:
            break;
    }

    return facts;
}
