"use client";

import {useState, type MouseEvent} from "react";

type Mode = "all" | "any";

// Компактний перемикач збігу жанрів АБО/ТА у заголовку фільтра.
// Значення сабмітиться GET-формою через прихований input; кліки не згортають секцію.
export default function GenreModeToggle({name, defaultValue}: {name: string; defaultValue: Mode}) {
    const [mode, setMode] = useState<Mode>(defaultValue);

    const choose = (value: Mode) => (event: MouseEvent) => {
        event.preventDefault();
        event.stopPropagation();
        setMode(value);
    };

    return (
        <span
            className="inline-flex items-center gap-1.5 text-[10px] font-semibold"
            onClick={(event) => event.stopPropagation()}
        >
            <input name={name} type="hidden" value={mode} readOnly />
            <button
                className={`cursor-pointer underline-offset-2 transition ${mode === "any" ? "text-am-primary-ink underline decoration-am-primary decoration-2" : "text-am-ink-3 no-underline hover:text-am-ink-2"}`}
                onClick={choose("any")}
                type="button"
            >
                АБО
            </button>
            <span className="text-am-ink-4">/</span>
            <button
                className={`cursor-pointer underline-offset-2 transition ${mode === "all" ? "text-am-primary-ink underline decoration-am-primary decoration-2" : "text-am-ink-3 no-underline hover:text-am-ink-2"}`}
                onClick={choose("all")}
                type="button"
            >
                ТА
            </button>
        </span>
    );
}
