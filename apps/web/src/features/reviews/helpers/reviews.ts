export const REVIEW_SENTIMENTS = ["positive", "neutral", "negative"] as const;

export type ReviewSentiment = (typeof REVIEW_SENTIMENTS)[number];

export function isReviewSentiment(value: unknown): value is ReviewSentiment {
    return typeof value === "string" && REVIEW_SENTIMENTS.includes(value as ReviewSentiment);
}

export function getReviewSentimentLabel(value: ReviewSentiment | null) {
    switch (value) {
        case "positive":
            return "Позитивний";
        case "neutral":
            return "Нейтральний";
        case "negative":
            return "Негативний";
        default:
            return "Без оцінки враження";
    }
}

export function getReviewSentimentClassName(value: ReviewSentiment | null) {
    switch (value) {
        case "positive":
            return "border-green-200 bg-green-50 text-green-700";
        case "neutral":
            return "border-gray-200 bg-gray-50 text-gray-700";
        case "negative":
            return "border-red-200 bg-red-50 text-red-700";
        default:
            return "border-gray-200 bg-white text-gray-500";
    }
}
