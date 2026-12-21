import {NextResponse} from "next/server";
import {findMediaUnificationCandidates} from "@/lib/media-unification/findCandidates";
import type {MediaUnificationType} from "@/lib/media-unification/types";

function getPositiveNumber(searchParams: URLSearchParams, key: string) {
    const value = Number(searchParams.get(key));

    return Number.isInteger(value) && value > 0 ? value : null;
}

function getOptionalString(searchParams: URLSearchParams, key: string) {
    return searchParams.get(key)?.trim() || null;
}

function getMediaType(value: string | null): MediaUnificationType | null {
    return value === "anime" || value === "manga" ? value : null;
}

function getSearchParams(request: Request) {
    const searchParams = new URL(request.url).searchParams;
    const type = getMediaType(searchParams.get("type"));

    return {
        type,
        title: searchParams.get("title")?.trim() ?? "",
        excludeId: getPositiveNumber(searchParams, "excludeId"),
        kind: getOptionalString(searchParams, "kind"),
        dateRelease: getOptionalString(searchParams, "dateRelease"),
        episodes: getPositiveNumber(searchParams, "episodes"),
        duration: getPositiveNumber(searchParams, "duration"),
        studioId: getPositiveNumber(searchParams, "studioId"),
        chapters: getPositiveNumber(searchParams, "chapters"),
        volumes: getPositiveNumber(searchParams, "volumes"),
        publisherId: getPositiveNumber(searchParams, "publisherId"),
    };
}

export async function GET(request: Request) {
    const params = getSearchParams(request);

    if (!params.type) {
        return NextResponse.json({error: "Некоректний тип медіа"}, {status: 400});
    }

    if (params.title.length < 2) {
        return NextResponse.json({matches: []});
    }

    const matches = await findMediaUnificationCandidates({
        ...params,
        type: params.type,
    });

    return NextResponse.json({matches});
}
