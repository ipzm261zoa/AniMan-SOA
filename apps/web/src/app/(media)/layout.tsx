import type {ReactNode} from "react";
import {ViewSettingsProvider} from "@/features/view-settings/components/ViewSettingsProvider";
import {getServerViewSettings} from "@/features/view-settings/helpers/serverViewSettings";

export default async function MediaLayout({children}: {children: ReactNode}) {
    const initial = await getServerViewSettings();

    return <ViewSettingsProvider initial={initial}>{children}</ViewSettingsProvider>;
}
