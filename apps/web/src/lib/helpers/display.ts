export const DEFAULT_FALLBACK_IMAGE = "/static/not-found.png";

type ImageEntity = {
    imageUrl?: string | null;
};

type LocalizedNameEntity = {
    nameUa?: string | null;
    nameEn?: string | null;
    nameJp?: string | null;
};

type MediaTitleEntity = {
    titleUa?: string | null;
    titleRomaji?: string | null;
};

export function getImageSrc(entity: ImageEntity, fallback = DEFAULT_FALLBACK_IMAGE) {
    return entity.imageUrl && entity.imageUrl.trim() !== ""
        ? entity.imageUrl
        : fallback;
}

export function getLocalizedName(entity: LocalizedNameEntity, fallback: string) {
    return entity.nameUa || entity.nameEn || entity.nameJp || fallback;
}

export function getMediaTitle(entity: MediaTitleEntity, fallback = "") {
    return entity.titleUa || entity.titleRomaji || fallback;
}

export function joinDisplayValues(values: Array<string | null | undefined>, separator = " / ") {
    return values.filter(Boolean).join(separator);
}

export function pushUniqueCaseInsensitive(values: string[], value: string) {
    if (!values.some((item) => item.toLowerCase() === value.toLowerCase())) {
        values.push(value);
    }
}
