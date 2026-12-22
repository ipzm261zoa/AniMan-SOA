import type {
    ExcludedGenres,
    MediaRef,
    RecommendationFeedback,
    RecommendationRequest,
    RecommendationResponse,
} from "@animan/contracts";
import {createServiceClient} from "@/lib/services/serviceClient";

const client = createServiceClient(() => ({
    name: "recommendation-service",
    url: process.env.RECOMMENDATION_SERVICE_URL,
    token: process.env.RECOMMENDATION_SERVICE_TOKEN,
    // Підбір аналізує весь каталог, тому триває довше за звичайні запити.
    timeoutMs: 10_000,
}));

const userPath = (userId: string) => `/v1/users/${encodeURIComponent(userId)}`;
const feedbackPath = (userId: string, {type, id}: MediaRef) => `${userPath(userId)}/feedback/${type}/${id}`;

export const recommendationClient = {
    recommend: (userId: string, request: RecommendationRequest) =>
        client.request<RecommendationResponse>("POST", `${userPath(userId)}/recommendations`, request),
    excludedGenres: (userId: string) => client.request<ExcludedGenres>("GET", `${userPath(userId)}/excluded-genres`),
    setExcludedGenres: (userId: string, genreIds: number[]) =>
        client.request<ExcludedGenres>("PUT", `${userPath(userId)}/excluded-genres`, {genreIds} satisfies ExcludedGenres),
    setFeedback: (userId: string, target: MediaRef, feedback: RecommendationFeedback) =>
        client.request<void>("PUT", feedbackPath(userId, target), feedback),
    removeFeedback: (userId: string, target: MediaRef) => client.request<void>("DELETE", feedbackPath(userId, target)),
};
