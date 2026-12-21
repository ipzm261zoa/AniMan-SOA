import {cookies} from "next/headers";
import {parseViewSettings, VIEW_SETTINGS_COOKIE, type ViewSettings} from "@/features/view-settings/helpers/viewSettings";

// Читання налаштувань вигляду з cookie на сервері (для перПейдж і початкового стану провайдера).
export async function getServerViewSettings(): Promise<ViewSettings> {
    const cookieStore = await cookies();
    return parseViewSettings(cookieStore.get(VIEW_SETTINGS_COOKIE)?.value);
}
