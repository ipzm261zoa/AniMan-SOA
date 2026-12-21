"use client";

import {useEffect, useRef, useState} from "react";

type Option = {value: string; label: string};

type Props = {
    value: string;
    options: Option[];
    onChange: (value: string) => void;
    placeholder?: string;
};

export default function SearchableSelect({value, options, onChange, placeholder}: Props) {
    const [query, setQuery] = useState("");
    const [open, setOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const selected = options.find((option) => option.value === value) ?? null;

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setOpen(false);
                setQuery("");
            }
        }

        document.addEventListener("mousedown", handleClickOutside);

        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const normalizedQuery = query.trim().toLowerCase();
    const filtered = normalizedQuery
        ? options.filter((option) => option.label.toLowerCase().includes(normalizedQuery))
        : options;

    const select = (next: string) => {
        onChange(next);
        setQuery("");
        setOpen(false);
    };

    return (
        <div className="relative" ref={containerRef}>
            <input
                className="input"
                onChange={(event) => {
                    setQuery(event.target.value);
                    setOpen(true);
                }}
                onFocus={() => setOpen(true)}
                placeholder={selected ? selected.label : (placeholder ?? "Почніть вводити назву...")}
                value={open ? query : (selected?.label ?? "")}
            />
            {open && (
                <div className="absolute z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-am-md border border-am-border bg-am-surface shadow-am-2">
                    <button
                        className="block w-full px-3 py-2 text-left text-sm text-am-ink-3 hover:bg-am-surface-2"
                        onMouseDown={(event) => {
                            event.preventDefault();
                            select("");
                        }}
                        type="button"
                    >
                        Не вибрано
                    </button>
                    {filtered.map((option) => (
                        <button
                            className={`block w-full px-3 py-2 text-left text-sm hover:bg-am-surface-2 ${option.value === value ? "bg-am-primary-soft text-am-primary-ink" : "text-am-ink"}`}
                            key={option.value}
                            onMouseDown={(event) => {
                                event.preventDefault();
                                select(option.value);
                            }}
                            type="button"
                        >
                            {option.label}
                        </button>
                    ))}
                    {filtered.length === 0 && (
                        <div className="px-3 py-2 text-sm text-am-ink-4">Нічого не знайдено</div>
                    )}
                </div>
            )}
        </div>
    );
}
