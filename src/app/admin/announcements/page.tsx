import {redirect} from "next/navigation";
import AnnouncementForm from "@/features/notifications/components/AnnouncementForm";
import {getCurrentUser} from "@/lib/auth";
import {can} from "@/features/auth/helpers/permissions";
import {buildMetadata} from "@/lib/helpers/metadata";

export const metadata = buildMetadata({
    title: "Оголошення",
    description: "Керування оголошеннями AniMan.",
    noindex: true,
});

export default async function AnnouncementsPage() {
    const user = await getCurrentUser();

    if (!user) {
        redirect("/auth/login?next=/admin/announcements");
    }

    if (!can(user.capabilities, "announcements.manage")) {
        redirect("/");
    }

    return (
        <main className="mx-auto max-w-2xl px-4 py-8">
            <h1 className="mb-4 text-xl font-bold text-am-ink">Системне оголошення</h1>
            <AnnouncementForm />
        </main>
    );
}
