"use client";

import {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode} from "react";
import {
    DEFAULT_VIEW_SETTINGS,
    serializeViewSettings,
    VIEW_SETTINGS_COOKIE,
    type ViewSettings,
} from "@/features/view-settings/helpers/viewSettings";

type ViewSettingsContextValue = {
    settings: ViewSettings;
    update: (partial: Partial<ViewSettings>) => void;
};

const ViewSettingsContext = createContext<ViewSettingsContextValue>({
    settings: DEFAULT_VIEW_SETTINGS,
    update: () => {},
});

export function useViewSettings() {
    return useContext(ViewSettingsContext);
}

function writeCookie(settings: ViewSettings) {
    if (typeof document === "undefined") {
        return;
    }

    document.cookie = `${VIEW_SETTINGS_COOKIE}=${encodeURIComponent(serializeViewSettings(settings))}; path=/; max-age=31536000; samesite=lax`;
}

export function ViewSettingsProvider({initial, children}: {initial: ViewSettings; children: ReactNode}) {
    const [settings, setSettings] = useState<ViewSettings>(initial);

    // Дзеркало поточних налаштувань, щоб писати cookie СИНХРОННО в update (до router.refresh()
    // у викликачів). Якби запис був усередині setState-апдейтера, він міг би відкластися — і сервер
    // прочитав би застарілий cookie на оновленні.
    const settingsRef = useRef(settings);

    useEffect(() => {
        settingsRef.current = settings;
    }, [settings]);

    const update = useCallback((partial: Partial<ViewSettings>) => {
        const next = {...settingsRef.current, ...partial};
        settingsRef.current = next;
        writeCookie(next);
        setSettings(next);
    }, []);

    const value = useMemo(() => ({settings, update}), [settings, update]);

    return <ViewSettingsContext.Provider value={value}>{children}</ViewSettingsContext.Provider>;
}
