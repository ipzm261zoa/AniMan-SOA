import cloudinary from "@/lib/cloudinary";
import {getCloudinaryPublicId} from "@/lib/helpers/api";

export const CLOUDINARY_FOLDERS = [
    "anime",
    "manga",
    "characters",
    "people",
    "studios",
    "profile",
    "suggestions",
    "suggestions/anime",
    "suggestions/manga",
    "suggestions/characters",
    "suggestions/people",
    "deleted",
    "deleted/anime",
    "deleted/manga",
    "deleted/characters",
    "deleted/people",
] as const;
export const MAX_IMAGE_FILE_SIZE = 5 * 1024 * 1024;

export type CloudinaryFolder = (typeof CLOUDINARY_FOLDERS)[number];

export type CloudinaryUploadResult = {
    publicId: string;
    url: string;
    width: number;
    height: number;
    format: string;
};

export function isCloudinaryFolder(value: unknown): value is CloudinaryFolder {
    return typeof value === "string" && CLOUDINARY_FOLDERS.includes(value as CloudinaryFolder);
}

export function validateImageFile(file: File) {
    if (!file.type.startsWith("image/")) {
        return "Допускаються лише файли зображень";
    }

    if (file.size > MAX_IMAGE_FILE_SIZE) {
        return "Розмір зображення не має перевищувати 5 MB";
    }

    return null;
}

function validateImageResponse(response: Response) {
    const contentType = response.headers.get("content-type") ?? "";

    if (!contentType.toLowerCase().startsWith("image/")) {
        return "Допускаються лише файли зображень";
    }

    const contentLength = Number(response.headers.get("content-length"));

    if (Number.isFinite(contentLength) && contentLength > MAX_IMAGE_FILE_SIZE) {
        return "Розмір зображення не має перевищувати 5 MB";
    }

    return null;
}

export async function uploadCloudinaryImageBuffer(buffer: Buffer, folder: CloudinaryFolder) {
    if (buffer.byteLength > MAX_IMAGE_FILE_SIZE) {
        throw new Error("Розмір зображення не має перевищувати 5 MB");
    }

    return new Promise<CloudinaryUploadResult>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                folder,
                resource_type: "image",
            },
            (error, result) => {
                if (error || !result) {
                    reject(error || new Error("Помилка завантаження Cloudinary"));
                    return;
                }

                resolve({
                    publicId: result.public_id,
                    url: result.secure_url,
                    width: result.width,
                    height: result.height,
                    format: result.format,
                });
            },
        );

        stream.end(buffer);
    });
}

export async function uploadCloudinaryImage(file: File, folder: CloudinaryFolder) {
    const validationError = validateImageFile(file);

    if (validationError) {
        throw new Error(validationError);
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    return uploadCloudinaryImageBuffer(buffer, folder);
}

export async function uploadCloudinaryImageFromUrl(imageUrl: string | null | undefined, folder: CloudinaryFolder) {
    if (!imageUrl) {
        return null;
    }

    const url = new URL(imageUrl);

    if (url.protocol !== "https:" && url.protocol !== "http:") {
        throw new Error("Неправильний URL зображення");
    }

    const response = await fetch(url, {
        headers: {
            Accept: "image/*",
        },
    });

    if (!response.ok) {
        throw new Error("Не вдалося завантажити зображення");
    }

    const validationError = validateImageResponse(response);

    if (validationError) {
        throw new Error(validationError);
    }

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    return uploadCloudinaryImageBuffer(buffer, folder);
}

export async function moveCloudinaryImage(imageUrl: string | null | undefined, folder: CloudinaryFolder) {
    if (!imageUrl) {
        return null;
    }

    const publicId = getCloudinaryPublicId(imageUrl);

    if (!publicId) {
        return null;
    }

    const fileName = publicId.split("/").pop() ?? "image";
    const result = await cloudinary.uploader.rename(
        publicId,
        `${folder}/${fileName}-${Date.now()}`,
        {
            invalidate: true,
            overwrite: false,
        },
    );

    return result.secure_url as string;
}

export async function deleteCloudinaryImage(imageUrl: string | null | undefined) {
    if (!imageUrl) {
        return;
    }

    const publicId = getCloudinaryPublicId(imageUrl);

    if (!publicId) {
        return;
    }

    await cloudinary.uploader.destroy(publicId, {
        invalidate: true,
    });
}
