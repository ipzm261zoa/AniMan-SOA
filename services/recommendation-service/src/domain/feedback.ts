import type {RecommendationFeedbackAction} from "@animan/contracts";

const FEEDBACK_WEIGHTS: Record<RecommendationFeedbackAction, number> = {
    INTERESTED: 0.9,
    NOT_INTERESTED: -0.8,
    HIDDEN: 0,
};

export function getRecommendationFeedbackWeight(action: RecommendationFeedbackAction): number {
    return FEEDBACK_WEIGHTS[action];
}

export function shouldExcludeRecommendationFeedback(action: RecommendationFeedbackAction): boolean {
    return action === "HIDDEN";
}
