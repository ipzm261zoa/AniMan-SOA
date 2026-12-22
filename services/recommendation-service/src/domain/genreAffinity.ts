// IDF-зважена жанрова спорідненість.
// Проблема, яку це розв'язує: широкі жанри (Екшн — у половині каталогу) майже нічого не розрізняють,
// а сирий сума ваг піднімала вгору популярний генерик. Тут кожен жанр зважується за рідкісністю (IDF):
// рідкісні збіги важать більше, широкі — менше. Лишаємо саме СУМУ (без усереднення), бо нормалізація
// на кількість жанрів хибно роздувала тайтли з 1 жанром і ламала баланс із рештою content-компонентів.

/**
 * Зворотна частота жанру: idf(g) = log(N / df(g)), де df — у скількох тайтлах є жанр, N — усього тайтлів.
 * Жанр, що є в кожному тайтлі (df = N), отримує 0 (нічого не розрізняє); рідкісний жанр — більший вес.
 */
export function getGenreIdf(genreDocFrequency: Map<number, number>, totalDocuments: number): Map<number, number> {
    const idf = new Map<number, number>();

    if (totalDocuments <= 0) {
        return idf;
    }

    for (const [genreId, df] of genreDocFrequency) {
        if (df > 0) {
            idf.set(genreId, Math.log(totalDocuments / df));
        }
    }

    return idf;
}

/**
 * IDF-зважена прихильність користувача до жанрів тайтла (0 і вище): Σ log(1 + позитивна_вага(g)) × idf(g).
 *  • IDF знижує вплив широких жанрів (Екшн є в половині каталогу) і піднімає рідкісні збіги.
 *  • log-демпфування ваги прибирає частотне домінування: 30 переглядів Екшну не топлять усе підряд,
 *    і водночас рідкісний жанр із 1 переглядом не «вибухає» лише через високий IDF (запобіжник тонких доказів).
 *  • Лишається СУМА (без усереднення) — щоб зберегти масштаб і не зламати баланс з рештою content-компонентів.
 */
export function getGenreAffinity(
    candidateGenreIds: number[],
    userGenreWeights: Map<number, number>,
    genreIdf: Map<number, number>,
): number {
    let sum = 0;

    for (const genreId of candidateGenreIds) {
        const idf = genreIdf.get(genreId) ?? 0;

        if (idf <= 0) {
            continue;
        }

        const weight = Math.max(0, userGenreWeights.get(genreId) ?? 0);
        sum += Math.log1p(weight) * idf;
    }

    return sum;
}
