import type {CloudinaryFolder} from "@/lib/helpers/cloudinary";

export type {CloudinaryFolder};

type CloudinaryResponse = {
    success?: boolean;
    error?: string;
    image?: {
        url: string;
    };
};

export async function uploadImage(file: File, folder: CloudinaryFolder) {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("folder", folder);

    const response = await fetch("/api/cloudinary", {
        method: "POST",
        body: formData,
    });

    const data = (await response.json()) as CloudinaryResponse;

    if (!response.ok || !data.image?.url) {
        throw new Error(data.error || "Не вдалося завантажити зображення");
    }

    return data.image.url;
}
