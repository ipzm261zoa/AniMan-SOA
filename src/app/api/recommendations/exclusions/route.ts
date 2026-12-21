import {revalidatePath} from "next/cache";
import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {getUserExcludedGenreIds, setUserExcludedGenres} from "@/features/recommendations/data/contentExclusions";
import {normalizeExclusionGenreIds} from "@/features/recommendations/data/recommendationExclusions";

type ExclusionsBody = {
    genreIds?: unknown;
};

export async function GET() {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    const genreIds = await getUserExcludedGenreIds(user.id);

    return NextResponse.json({genreIds});
}

export async function PUT(request: Request) {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    const body = (await request.json()) as ExclusionsBody;

    if (!Array.isArray(body.genreIds)) {
        return NextResponse.json({error: "Некоректні дані"}, {status: 400});
    }

    const genreIds = await setUserExcludedGenres(user.id, normalizeExclusionGenreIds(body.genreIds));

    revalidatePath("/recommendations");
    revalidatePath("/recommendations/anime");
    revalidatePath("/recommendations/manga");
    revalidatePath("/profile/settings");

    return NextResponse.json({success: true, genreIds});
}
