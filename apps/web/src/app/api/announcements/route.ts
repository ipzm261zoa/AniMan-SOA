import {NextResponse} from "next/server";
import {broadcastSystem} from "@/features/notifications/data/generate";
import {getCurrentUser} from "@/lib/auth";
import {withServiceErrors} from "@/lib/services/serviceErrorResponse";
import {can} from "@/features/auth/helpers/permissions";

export async function POST(request: Request) {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    if (!can(user.capabilities, "announcements.manage")) {
        return NextResponse.json({error: "Недостатньо прав"}, {status: 403});
    }

    const body = (await request.json()) as {title?: unknown; body?: unknown};
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const text = typeof body.body === "string" ? body.body.trim() : "";

    if (title.length < 2 || title.length > 200) {
        return NextResponse.json({error: "Заголовок: 2–200 символів"}, {status: 400});
    }

    if (text.length < 2 || text.length > 2000) {
        return NextResponse.json({error: "Текст: 2–2000 символів"}, {status: 400});
    }

    return withServiceErrors(async () => {
        const result = await broadcastSystem(title, text);

        return NextResponse.json({success: true, count: result.count});
    });
}
