import {redirect} from "next/navigation";
import NotificationList from "@/features/notifications/components/NotificationList";
import {getNotificationCounts, getNotifications} from "@/features/notifications/data/notifications";
import {getCurrentUser} from "@/lib/auth";
import {buildMetadata} from "@/lib/helpers/metadata";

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

    const [page, counts] = await Promise.all([getNotifications(user.id), getNotificationCounts(user.id)]);

    return <NotificationList counts={counts} initialHasMore={page.hasMore} initialNotifications={page.notifications} />;
}
