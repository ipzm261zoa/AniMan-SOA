import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {can} from "@/features/auth/helpers/permissions";
import {parseContentSuggestionTargetType} from "@/lib/content-suggestions/fields";
import {createContentSuggestion, reviewContentSuggestion} from "@/lib/data/contentSuggestions";

type CreateBody = {
    field?: unknown;
    newValue?: unknown;
    reason?: unknown;
    targetId?: unknown;
    targetType?: unknown;
};

type ReviewBody = {
    action?: unknown;
    id?: unknown;
    reviewComment?: unknown;
};

export async function POST(request: Request) {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    const body = (await request.json()) as CreateBody;
    const targetType = parseContentSuggestionTargetType(body.targetType);
    const targetId = Number(body.targetId);
    const field = typeof body.field === "string" ? body.field.trim() : "";

    if (!targetType || !field) {
        return NextResponse.json({error: "Неправильні дані пропозиції"}, {status: 400});
    }

    const result = await createContentSuggestion({
        createdById: user.id,
        field,
        newValue: body.newValue,
        reason: body.reason,
        targetId,
        targetType,
    });

    if (result.error) {
        return NextResponse.json({error: result.error}, {status: 400});
    }

    return NextResponse.json({
        success: true,
        suggestion: result.suggestion,
        titleConflicts: result.titleConflicts ?? [],
    });
}

export async function PATCH(request: Request) {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    if (!can(user.capabilities, "suggestions.moderate")) {
        return NextResponse.json({error: "Недостатньо прав"}, {status: 403});
    }

    const body = (await request.json()) as ReviewBody;
    const id = Number(body.id);
    const action = body.action === "approve" || body.action === "reject" ? body.action : null;

    if (!Number.isInteger(id) || id <= 0 || !action) {
        return NextResponse.json({error: "Неправильна дія"}, {status: 400});
    }

    const result = await reviewContentSuggestion({
        action,
        id,
        reviewComment: body.reviewComment,
        reviewedById: user.id,
    });

    if (result.error) {
        return NextResponse.json({error: result.error}, {status: result.status ?? 400});
    }

    return NextResponse.json({success: true});
}
