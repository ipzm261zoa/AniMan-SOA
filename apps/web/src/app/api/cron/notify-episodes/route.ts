import {NextResponse} from "next/server";
import {generateEpisodeNotifications} from "@/features/notifications/data/generate";

export async function GET(request: Request) {
    const secret = process.env.CRON_SECRET;
    const authorization = request.headers.get("authorization");

    if (!secret || authorization !== `Bearer ${secret}`) {
        return NextResponse.json({error: "Недостатньо прав"}, {status: 401});
    }

    const result = await generateEpisodeNotifications(new Date());

    return NextResponse.json({success: true, ...result});
}
