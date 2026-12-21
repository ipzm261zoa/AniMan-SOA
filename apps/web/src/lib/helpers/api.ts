import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {Capability, can} from "@/features/auth/helpers/permissions";

export type UniqueTitleWhereInput = {
    titleUa?: { equals: string };
    titleRomaji?: { equals: string };
    titleEn?: { equals: string };
    titleJp?: { equals: string };
};

export async function requireCapability(capability: Capability) {
    const user = await getCurrentUser();

    if (!can(user?.capabilities, capability)) {
        return NextResponse.json({error: 'Недоступно'}, {status: 403});
    }

    return null;
}

export function buildUniqueTitleOrConditions(obj: { titleUa?: unknown; titleRomaji?: unknown; titleEn?: unknown; titleJp?: unknown; }) {
    const orConditions: UniqueTitleWhereInput[] = [];

    if (typeof obj.titleUa === "string" && obj.titleUa.trim()) {
        orConditions.push({titleUa: {equals: obj.titleUa.trim()}});
    }
    if (typeof obj.titleRomaji === "string" && obj.titleRomaji.trim()) {
        orConditions.push({titleRomaji: {equals: obj.titleRomaji.trim()}});
    }
    if (typeof obj.titleJp === "string" && obj.titleJp.trim()) {
        orConditions.push({titleJp: {equals: obj.titleJp.trim()}});
    }
    if (typeof obj.titleEn === "string" && obj.titleEn.trim()) {
        orConditions.push({titleEn: {equals: obj.titleEn.trim()}});
    }

    return orConditions;
}

export function toNullableString(value: string | undefined | null): string | null {
    if (typeof value !== 'string' || value.trim() === '') return null;
    return value;
}

export function toNullableInt(value: unknown): number | null {
    if (value === null || value === undefined) return null;

    if (typeof value === "string") {
        const trimmedValue = value.trim();
        if (!trimmedValue || trimmedValue === "?") return null;

        const number = Number(trimmedValue);
        return Number.isInteger(number) ? number : null;
    }

    if (typeof value === "number") {
        return Number.isInteger(value) ? value : null;
    }

    return null;
}

export function isValidateOnlyRequest(request: Request) {
    return new URL(request.url).searchParams.get('validateOnly') === 'true';
}

export function getCloudinaryPublicId(imageUrl: string): string | null {
    try {
        const url = new URL(imageUrl);
        const parts = url.pathname.split('/');

        const uploadIndex = parts.indexOf('upload');
        if (uploadIndex === -1) return null;

        const publicIdParts = parts.slice(uploadIndex + 1);

        if (/^v\d+$/.test(publicIdParts[0])) {
            publicIdParts.shift();
        }

        const publicIdWithExtension = publicIdParts.join('/');
        return publicIdWithExtension.replace(/\.[^/.]+$/, '');
    } catch {
        return null;
    }
}

