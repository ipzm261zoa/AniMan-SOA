import {ServiceError} from "@/lib/services/serviceClient";

/// Збій сервісу не має ламати сторінку: замість даних повертає запасне значення. Решту помилок не приховує.
export async function withServiceFallback<T, F>(load: () => Promise<T>, fallback: F): Promise<T | F> {
    try {
        return await load();
    } catch (error) {
        if (!(error instanceof ServiceError)) {
            throw error;
        }

        console.error(error);

        return fallback;
    }
}
