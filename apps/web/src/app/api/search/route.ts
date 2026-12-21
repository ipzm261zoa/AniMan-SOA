import {NextResponse} from "next/server";
import {searchByType} from "@/features/search/data/searchSources";
import {isSearchEntityType} from "@/features/search/types";

export async function GET(request: Request) {
    const searchParams = new URL(request.url).searchParams;
    const type = searchParams.get("type") ?? "";
    const query = searchParams.get("q")?.trim() ?? "";

    if (!isSearchEntityType(type)) {
        return NextResponse.json({error: "invalid type"}, {status: 400});
    }

    const results = await searchByType(type, query);
    return NextResponse.json({type, results});
}
