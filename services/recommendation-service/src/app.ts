import {
    type ExcludedGenres,
    type MediaRef,
    type MediaType,
    RECOMMENDATION_FEEDBACK_ACTIONS,
    type RecommendationFeedback,
    type RecommendationRequest,
} from "@animan/contracts";
import {createServiceApp} from "@animan/service-kit";
import {recommend} from "./engine/recommend";
import type {RecommendationSources} from "./engine/signals";

const MAX_LIST_LENGTH = 200;

const id = {type: "integer", minimum: 1, maximum: 2_147_483_647} as const;
const text = {type: "string", minLength: 1} as const;
const ids = {type: "array", items: id, maxItems: MAX_LIST_LENGTH} as const;
const texts = {type: "array", items: text, maxItems: MAX_LIST_LENGTH} as const;
const percent = {type: "number", minimum: 0, maximum: 100} as const;
const choice = {type: "string", enum: ["prefer", "neutral", "avoid"]} as const;
const ranges = {
    type: "array",
    maxItems: MAX_LIST_LENGTH,
    items: {type: "object", properties: {min: id, max: id}},
} as const;

const criteria = {
    type: "object",
    required: [
        "query", "statuses", "kinds", "ratings", "genreIds", "genreMode", "excludeGenreIds",
        "studioIds", "publisherIds", "peopleIds", "years", "episodes", "durations",
    ],
    properties: {
        query: {
            type: "object",
            nullable: true,
            required: ["text", "normalized"],
            properties: {text, normalized: text},
        },
        statuses: texts,
        kinds: texts,
        ratings: texts,
        genreIds: ids,
        genreMode: {type: "string", enum: ["all", "any"]},
        excludeGenreIds: ids,
        studioIds: ids,
        publisherIds: ids,
        peopleIds: ids,
        years: ranges,
        episodes: ranges,
        durations: ranges,
    },
} as const;

const settings = {
    type: "object",
    required: [
        "method", "contentWeight", "collaborativeWeight", "minScore", "sort",
        "boostGenreIds", "muteGenreIds", "novelty", "popularityPref",
    ],
    properties: {
        method: {type: "string", enum: ["hybrid", "content", "collaborative"]},
        contentWeight: percent,
        collaborativeWeight: percent,
        minScore: percent,
        sort: {type: "string", enum: ["score-desc", "content-desc", "collaborative-desc", "date-desc"]},
        boostGenreIds: ids,
        muteGenreIds: ids,
        novelty: choice,
        popularityPref: choice,
    },
} as const;

// Зайві поля, зокрема hidden, відкидаються: вони не є частиною контракту.
const recommendationBody = {
    type: "object",
    additionalProperties: false,
    properties: {
        anime: criteria,
        manga: criteria,
        settings,
        coldStartGenreIds: ids,
        includeRails: {type: "boolean"},
    },
} as const;

const userParams = {type: "object", required: ["userId"], properties: {userId: text}} as const;
const targetParams = {
    type: "object",
    required: ["userId", "type", "id"],
    properties: {userId: text, type: {type: "string", enum: ["anime", "manga"]}, id},
} as const;
const genresBody = {type: "object", required: ["genreIds"], properties: {genreIds: ids}} as const;
const feedbackBody = {
    type: "object",
    required: ["action"],
    properties: {action: {type: "string", enum: RECOMMENDATION_FEEDBACK_ACTIONS}},
} as const;

type UserParams = {userId: string};
type TargetParams = {userId: string; type: MediaType; id: number};

export function buildApp(options: {
    sources: RecommendationSources;
    serviceToken: string;
    onClose?: () => Promise<void>;
    logger?: boolean;
}) {
    const {sources} = options;
    const {preferences} = sources;

    return createServiceApp({
        name: "recommendation-service",
        serviceToken: options.serviceToken,
        logger: options.logger,
        onClose: options.onClose ?? (async () => {}),
        routes: (api) => {
            // Умови відбору завеликі для адреси, тому запит на читання має тіло.
            api.post<{Params: UserParams; Body: RecommendationRequest}>(
                "/users/:userId/recommendations",
                {schema: {params: userParams, body: recommendationBody}},
                ({params, body}) => recommend(sources, params.userId, body),
            );

            api.get<{Params: UserParams}>(
                "/users/:userId/excluded-genres",
                {schema: {params: userParams}},
                async ({params}): Promise<ExcludedGenres> => ({genreIds: await preferences.excludedGenreIds(params.userId)}),
            );

            api.put<{Params: UserParams; Body: ExcludedGenres}>(
                "/users/:userId/excluded-genres",
                {schema: {params: userParams, body: genresBody}},
                async ({params, body}): Promise<ExcludedGenres> => {
                    const genreIds = [...new Set(body.genreIds)];
                    await preferences.setExcludedGenreIds(params.userId, genreIds);

                    return {genreIds};
                },
            );

            api.put<{Params: TargetParams; Body: RecommendationFeedback}>(
                "/users/:userId/feedback/:type/:id",
                {schema: {params: targetParams, body: feedbackBody}},
                async ({params: {userId, ...target}, body}, reply) => {
                    await preferences.setFeedback(userId, target satisfies MediaRef, body.action);
                    return reply.status(204).send();
                },
            );

            api.delete<{Params: TargetParams}>(
                "/users/:userId/feedback/:type/:id",
                {schema: {params: targetParams}},
                async ({params: {userId, ...target}}, reply) => {
                    await preferences.removeFeedback(userId, target);
                    return reply.status(204).send();
                },
            );
        },
    });
}
