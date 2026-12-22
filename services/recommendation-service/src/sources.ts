import type {RecommendationSources} from "./engine/signals";
import {createCoreReader} from "./storage/coreReader";
import type {Database} from "./storage/database";
import {createPreferenceRepository} from "./storage/preferences";

export function createSources(db: Database): RecommendationSources {
    return {core: createCoreReader(db), preferences: createPreferenceRepository(db)};
}
