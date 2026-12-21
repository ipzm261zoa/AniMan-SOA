import {revalidatePath} from "next/cache";
import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";

// Cookie зі стартовими жанрами для нових користувачів (cold-start). Зберігаємо без БД —
// поки в людини немає активності, цими жанрами засіваємо перші рекомендації.
export const SEED_GENRES_COOKIE = "rec_seed_genres";

type SeedBody = {
    genreIds?: unknown;
};

export async function POST(request: Request) {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    const body = (await request.json().catch(() => ({}))) as SeedBody;

    if (!Array.isArray(body.genreIds)) {
        return NextResponse.json({error: "Некоректні дані"}, {status: 400});
    }

    const genreIds = [...new Set(
        body.genreIds
            .map((value) => Number(value))
            .filter((id) => Number.isInteger(id) && id > 0),
    )].slice(0, 20);

    const response = NextResponse.json({success: true, genreIds});

    response.cookies.set(SEED_GENRES_COOKIE, genreIds.join(","), {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
    });

    revalidatePath("/recommendations");

    return response;
}
