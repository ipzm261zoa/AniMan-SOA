import type {RecommendationFeedbackAction} from "@/generated/prisma/client";

export type RecommendationFeedbackMediaType = "anime" | "manga";

export const RECOMMENDATION_FEEDBACK_ACTIONS = [
    "INTERESTED",
    "NOT_INTERESTED",
    "HIDDEN",
] as const satisfies readonly RecommendationFeedbackAction[];

export type ActiveRecommendationFeedbackAction = (typeof RECOMMENDATION_FEEDBACK_ACTIONS)[number];

export function isRecommendationFeedbackAction(value: unknown): value is ActiveRecommendationFeedbackAction {
    return typeof value === "string"
        && RECOMMENDATION_FEEDBACK_ACTIONS.includes(value as ActiveRecommendationFeedbackAction);
}

export function toRecommendationFeedbackTargetType(value: unknown): "ANIME" | "MANGA" | null {
    if (value === "anime") {
        return "ANIME";
    }

    if (value === "manga") {
        return "MANGA";
    }

    return null;
}

export function getRecommendationFeedbackWeight(action: RecommendationFeedbackAction) {
    switch (action) {
        case "INTERESTED":
            return 0.9;
        case "NOT_INTERESTED":
            return -0.8;
        case "HIDDEN":
        default:
            return 0;
    }
}

export function shouldExcludeRecommendationFeedback(action: RecommendationFeedbackAction) {
    return action === "HIDDEN";
}
