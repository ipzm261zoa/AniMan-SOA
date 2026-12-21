"use client";

import {useMemo, useState, type ReactNode} from "react";
import {CaretDownIcon} from "@/components/ui/icons";

type Option = {value: string; label: string};

type Props = {
    label: string;
    name: string;
    options: Option[];
    selected: string[];
    headerExtra?: ReactNode;
};

// Секція фільтра з пошуком + чипами обраного знизу — для довгих списків (жанри, студії, видавництва).
// Стан контрольований: чекбокси й чипи синхронні, тож при пошуку видно вже-обране (і його можна зняти),
// навіть якщо воно сховане поточним запитом. Чипи (form name) сабмітяться формою.
export default function SearchableCheckboxGroup({label, name, options, selected, headerExtra}: Props) {
    const [open, setOpen] = useState(selected.length > 0);
    const [term, setTerm] = useState("");
    const [chosen, setChosen] = useState<string[]>(selected);
    const query = term.trim().toLowerCase();
    const labelByValue = useMemo(() => new Map(options.map((option) => [option.value, option.label])), [options]);

    const toggle = (value: string) =>
        setChosen((prev) => (prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]));

    return (
        <details
            className="group border-t border-am-border px-4 first:border-t-0"
            onToggle={(event) => setOpen(event.currentTarget.open)}
            open={open}
        >
            <summary className="flex cursor-pointer list-none items-center gap-2 py-3 text-[11px] font-bold uppercase tracking-wide text-am-ink">
                <span>{label}</span>
                <span className="ml-auto flex items-center gap-2">
                    {chosen.length > 0 && (
                        <span className="rounded-am-sm bg-am-primary/10 px-1.5 text-[10px] text-am-primary-ink">{chosen.length}</span>
                    )}
                    {headerExtra}
                    <span className="text-am-ink-3 transition group-open:rotate-180">
                        <CaretDownIcon size={12} />
                    </span>
                </span>
            </summary>
            <div className="pb-3">
                <input
                    aria-label={`Пошук — ${label}`}
                    className="min-h-8 w-full rounded-am-sm border border-am-border bg-am-surface px-2.5 text-sm text-am-ink outline-none transition focus:border-am-primary"
                    onChange={(event) => setTerm(event.target.value)}
                    placeholder={`Пошук — ${label.toLowerCase()}…`}
                    type="text"
                    value={term}
                />

                {chosen.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                        {chosen.map((value) => (
                            <button
                                className="inline-flex max-w-full items-center gap-1 rounded-am-sm bg-am-primary/10 px-1.5 py-0.5 text-xs text-am-primary-ink transition hover:bg-am-primary/20"
                                key={value}
                                onClick={() => toggle(value)}
                                title="Прибрати"
                                type="button"
                            >
                                <span aria-hidden>×</span>
                                <span className="truncate">{labelByValue.get(value) ?? value}</span>
                            </button>
                        ))}
                    </div>
                )}

                <div className="mt-2 grid max-h-52 gap-0.5 overflow-y-auto">
                    {options.map((option) => {
                        const visible = !query || option.label.toLowerCase().includes(query);
                        return (
                            <label
                                className={`flex min-h-8 items-center gap-2 text-sm text-am-ink-2 ${visible ? "" : "hidden"}`}
                                key={option.value}
                            >
                                <input
                                    checked={chosen.includes(option.value)}
                                    className="h-4 w-4 shrink-0 accent-am-primary"
                                    name={name}
                                    onChange={() => toggle(option.value)}
                                    type="checkbox"
                                    value={option.value}
                                />
                                <span className="truncate">{option.label}</span>
                            </label>
                        );
                    })}
                    {options.length === 0 && <span className="py-1 text-sm text-am-ink-3">Немає варіантів</span>}
                </div>
            </div>
        </details>
    );
}
