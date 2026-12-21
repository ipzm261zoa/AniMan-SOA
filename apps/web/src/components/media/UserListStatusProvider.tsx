"use client";

import {createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode} from "react";

type MediaType = "anime" | "manga";
type StatusMap = {anime: Record<number, string>; manga: Record<number, string>};

type ContextValue = {
    statuses: StatusMap;
    setStatus: (type: MediaType, id: number, status: string | null) => void;
};

const EMPTY: StatusMap = {anime: {}, manga: {}};

const UserListStatusContext = createContext<ContextValue>({
    statuses: EMPTY,
    setStatus: () => {},
});

// Статус твору у списку поточного користувача (або null). Дані тягне провайдер один раз.
export function useMediaListStatus(type: MediaType, id: number): string | null {
    return useContext(UserListStatusContext).statuses[type][id] ?? null;
}

// Оптимістичне оновлення мапи (викликає кнопка додавання в список).
export function useMediaListStatusSetter() {
    return useContext(UserListStatusContext).setStatus;
}

export function UserListStatusProvider({children}: {children: ReactNode}) {
    const [statuses, setStatuses] = useState<StatusMap>(EMPTY);

    useEffect(() => {
        let cancelled = false;

        fetch("/api/user-list/mine")
            .then((response) => (response.ok ? response.json() : EMPTY))
            .then((data: StatusMap) => {
                if (!cancelled && data) {
                    setStatuses({anime: data.anime ?? {}, manga: data.manga ?? {}});
                }
            })
            .catch(() => {
                // індикатори не критичні — тихо ігноруємо
            });

        return () => {
            cancelled = true;
        };
    }, []);

    const setStatus = useCallback((type: MediaType, id: number, status: string | null) => {
        setStatuses((prev) => {
            const next = {...prev[type]};

            if (status) {
                next[id] = status;
            } else {
                delete next[id];
            }

            return {...prev, [type]: next};
        });
    }, []);

    const value = useMemo(() => ({statuses, setStatus}), [statuses, setStatus]);

    return <UserListStatusContext.Provider value={value}>{children}</UserListStatusContext.Provider>;
}
