"use client";

import Link from "next/link";
import {useRouter} from "next/navigation";
import {FormEvent, useState} from "react";
import type {MediaType} from "@/features/reviews/data/reviews";
import {getReviewSentimentLabel, REVIEW_SENTIMENTS, type ReviewSentiment} from "@/features/reviews/helpers/reviews";

type ReviewValue = {
    sentiment: ReviewSentiment | null;
    content: string;
    score: number | null;
} | null;

type Props = {
    type: MediaType;
    mediaId: number;
    mediaTitle: string;
    listScore: number | null;
    initialReview: ReviewValue;
    reviewId?: number;
};

type SaveResponse = {
    error?: string;
};

const sentimentDescriptions: Record<ReviewSentiment, string> = {
    positive: "Твір загалом сподобався, і його можна рекомендувати іншим.",
    neutral: "Є як сильні, так і слабкі сторони; враження змішані.",
    negative: "Твір переважно не сподобався або не виправдав очікувань.",
};

export default function ReviewForm({
    type,
    mediaId,
    mediaTitle,
    listScore,
    initialReview,
    reviewId,
}: Props) {
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        const formData = new FormData(event.currentTarget);

        setIsLoading(true);
        setError("");

        const response = await fetch("/api/reviews", {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({
                type,
                mediaId,
                sentiment: formData.get("sentiment"),
                score: formData.get("score"),
                content: formData.get("content"),
            }),
        });
        const data = (await response.json()) as SaveResponse;

        setIsLoading(false);

        if (!response.ok) {
            setError(data.error || "Не вдалося зберегти відгук");
            return;
        }

        router.push(`/${type}/${mediaId}/reviews`);
        router.refresh();
    }

    async function deleteReview() {
        if (!reviewId || !window.confirm("Видалити відгук?")) {
            return;
        }

        setIsLoading(true);
        setError("");

        const response = await fetch("/api/reviews", {
            method: "DELETE",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({
                id: reviewId,
                type,
                mediaId,
            }),
        });
        const data = (await response.json()) as SaveResponse;

        setIsLoading(false);

        if (!response.ok) {
            setError(data.error || "Не вдалося видалити відгук");
            return;
        }

        router.push(`/${type}/${mediaId}/reviews`);
        router.refresh();
    }

    return (
        <form className="mt-5 grid max-w-4xl gap-4" onSubmit={submit}>
            <div className="border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700">
                <div>
                    <b>Твір:</b> {mediaTitle}
                </div>
                <div>
                    <b>Оцінка у списку:</b> {listScore ? `${listScore}/10` : "у списку ще не вказана"}
                </div>
                <p className="mt-2">
                    Оцінка у списку та оцінка відгуку можуть відрізнятися. У відгуку можна вказати власну підсумкову оцінку.
                </p>
            </div>

            {error && <div className="border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

            <div className="grid gap-3">
                <fieldset className="grid gap-2">
                    <legend className="text-sm font-medium">Тип враження</legend>
                    <div className="grid gap-2 md:grid-cols-3">
                        {REVIEW_SENTIMENTS.map((sentiment) => (
                            <label className="grid cursor-pointer gap-1 border border-gray-300 p-3 text-sm has-checked:border-black has-checked:bg-gray-50" key={sentiment}>
                                <span className="flex items-center gap-2 font-medium">
                                    <input
                                        className="size-4"
                                        defaultChecked={(initialReview?.sentiment ?? "neutral") === sentiment}
                                        name="sentiment"
                                        type="radio"
                                        value={sentiment}
                                    />
                                    {getReviewSentimentLabel(sentiment)}
                                </span>
                                <span className="text-xs leading-5 text-gray-600">{sentimentDescriptions[sentiment]}</span>
                            </label>
                        ))}
                    </div>
                    <p className="text-xs text-gray-500">
                        Тип враження показує загальний настрій відгуку й не обов’язково має збігатися з числовою оцінкою.
                    </p>
                </fieldset>
            </div>

            <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
                <label className="grid gap-1 text-sm">
                    Оцінка відгуку
                    <input
                        className="min-h-10 border border-gray-300 px-3"
                        defaultValue={initialReview?.score ?? listScore ?? ""}
                        max={10}
                        min={1}
                        name="score"
                        placeholder="1-10"
                        type="number"
                    />
                </label>
            </div>

            <label className="grid gap-1 text-sm">
                Відгук
                <textarea
                    className="min-h-48 resize-y border border-gray-300 px-3 py-2"
                    defaultValue={initialReview?.content ?? ""}
                    maxLength={3000}
                    name="content"
                    placeholder="Напиши, що сподобалося, що ні, і кому це може зайти"
                    required
                />
            </label>

            <div className="flex flex-wrap gap-3">
                <button
                    className="min-h-10 bg-black px-5 text-sm font-medium text-white disabled:bg-gray-400"
                    disabled={isLoading}
                    type="submit"
                >
                    {initialReview ? "Оновити відгук" : "Опублікувати відгук"}
                </button>
                <Link
                    className="inline-flex min-h-10 items-center border border-gray-300 px-5 text-sm font-medium"
                    href={`/${type}/${mediaId}`}
                >
                    Скасувати
                </Link>
                {reviewId && (
                    <button
                        className="min-h-10 border border-red-300 px-5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:text-gray-400"
                        disabled={isLoading}
                        onClick={deleteReview}
                        type="button"
                    >
                        Видалити відгук
                    </button>
                )}
            </div>
        </form>
    );
}
