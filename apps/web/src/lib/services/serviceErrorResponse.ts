import {NextResponse} from "next/server";
import {ServiceError} from "@/lib/services/serviceClient";

/// Перетворює збій сервісу на 503. Решту помилок не приховує.
export async function withServiceErrors(handler: () => Promise<Response>): Promise<Response> {
    try {
        return await handler();
    } catch (error) {
        if (!(error instanceof ServiceError)) {
            throw error;
        }

        console.error(error);

        return NextResponse.json({error: "Сервіс тимчасово недоступний, спробуйте пізніше"}, {status: 503});
    }
}
