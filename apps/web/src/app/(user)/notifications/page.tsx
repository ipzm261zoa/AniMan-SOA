import {redirect} from "next/navigation";
import {EmptyState} from "@/components/ui/StateBlocks";
import NotificationList from "@/features/notifications/components/NotificationList";
import {getNotificationCounts, getNotifications} from "@/features/notifications/data/notifications";
import {getCurrentUser} from "@/lib/auth";
import {buildMetadata} from "@/lib/helpers/metadata";
import {ServiceError} from "@/lib/services/serviceClient";

export const metadata = buildMetadata({
    title: "Сповіщення",
    description: "Ваші сповіщення на AniMan.",
    noindex: true,
});

async function loadNotifications(userId: string) {
    try {
        const [page, counts] = await Promise.all([getNotifications(userId), getNotificationCounts(userId)]);

        return {page, counts};
    } catch (error) {
        if (!(error instanceof ServiceError)) {
            throw error;
        }

        console.error(error);

        return null;
    }
}

export default async function NotificationsPage() {
    const user = await getCurrentUser();

    if (!user) {
        redirect("/auth/login?next=/notifications");
    }

    const data = await loadNotifications(user.id);

    if (!data) {
        return <EmptyState message="Спробуйте оновити сторінку за кілька хвилин." title="Сповіщення тимчасово недоступні" />;
    }

    return (
        <NotificationList
            counts={data.counts}
            initialHasMore={data.page.hasMore}
            initialNotifications={data.page.notifications}
        />
    );
}
