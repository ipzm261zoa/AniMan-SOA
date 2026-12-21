import type {ReactNode} from "react";
import {ViewSettingsProvider} from "@/features/view-settings/components/ViewSettingsProvider";
import {getServerViewSettings} from "@/features/view-settings/helpers/serverViewSettings";

// Обгортає сторінки списків (аніме/манга) у провайдер налаштувань вигляду — для тулбара
// та перемикання таблиця/картки (читання cookie на сервері, без мерехтіння).
export default async function UserListLayout({children}: {children: ReactNode}) {
    const initial = await getServerViewSettings();

    return <ViewSettingsProvider initial={initial}>{children}</ViewSettingsProvider>;
}
