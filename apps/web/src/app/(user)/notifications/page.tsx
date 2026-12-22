import {redirect} from "next/navigation";
import {EmptyState} from "@/components/ui/StateBlocks";
import NotificationList from "@/features/notifications/components/NotificationList";
import {getNotificationCounts, getNotifications} from "@/features/notifications/data/notifications";
import {getCurrentUser} from "@/lib/auth";
import {buildMetadata} from "@/lib/helpers/metadata";
import {withServiceFallback} from "@/lib/services/serviceFallback";

export const metadata = buildMetadata({
    title: "Сповіщення",
    description: "Ваші сповіщення на AniMan.",
    noindex: true,
});

export default async function NotificationsPage() {
    const user = await getCurrentUser();

    if (!user) {
        redirect("/auth/login?next=/notifications");
    }

    const data = await withServiceFallback(
        () => Promise.all([getNotifications(user.id), getNotificationCounts(user.id)]),
        null,
    );

    if (!data) {
        return <EmptyState message="Спробуйте оновити сторінку за кілька хвилин." title="Сповіщення тимчасово недоступні" />;
    }

    const [page, counts] = data;

    return (
        <NotificationList
            counts={counts}
            initialHasMore={page.hasMore}
            initialNotifications={page.notifications}
        />
    );
}
