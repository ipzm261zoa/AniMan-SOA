"use client";

import {useEffect, useRef, useState} from "react";
import {createPortal} from "react-dom";
import {CaretDownIcon, PlusIcon} from "@/components/ui/icons";
import {getListStatusTone, type ListStatusTone} from "@/lib/helpers/mediaList";

type Option = {value: string; label: string};

const chipToneClasses: Record<ListStatusTone, string> = {
    primary: "border-am-primary-soft bg-am-primary-soft text-am-primary-ink",
    secondary: "border-am-secondary-soft bg-am-secondary-soft text-am-secondary-ink",
    success: "border-am-success-soft bg-am-success-soft text-am-success-ink",
    warm: "border-am-warn-soft bg-am-warn-soft text-am-warn-ink",
    danger: "border-am-danger-soft bg-am-danger-soft text-am-danger-ink",
    neutral: "border-am-border bg-am-surface-2 text-am-ink-2",
};

const activeToneClasses: Record<ListStatusTone, string> = {
    primary: "border-am-primary bg-am-primary-soft text-am-primary-ink ring-1 ring-inset ring-am-primary",
    secondary: "border-am-secondary bg-am-secondary-soft text-am-secondary-ink ring-1 ring-inset ring-am-secondary",
    success: "border-am-success bg-am-success-soft text-am-success-ink ring-1 ring-inset ring-am-success",
    warm: "border-am-warn bg-am-warn-soft text-am-warn-ink ring-1 ring-inset ring-am-warn",
    danger: "border-am-danger bg-am-danger-soft text-am-danger-ink ring-1 ring-inset ring-am-danger",
    neutral: "border-am-border-strong bg-am-surface-2 text-am-ink ring-1 ring-inset ring-am-border-strong",
};

const menuClass = "grid max-h-80 gap-1 overflow-auto rounded-am-md border border-am-border bg-am-surface p-1 shadow-am-2";

// Чип-вибір статусу зі списку.
// portal=true (типово) — меню через портал (fixed), щоб не обрізалось overflow таблиці.
// portal=false — меню інлайн (нащадок), щоб працювало всередині hover-попапа.
// addLabel задано → режим "додати/керувати": коли не в списку — спліт-кнопка (головна додає addValue,
//   стрілка відкриває вибір); коли в списку — у меню додається пункт «Прибрати зі списку» (value="").
export default function ListStatusPicker({
    value,
    options,
    onChange,
    disabled = false,
    portal = true,
    addLabel,
    addValue,
}: {
    value: string;
    options: readonly Option[];
    onChange: (value: string) => void;
    disabled?: boolean;
    portal?: boolean;
    addLabel?: string;
    addValue?: string;
}) {
    const [open, setOpen] = useState(false);
    const [coords, setCoords] = useState<{top: number; left: number; width: number} | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    const inList = value !== "";
    const manage = Boolean(addLabel);
    const tone = getListStatusTone(value);
    const current = options.find((option) => option.value === value);
    const menuOptions = manage && inList ? [...options, {value: "", label: "Прибрати зі списку"}] : options;

    function place() {
        const rect = containerRef.current?.getBoundingClientRect();
        if (rect) {
            setCoords({top: rect.bottom + 4, left: rect.left, width: rect.width});
        }
    }

    function toggle() {
        if (open) {
            setOpen(false);
            return;
        }
        if (portal) {
            place();
        }
        setOpen(true);
    }

    useEffect(() => {
        if (!open) {
            return;
        }

        function onPointerDown(event: MouseEvent) {
            const target = event.target as Node;
            if (!containerRef.current?.contains(target) && !menuRef.current?.contains(target)) {
                setOpen(false);
            }
        }

        function onKey(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setOpen(false);
            }
        }

        function close() {
            setOpen(false);
        }

        document.addEventListener("mousedown", onPointerDown);
        document.addEventListener("keydown", onKey);
        window.addEventListener("resize", close);
        window.addEventListener("scroll", close, true);

        return () => {
            document.removeEventListener("mousedown", onPointerDown);
            document.removeEventListener("keydown", onKey);
            window.removeEventListener("resize", close);
            window.removeEventListener("scroll", close, true);
        };
    }, [open]);

    const menuItems = menuOptions.map((option) => {
        const isActive = option.value === value;
        const optionTone = getListStatusTone(option.value);

        return (
            <button
                aria-selected={isActive}
                className={`w-full truncate rounded-am-sm border px-2.5 py-1.5 text-left text-xs font-bold transition hover:brightness-95 ${
                    isActive ? activeToneClasses[optionTone] : chipToneClasses[optionTone]
                }`}
                key={option.value}
                onClick={() => {
                    setOpen(false);
                    if (option.value !== value) {
                        onChange(option.value);
                    }
                }}
                role="option"
                type="button"
            >
                {option.label}
            </button>
        );
    });

    const trigger =
        manage && !inList ? (
            <div className="flex w-full">
                <button
                    className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-l-full bg-am-primary px-3 py-1.5 text-xs font-bold text-white transition hover:bg-am-primary-hover disabled:opacity-60"
                    disabled={disabled}
                    onClick={() => addValue && onChange(addValue)}
                    type="button"
                >
                    <PlusIcon size={13} />
                    {addLabel}
                </button>
                <button
                    aria-expanded={open}
                    aria-haspopup="listbox"
                    aria-label="Обрати статус"
                    className="flex cursor-pointer items-center rounded-r-full border-l border-white/25 bg-am-primary px-2 text-white transition hover:bg-am-primary-hover disabled:opacity-60"
                    disabled={disabled}
                    onClick={toggle}
                    type="button"
                >
                    <CaretDownIcon className={`transition ${open ? "rotate-180" : ""}`} size={12} />
                </button>
            </div>
        ) : (
            <button
                aria-expanded={open}
                aria-haspopup="listbox"
                className={`inline-flex w-full cursor-pointer items-center justify-between gap-1 rounded-full border px-2.5 py-1 text-xs font-bold transition hover:brightness-95 disabled:opacity-60 ${chipToneClasses[tone]}`}
                disabled={disabled}
                onClick={toggle}
                type="button"
            >
                <span className="truncate">{current?.label ?? value}</span>
                <CaretDownIcon className={`shrink-0 transition ${open ? "rotate-180" : ""}`} size={11} />
            </button>
        );

    return (
        <div className="relative" ref={containerRef}>
            {trigger}
            {open &&
                (portal
                    ? coords &&
                      createPortal(
                          <div
                              className={`fixed z-50 ${menuClass}`}
                              ref={menuRef}
                              role="listbox"
                              style={{top: coords.top, left: coords.left, width: coords.width}}
                          >
                              {menuItems}
                          </div>,
                          document.body,
                      )
                    : (
                        <div className={`absolute left-0 top-full z-50 mt-1 w-full ${menuClass}`} ref={menuRef} role="listbox">
                            {menuItems}
                        </div>
                    ))}
        </div>
    );
}
