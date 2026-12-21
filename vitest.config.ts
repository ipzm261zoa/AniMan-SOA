import {fileURLToPath} from "node:url";
import {defineConfig} from "vitest/config";

export default defineConfig({
    resolve: {
        alias: {
            "@": fileURLToPath(new URL("./src", import.meta.url)),
        },
    },
    test: {
        environment: "node",
        coverage: {
            provider: "v8",
            reporter: ["text", "text-summary", "html", "json-summary"],
            include: [
                "src/features/recommendations/data/**",
                "src/features/recommendations/helpers/**",
                "src/features/search/**",
                "src/features/calendar/**",
                "src/features/notifications/**",
                "src/features/auth/helpers/passwordChange.ts",
                "src/features/auth/helpers/permissions.ts",
                "src/features/favorites/helpers/favorites.ts",
            ],
            exclude: [
                "**/components/**",
                "**/*.test.ts",
                "src/generated/**",
                "**/types/**",
                "**/*.d.ts",
                // Інтеграційний/DB/LLM/зовнішній шар — покривається integration-тестами та JMeter
                "src/features/calendar/data/**",
                "src/features/notifications/data/**",
                "src/features/search/data/aiSearch.ts",
                "src/features/search/data/searchHistory.ts",
                "src/features/search/data/searchSources.ts",
                "src/features/search/data/vocabulary.ts",
                // Оркестрація рекомендацій (DB-пайплайн) — покривається integration-тестом recommendation-system
                "src/features/recommendations/data/recommendations.ts",
                "src/features/recommendations/data/animeRecommendations.ts",
                "src/features/recommendations/data/mangaRecommendations.ts",
                "src/features/recommendations/data/userPreferenceProfile.ts",
                "src/features/recommendations/data/recommendationReasons.ts",
                "src/features/recommendations/data/contentExclusions.ts",
                // Файли лише з типами (без виконуваного коду)
                "src/features/recommendations/data/recommendationTypes.ts",
                "src/features/search/ai-types.ts",
            ],
        },
    },
});
