"use client";

import {useCallback, useEffect, useRef, useState} from "react";

// Захист від спаму дорогих запитів (AI): debounce-таймер + in-flight guard.
// - Кожен виклик schedule() перезапускає таймер → машинг Enter дає ОДИН запит (після паузи).
// - Поки запит «у польоті» — нові schedule() ігноруються (жодних паралельних викликів).
// - pending=true від моменту планування до завершення run() — для disable/індикації.
export function useDebouncedGuard(run: (value: string) => Promise<void>, delay = 500) {
    const [pending, setPending] = useState(false);
    const runningRef = useRef(false);
    const timerRef = useRef<number | null>(null);

    useEffect(
        () => () => {
            if (timerRef.current !== null) {
                window.clearTimeout(timerRef.current);
            }
        },
        [],
    );

    const schedule = useCallback(
        (value: string) => {
            if (runningRef.current) {
                return; // запит уже виконується — ігноруємо повторні
            }
            if (timerRef.current !== null) {
                window.clearTimeout(timerRef.current); // скидаємо таймер на кожен новий Enter
            }
            setPending(true);
            timerRef.current = window.setTimeout(() => {
                timerRef.current = null;
                runningRef.current = true;
                void run(value).finally(() => {
                    runningRef.current = false;
                    setPending(false);
                });
            }, delay);
        },
        [run, delay],
    );

    return {schedule, pending};
}
