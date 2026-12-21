import type {CloudinaryFolder} from "@/lib/helpers/cloudinary";
import type {ContentSuggestionTargetTypeValue} from "@/lib/content-suggestions/fields";

export function getContentSuggestionImageTargetFolder(targetType: ContentSuggestionTargetTypeValue): CloudinaryFolder {
    switch (targetType) {
        case "ANIME":
            return "anime";
        case "MANGA":
            return "manga";
        case "CHARACTER":
            return "characters";
        case "PEOPLE":
            return "people";
    }
}

export function getContentSuggestionUploadFolder(targetType: ContentSuggestionTargetTypeValue): CloudinaryFolder {
    return `suggestions/${getContentSuggestionImageTargetFolder(targetType)}` as CloudinaryFolder;
}

export function getContentSuggestionDeletedFolder(targetType: ContentSuggestionTargetTypeValue): CloudinaryFolder {
    return `deleted/${getContentSuggestionImageTargetFolder(targetType)}` as CloudinaryFolder;
}
