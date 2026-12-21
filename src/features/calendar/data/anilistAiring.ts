// Мінімальний самодостатній клієнт AniList: пошук аніме за назвою + розклад виходу серій.

const ANILIST_ENDPOINT = "https://graphql.anilist.co";
const PER_PAGE = 50;
const ID_CHUNK = 50;
const REQUEST_DELAY_MS = 800; // ~75 запитів/хв — у межах ліміту AniList (90/хв)
const MAX_PAGES = 20; // запобіжник від нескінченної пагінації

export type AiringEntry = {mediaId: number; episode: number; airingAtSec: number};
export type AniListMatch = {id: number; romaji: string | null; english: string | null; native: string | null};
export type MediaInfo = {status: string | null; episodes: number | null};

function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function chunk<T>(items: T[], size: number): T[][] {
    const out: T[][] = [];
    for (let index = 0; index < items.length; index += size) {
        out.push(items.slice(index, index + size));
    }
    return out;
}

type GraphQLResponse<T> = {data?: T; errors?: {message: string}[]};

// Один POST до AniList GraphQL з обробкою rate-limit (429). Повертає null на 404 (нічого не знайдено).
async function postGraphQL<T>(query: string, variables: Record<string, unknown>): Promise<T | null> {
    for (let attempt = 0; attempt < 4; attempt += 1) {
        const res = await fetch(ANILIST_ENDPOINT, {
            method: "POST",
            headers: {"Content-Type": "application/json", Accept: "application/json"},
            body: JSON.stringify({query, variables}),
        });

        if (res.status === 429) {
            const retryAfter = Number(res.headers.get("retry-after") ?? "60");
            await sleep((retryAfter + 1) * 1000);
            continue;
        }
        if (res.status === 404) {
            return null;
        }
        if (!res.ok) {
            throw new Error(`AniList HTTP ${res.status}`);
        }

        const json = (await res.json()) as GraphQLResponse<T>;
        if (json.errors?.length) {
            throw new Error(`AniList GraphQL: ${json.errors.map((error) => error.message).join("; ")}`);
        }
        return json.data ?? null;
    }

    throw new Error("AniList: перевищено кількість спроб через rate limit");
}

const SEARCH_QUERY = `
query ($search: String) {
  Media(search: $search, type: ANIME) {
    id
    title { romaji english native }
  }
}`;

type SearchData = {Media?: {id: number; title?: {romaji?: string | null; english?: string | null; native?: string | null}} | null};

// Найкращий збіг аніме на AniList за назвою (null, якщо не знайдено).
export async function searchAnimeByTitle(title: string): Promise<AniListMatch | null> {
    const data = await postGraphQL<SearchData>(SEARCH_QUERY, {search: title});
    const media = data?.Media;
    if (!media) {
        return null;
    }
    return {
        id: media.id,
        romaji: media.title?.romaji ?? null,
        english: media.title?.english ?? null,
        native: media.title?.native ?? null,
    };
}

const AIRING_QUERY = `
query ($ids: [Int], $from: Int, $to: Int, $page: Int) {
  Page(page: $page, perPage: ${PER_PAGE}) {
    pageInfo { hasNextPage }
    airingSchedules(mediaId_in: $ids, airingAt_greater: $from, airingAt_lesser: $to, sort: TIME) {
      mediaId
      episode
      airingAt
    }
  }
}`;

type AiringData = {Page?: {pageInfo?: {hasNextPage?: boolean}; airingSchedules?: {mediaId: number; episode: number; airingAt: number}[]}};

async function requestPage(ids: number[], fromSec: number, toSec: number, page: number): Promise<{entries: AiringEntry[]; hasNext: boolean}> {
    const data = await postGraphQL<AiringData>(AIRING_QUERY, {ids, from: fromSec - 1, to: toSec + 1, page});
    const pageData = data?.Page;
    const entries = (pageData?.airingSchedules ?? []).map((node) => ({
        mediaId: node.mediaId,
        episode: node.episode,
        airingAtSec: node.airingAt,
    }));
    return {entries, hasNext: Boolean(pageData?.pageInfo?.hasNextPage)};
}

// Розклад виходу серій для заданих anilistId у вікні [fromSec, toSec] (Unix-секунди).
export async function fetchAiringSchedules(anilistIds: number[], fromSec: number, toSec: number): Promise<AiringEntry[]> {
    const result: AiringEntry[] = [];

    for (const ids of chunk(anilistIds, ID_CHUNK)) {
        let page = 1;
        while (page <= MAX_PAGES) {
            const {entries, hasNext} = await requestPage(ids, fromSec, toSec, page);
            result.push(...entries);
            if (!hasNext) {
                break;
            }
            page += 1;
            await sleep(REQUEST_DELAY_MS);
        }
        await sleep(REQUEST_DELAY_MS);
    }

    return result;
}

const MEDIA_INFO_QUERY = `
query ($ids: [Int], $page: Int) {
  Page(page: $page, perPage: ${PER_PAGE}) {
    pageInfo { hasNextPage }
    media(id_in: $ids, type: ANIME) { id status episodes }
  }
}`;

type MediaInfoData = {Page?: {pageInfo?: {hasNextPage?: boolean}; media?: {id: number; status?: string | null; episodes?: number | null}[]}};

// Статус (RELEASING/FINISHED/NOT_YET_RELEASED…) та к-сть епізодів для заданих anilistId.
export async function fetchMediaInfo(anilistIds: number[]): Promise<Map<number, MediaInfo>> {
    const result = new Map<number, MediaInfo>();

    for (const ids of chunk(anilistIds, ID_CHUNK)) {
        let page = 1;
        while (page <= MAX_PAGES) {
            const data = await postGraphQL<MediaInfoData>(MEDIA_INFO_QUERY, {ids, page});
            const pageData = data?.Page;
            for (const node of pageData?.media ?? []) {
                result.set(node.id, {status: node.status ?? null, episodes: node.episodes ?? null});
            }
            if (!pageData?.pageInfo?.hasNextPage) {
                break;
            }
            page += 1;
            await sleep(REQUEST_DELAY_MS);
        }
        await sleep(REQUEST_DELAY_MS);
    }

    return result;
}
