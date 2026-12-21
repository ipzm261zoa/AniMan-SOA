"use client";

import {useRouter} from "next/navigation";
import {useState} from "react";
import {buttonClasses} from "@/components/ui/button";

type Genre = {id: number; name: string};

type RecommendationExclusionsSettingsProps = {
    genres: Genre[];
    initialExcludedGenreIds: number[];
};

type ExclusionsResponse = {
    error?: string;
    genreIds?: number[];
};

export function RecommendationExclusionsSettings({genres, initialExcludedGenreIds}: RecommendationExclusionsSettingsProps) {
    const router = useRouter();
    const [excluded, setExcluded] = useState<Set<number>>(() => new Set(initialExcludedGenreIds));
    const [isSaving, setIsSaving] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    function toggle(genreId: number) {
        setMessage("");
        setError("");
        setExcluded((previous) => {
            const next = new Set(previous);

            if (next.has(genreId)) {
                next.delete(genreId);
            } else {
                next.add(genreId);
            }

            return next;
        });
    }

    async function save() {
        setIsSaving(true);
        setMessage("");
        setError("");

        const response = await fetch("/api/recommendations/exclusions", {
            method: "PUT",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({genreIds: [...excluded]}),
        });
        const data = (await response.json()) as ExclusionsResponse;

        setIsSaving(false);

        if (!response.ok) {
            setError(data.error || "Не вдалося зберегти виключення");
            return;
        }

        if (data.genreIds) {
            setExcluded(new Set(data.genreIds));
        }

        setMessage("Виключення збережено");
        router.refresh();
    }

    return (
        <section className="grid gap-4 rounded-am-md border border-am-border bg-am-surface p-5 text-am-ink shadow-am-1">
            <div className="grid gap-1">
                <h2 className="text-xl font-bold">Виключення з рекомендацій</h2>
                <p className="text-sm text-am-ink-3">
                    Оберіть жанри, які не хочете бачити — вони не зʼявлятимуться у ваших рекомендаціях.
                </p>
            </div>

            {message && <p className="rounded-am-sm bg-am-success-soft px-3 py-2 text-sm text-am-success-ink">{message}</p>}
            {error && <p className="rounded-am-sm bg-am-danger-soft px-3 py-2 text-sm text-am-danger-ink">{error}</p>}

            {genres.length === 0 ? (
                <p className="text-sm text-am-ink-3">Немає жанрів для вибору.</p>
            ) : (
                <div className="flex flex-wrap gap-2">
                    {genres.map((genre) => {
                        const isExcluded = excluded.has(genre.id);

                        return (
                            <button
                                aria-pressed={isExcluded}
                                className={`rounded-am-sm border px-3 py-1.5 text-sm font-medium transition ${
                                    isExcluded
                                        ? "border-am-danger bg-am-danger-soft text-am-danger-ink"
                                        : "border-am-border bg-am-surface text-am-ink-2 hover:bg-am-surface-2"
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
            )}

            <div className="flex flex-wrap items-center gap-3">
                <button className={buttonClasses({variant: "primary"})} disabled={isSaving} onClick={save} type="button">
                    {isSaving ? "Зберігаємо…" : "Зберегти виключення"}
                </button>
                {excluded.size > 0 && <span className="text-sm text-am-ink-3">Сховано жанрів: {excluded.size}</span>}
            </div>
        </section>
    );
}
