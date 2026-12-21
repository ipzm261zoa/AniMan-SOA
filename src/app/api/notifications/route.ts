import {NextResponse} from "next/server";
import {
    deleteAllNotifications,
    deleteNotification,
    getNotifications,
    markAllRead,
    markRead,
} from "@/features/notifications/data/notifications";
import {isNotificationTab} from "@/features/notifications/helpers/notificationTabs";
import {getCurrentUser} from "@/lib/auth";

export async function GET(request: Request) {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    const {searchParams} = new URL(request.url);
    const tabParam = searchParams.get("tab");
    const tab = isNotificationTab(tabParam) ? tabParam : "all";
    const cursorId = Number(searchParams.get("cursorId"));
    const cursor = Number.isInteger(cursorId) && cursorId > 0 ? cursorId : undefined;

    const {notifications, hasMore} = await getNotifications(user.id, {tab, cursorId: cursor});

    return NextResponse.json({notifications, hasMore, success: true});
}

export async function PATCH(request: Request) {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    const body = (await request.json()) as {id?: unknown; all?: unknown; read?: unknown};

    if (body.all === true) {
        await markAllRead(user.id);

        return NextResponse.json({success: true});
    }

    const id = Number(body.id);

    if (!Number.isInteger(id) || id <= 0) {
        return NextResponse.json({error: "Некоректне сповіщення"}, {status: 400});
    }

    await markRead(user.id, id, body.read !== false);

    return NextResponse.json({success: true});
}

export async function DELETE(request: Request) {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    const body = (await request.json()) as {id?: unknown; all?: unknown};

    if (body.all === true) {
        await deleteAllNotifications(user.id);

        return NextResponse.json({success: true});
    }

    const id = Number(body.id);

    if (!Number.isInteger(id) || id <= 0) {
        return NextResponse.json({error: "Некоректне сповіщення"}, {status: 400});
    }

    await deleteNotification(user.id, id);

    return NextResponse.json({success: true});
}
