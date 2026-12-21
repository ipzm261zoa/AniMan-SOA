import type {Metadata} from "next";

export const SITE_NAME = "AniMan";

// Тип контенту → українська мітка для заголовка вкладки ("{назва} · {мітка}").
export const CONTENT_TYPE_LABEL = {
    anime: "Аніме",
    manga: "Манга",
    character: "Персонаж",
    people: "Людина",
    studio: "Студія",
    publisher: "Видавництво",
} as const;

// Готує опис для <meta description>: прибирає зайві пробіли/розмітку та обрізає по довжині.
export function metaDescription(text: string | null | undefined, fallback: string, max = 160): string {
    const clean = (text ?? "")
        .replace(/\s+/g, " ")
        .replace(/\[[^\]]*\]/g, "")
        .trim();

    if (!clean) {
        return fallback;
    }

    if (clean.length <= max) {
        return clean;
    }

    return `${clean.slice(0, max - 1).trimEnd()}…`;
}

type BuildMetadataOptions = {
    // Заголовок без бренду, напр. "Naruto · Аніме" — бренд додасть кореневий шаблон "%s — AniMan".
    title: string;
    description: string;
    // Канонічний шлях, напр. "/anime/123".
    path?: string;
    // Постер/зображення (відносний шлях ок — metadataBase зробить абсолютним для OG).
    image?: string | null;
    // true для приватних/службових сторінок (адмін, редагування, вхід тощо) — закриває від індексації.
    noindex?: boolean;
};

// Єдина точка збірки title + description + Open Graph
export function buildMetadata({title, description, path, image, noindex}: BuildMetadataOptions): Metadata {
    const images = image ? [{url: image}] : undefined;

    return {
        title,
        description,
        alternates: path ? {canonical: path} : undefined,
        robots: noindex ? {index: false, follow: false} : undefined,
        openGraph: {
            title,
            description,
            siteName: SITE_NAME,
            locale: "uk_UA",
            url: path,
            images,
        },
        twitter: {
            card: image ? "summary_large_image" : "summary",
            title,
            description,
            images: image ? [image] : undefined,
        },

    };
}
