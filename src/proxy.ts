import {NextRequest, NextResponse} from "next/server";
import {getCapabilities, can, type Capability} from "@/features/auth/helpers/permissions";

const SESSION_COOKIE = "AniMan_session";

type SessionPayload = {
    userId: string;
    roles?: string[];
    expiresAt: number;
};

const protectedRoutes = [
    "/profile",
    "/profile/settings",
];

const adminRoutes = [
    "/anime/create",
    "/manga/create",
    "/character/create",
    "/people/create",
];

const protectedPrefixes: string[] = [];

const adminPrefixes = [
    "/admin",
    "/anime/update",
    "/manga/update",
    "/character/update",
    "/people/update",
];

const authRoutes = [
    "/auth/login",
    "/auth/register",
];

function isProtectedRoute(pathname: string) {
    return protectedRoutes.includes(pathname) || protectedPrefixes.some((prefix) => pathname.startsWith(prefix));
}

function isAdminRoute(pathname: string) {
    return adminRoutes.includes(pathname) || adminPrefixes.some((prefix) => pathname.startsWith(prefix));
}

function isAuthRoute(pathname: string) {
    return authRoutes.includes(pathname);
}

function requiredCapability(pathname: string): Capability {
    if (pathname.startsWith("/admin/content-suggestions")) return "suggestions.moderate";
    if (pathname.startsWith("/admin/announcements")) return "announcements.manage";
    if (pathname.startsWith("/admin/media-quality")) return "media.audit";
    if (pathname.includes("/update")) return "content.edit";
    if (pathname.includes("/create")) return "content.create";

    return "media.audit";
}

function base64UrlToBytes(value: string) {
    const base64 = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
    const binary = atob(base64);

    return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function bytesToBase64Url(bytes: ArrayBuffer) {
    const binary = String.fromCharCode(...new Uint8Array(bytes));

    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function getAuthSecret() {
    const secret = process.env.AUTH_SECRET;

    if (!secret || secret.length < 32) {
        return null;
    }

    return secret;
}

async function sign(value: string) {
    const secret = getAuthSecret();

    if (!secret) {
        return null;
    }

    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
        "raw",
        encoder.encode(secret),
        {name: "HMAC", hash: "SHA-256"},
        false,
        ["sign"],
    );
    const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(value));

    return bytesToBase64Url(signature);
}

async function verifySessionToken(token: string): Promise<SessionPayload | null> {
    const [encodedPayload, signature] = token.split(".");

    if (!encodedPayload || !signature) {
        return null;
    }

    const expectedSignature = await sign(encodedPayload);

    if (!expectedSignature || expectedSignature !== signature) {
        return null;
    }

    try {
        const payload = JSON.parse(new TextDecoder().decode(base64UrlToBytes(encodedPayload))) as SessionPayload;

        if (!payload.userId || payload.expiresAt < Date.now()) {
            return null;
        }

        return payload;
    } catch {
        return null;
    }
}

export async function proxy(request: NextRequest) {
    const {pathname} = request.nextUrl;

    if (!isProtectedRoute(pathname) && !isAdminRoute(pathname) && !isAuthRoute(pathname)) {
        return NextResponse.next();
    }

    const token = request.cookies.get(SESSION_COOKIE)?.value;
    const session = token ? await verifySessionToken(token) : null;

    if (!session && (isProtectedRoute(pathname) || isAdminRoute(pathname))) {
        const loginUrl = new URL("/auth/login", request.url);
        loginUrl.searchParams.set("next", pathname);

        return NextResponse.redirect(loginUrl);
    }

    if (session && isAdminRoute(pathname)) {
        const capabilities = getCapabilities(session.roles ?? []);

        if (!can(capabilities, requiredCapability(pathname))) {
            return NextResponse.redirect(new URL("/", request.url));
        }
    }

    if (session && isAuthRoute(pathname)) {
        return NextResponse.redirect(new URL("/profile", request.url));
    }

    return NextResponse.next();
}

export const config = {
    matcher: [
        "/profile",
        "/profile/settings",
        "/auth/login",
        "/auth/register",
        "/admin/:path*",
        "/anime/create",
        "/anime/update/:path*",
        "/manga/create",
        "/manga/update/:path*",
        "/character/create",
        "/character/update/:path*",
        "/people/create",
        "/people/update/:path*",
    ],
};
