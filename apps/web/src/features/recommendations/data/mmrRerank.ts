// Трохи перемішуємо список, щоб підряд не йшли твори одного жанру, і прибираємо зайві копії з одної серії.
export const MMR_CONFIG = {
    /// Баланс між релевантністю і різноманіттям: 0.7 — точність, 0.3 — різноманіття.
    lambda: 0.7,
} as const;

export type MmrItem<T> = {
    item: T;
    relevance: number;
    genreIds: number[];
    /// Ідентифікатор серії чи франшизи для усунення дублів (якщо немає — береться нормалізована назва). null/undefined = не входить до групи.
    franchiseKey?: string | null;
};

function jaccard(left: Set<number>, right: Set<number>): number {
    if (left.size === 0 || right.size === 0) {
        return 0;
    }

    let intersection = 0;

    for (const value of left) {
        if (right.has(value)) {
            intersection += 1;
        }
    }

    const union = left.size + right.size - intersection;

    return union === 0 ? 0 : intersection / union;
}

/**
 * Перемішує список рекомендацій, щоб поруч не стояли схожі за жанром тайтли.
 * На кожному кроці обирає найрелевантніший, але несхожий на вже відібрані. Порядок стабільний.
 */
export function mmrRerank<T>(items: MmrItem<T>[], options: {lambda?: number; limit?: number} = {}): MmrItem<T>[] {
    const lambda = options.lambda ?? MMR_CONFIG.lambda;
    const limit = options.limit ?? items.length;

    if (items.length === 0) {
        return [];
    }

    const maxRelevance = Math.max(...items.map((entry) => entry.relevance), 0);
    const normalize = (value: number) => (maxRelevance > 0 ? value / maxRelevance : 0);

    const remaining = items.map((entry, index) => ({
        entry,
        index,
        genres: new Set(entry.genreIds),
    }));
    const selected: typeof remaining = [];

    while (selected.length < limit && remaining.length > 0) {
        let bestPosition = -1;
        let bestScore = -Infinity;

        for (let position = 0; position < remaining.length; position += 1) {
            const candidate = remaining[position];
            let maxSimilarity = 0;

            for (const chosen of selected) {
                maxSimilarity = Math.max(maxSimilarity, jaccard(candidate.genres, chosen.genres));
            }

            const mmrScore = lambda * normalize(candidate.entry.relevance) - (1 - lambda) * maxSimilarity;
            const isBetter = mmrScore > bestScore + 1e-12;
            const isTieEarlier = Math.abs(mmrScore - bestScore) <= 1e-12
                && (bestPosition === -1 || candidate.index < remaining[bestPosition].index);

            if (isBetter || isTieEarlier) {
                bestScore = mmrScore;
                bestPosition = position;
            }
        }

        const [picked] = remaining.splice(bestPosition, 1);
        selected.push(picked);
    }

    return selected.map(({entry}) => entry);
}

/**
 * Усуває дублі в межах однієї серії чи франшизи — залишає лише найрелевантніший тайтл.
 * Тайтли без серії не вважаються дублями і залишаються всі.
 */
export function dedupeByFranchise<T>(items: MmrItem<T>[]): MmrItem<T>[] {
    const bestIndexByKey = new Map<string, number>();
    const result: MmrItem<T>[] = [];

    for (const entry of items) {
        const key = entry.franchiseKey;

        if (key === null || key === undefined || key === "") {
            result.push(entry);
            continue;
        }

        const existingIndex = bestIndexByKey.get(key);

        if (existingIndex === undefined) {
            bestIndexByKey.set(key, result.length);
            result.push(entry);
        } else if (entry.relevance > result[existingIndex].relevance) {
            result[existingIndex] = entry;
        }
    }

    return result;
}
