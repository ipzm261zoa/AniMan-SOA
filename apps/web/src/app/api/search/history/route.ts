import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {clearAiSearchHistory, getAiSearchHistory} from "@/features/search/data/searchHistory";

export async function GET() {
    const user = await getCurrentUser();
    if (!user) {
        return NextResponse.json({error: "unauthorized"}, {status: 401});
    }

    const history = await getAiSearchHistory(user.id);
    return NextResponse.json({history});
}

export async function DELETE() {
    const user = await getCurrentUser();
    if (!user) {
        return NextResponse.json({error: "unauthorized"}, {status: 401});
    }

    const cleared = await clearAiSearchHistory(user.id);
    return NextResponse.json({cleared});
}
