/// Лишає тільки додатні цілі id жанрів, без повторів.
export function normalizeGenreIds(values: readonly unknown[]): number[] {
    return [...new Set(values.map(Number).filter((id) => Number.isInteger(id) && id > 0))];
}
