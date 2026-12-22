import {revalidatePath} from "next/cache";
import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {normalizeGenreIds} from "@/features/recommendations/helpers/genreIds";
import {recommendationClient} from "@/lib/services/recommendationClient";
import {withServiceErrors} from "@/lib/services/serviceErrorResponse";

type ExclusionsBody = {
    genreIds?: unknown;
};

export async function GET() {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    return withServiceErrors(async () => NextResponse.json(await recommendationClient.excludedGenres(user.id)));
}

export async function PUT(request: Request) {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    const {genreIds: requested} = (await request.json()) as ExclusionsBody;

    if (!Array.isArray(requested)) {
        return NextResponse.json({error: "Некоректні дані"}, {status: 400});
    }

    return withServiceErrors(async () => {
        const {genreIds} = await recommendationClient.setExcludedGenres(user.id, normalizeGenreIds(requested));

        revalidatePath("/recommendations");
        revalidatePath("/recommendations/anime");
        revalidatePath("/recommendations/manga");
        revalidatePath("/profile/settings");

        return NextResponse.json({success: true, genreIds});
    });
}
