"use client";

import {useRouter} from "next/navigation";
import {useState, useTransition} from "react";
import {buttonClasses} from "@/components/ui/button";

type Genre = {id: number; name: string};

const INITIAL_GENRE_COUNT = 12;

// Для користувача без історії перегляду: швидкий вибір улюблених жанрів, щоб одразу показати
// релевантні рекомендації. Вибір зберігається в cookie (без бази) і лишається редагованим —
// можна перевибрати жанри або скинути будь-коли, доки немає реальної активності.
export default function ColdStartOnboarding({
    genres,
    initialSelected = [],
}: {
    genres: Genre[];
    initialSelected?: number[];
}) {
    const router = useRouter();
    const isEditing = initialSelected.length > 0;
    const [selected, setSelected] = useState<number[]>(initialSelected);
    const [showAll, setShowAll] = useState(
        initialSelected.some((id) => genres.findIndex((genre) => genre.id === id) >= INITIAL_GENRE_COUNT),
    );
    const [saving, setSaving] = useState(false);
    const [isPending, startTransition] = useTransition();
    const [error, setError] = useState("");
    // Поки триває запит або оновлення серверних рекомендацій — кнопка показує стан очікування.
    const busy = saving || isPending;
    const visibleGenres = showAll ? genres : genres.slice(0, INITIAL_GENRE_COUNT);

    function toggle(id: number) {
        setSelected((prev) => (prev.includes(id) ? prev.filter((value) => value !== id) : [...prev, id]));
    }

    async function submit(genreIds: number[]) {
        setSaving(true);
        setError("");

        const response = await fetch("/api/recommendations/seed-genres", {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({genreIds}),
        });

        setSaving(false);

        if (!response.ok) {
            setError("Не вдалося зберегти вибір. Спробуй ще раз.");
            return;
        }

        // Синхронізуємо локальний вибір зі збереженим (зокрема очищаємо чіпи після «Скинути»).
        setSelected(genreIds);
        // router.refresh() оновлює лише серверні компоненти; transition тримає стан очікування,
        // доки оновлення не завершиться, інакше кнопка «зависала» б на «Зберігаємо…».
        startTransition(() => {
            router.refresh();
        });
    }

    return (
        <section className="grid gap-4 rounded-am-md border border-am-border bg-am-surface p-5 shadow-am-1">
            <div className="grid gap-1">
                <h2 className="text-lg font-bold text-am-ink">{isEditing ? "Жанри для рекомендацій" : "З чого почати?"}</h2>
                <p className="text-sm text-am-ink-3">
                    {isEditing
                        ? "Поки немає історії перегляду — рекомендації підбираються за цими жанрами. Зміни вибір будь-коли."
                        : "У тебе ще немає історії перегляду. Обери кілька улюблених жанрів — і ми одразу підберемо рекомендації, а далі вони уточнюватимуться за твоїми списками й оцінками."}
                </p>
            </div>

            <div className="flex flex-wrap gap-2">
                {visibleGenres.map((genre) => {
                    const active = selected.includes(genre.id);

                    return (
                        <button
                            aria-pressed={active}
                            className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
                                active
                                    ? "border-am-primary bg-am-primary-soft text-am-primary-ink"
                                    : "border-am-border bg-am-surface text-am-ink-2 hover:border-am-border-strong"
                            }`}
                            key={genre.id}
                            onClick={() => toggle(genre.id)}
                            type="button"
                        >
                            {genre.name}
                        </button>
                    );
                })}
            </div>

            {!showAll && genres.length > INITIAL_GENRE_COUNT && (
                <button
                    className="justify-self-start text-sm font-semibold text-am-primary-ink hover:underline"
                    onClick={() => setShowAll(true)}
                    type="button"
                >
                    Показати всі жанри ({genres.length})
                </button>
            )}

            {error && <p className="text-[13px] font-medium text-am-danger">{error}</p>}

            <div className="flex flex-wrap gap-3">
                <button
                    className={buttonClasses({variant: "primary"})}
                    disabled={busy || selected.length === 0}
                    onClick={() => submit(selected)}
                    type="button"
                >
                    {busy
                        ? "Зберігаємо…"
                        : `${isEditing ? "Оновити" : "Показати рекомендації"}${selected.length > 0 ? ` (${selected.length})` : ""}`}
                </button>
                {isEditing && (
                    <button
                        className={buttonClasses({variant: "outline"})}
                        disabled={busy}
                        onClick={() => submit([])}
                        type="button"
                    >
                        Скинути
                    </button>
                )}
            </div>
        </section>
    );
}
