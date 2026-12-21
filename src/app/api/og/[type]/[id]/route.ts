import {getAnimeId} from "@/lib/data/anime";
import {getCharacterId} from "@/lib/data/characters";
import {getMangaId} from "@/lib/data/manga";
import {getPeopleId} from "@/lib/data/people";
import {getPublisherById} from "@/lib/data/publishers";
import {getStudioById} from "@/lib/data/studios";
import {getLocalizedName, getMediaTitle} from "@/lib/helpers/display";
import {renderOgImage} from "@/lib/og/ogImage";

export const runtime = "nodejs";

type RouteContext = {params: Promise<{type: string; id: string}>};

// Генерована OG-картка для соцмереж: /api/og/{type}/{id}.
export async function GET(_request: Request, {params}: RouteContext) {
    const {type, id} = await params;
    const numericId = Number(id);

    let title = "AniMan — аніме та манга українською";
    let subtitle = "AniMan";
    let image: string | null = null;

    if (Number.isInteger(numericId)) {
        if (type === "anime") {
            const data = await getAnimeId(numericId);
            if (data) {
                title = getMediaTitle(data, "Аніме");
                subtitle = "Аніме";
                image = data.imageUrl ?? null;
            }
        } else if (type === "manga") {
            const data = await getMangaId(numericId);
            if (data) {
                title = getMediaTitle(data, "Манга");
                subtitle = "Манга";
                image = data.imageUrl ?? null;
            }
        } else if (type === "character") {
            const data = await getCharacterId(numericId);
            if (data) {
                title = getLocalizedName(data, "Персонаж");
                subtitle = "Персонаж";
                image = data.imageUrl ?? null;
            }
        } else if (type === "people") {
            const data = await getPeopleId(numericId);
            if (data) {
                title = getLocalizedName(data, "Людина");
                subtitle = "Людина";
                image = data.imageUrl ?? null;
            }
        } else if (type === "studio") {
            const data = await getStudioById(numericId);
            if (data) {
                title = data.name;
                subtitle = "Студія";
                image = data.logoUrl ?? null;
            }
        } else if (type === "publisher") {
            const data = await getPublisherById(numericId);
            if (data) {
                title = data.name;
                subtitle = "Видавництво";
            }
        }
    }

    return renderOgImage({title, subtitle, image});
}
