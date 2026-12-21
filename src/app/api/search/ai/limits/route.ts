import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {canUseAiSearch} from "@/lib/ai/gating";
import {getAiRateStatus} from "@/lib/ai/rateLimit";

// Поточний стан квоти AI-пошуку для індикатора (потрібен інлайн-AI у хедері при відкритті).
export async function GET() {
    const user = await getCurrentUser();
    if (!user || !canUseAiSearch(user)) {
        return NextResponse.json({error: "unauthorized"}, {status: 401});
    }

    const status = await getAiRateStatus(user.id);
    return NextResponse.json(status);
}
