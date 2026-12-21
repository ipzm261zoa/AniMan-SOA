import crypto from "crypto";
import {NextResponse} from "next/server";
import {setSessionCookie} from "@/lib/auth";
import {deleteCloudinaryImage, uploadCloudinaryImageFromUrl} from "@/lib/helpers/cloudinary";
import {prisma} from "@/lib/prisma";

export type OAuthProvider = "google" | "x";

type OAuthProfile = {
    provider: OAuthProvider;
    providerAccountId: string;
    email: string | null;
    name: string;
    nickname: string;
    imageUrl: string | null;
};

const STATE_COOKIE_PREFIX = "AniMan_oauth_state";
const VERIFIER_COOKIE_PREFIX = "AniMan_oauth_verifier";
const NEXT_COOKIE_PREFIX = "AniMan_oauth_next";

function getBaseUrl() {
    const baseUrl = process.env.OAUTH_REDIRECT_BASE_URL;

    if (!baseUrl) {
        throw new Error("OAUTH_REDIRECT_BASE_URL must be set.");
    }

    return baseUrl.replace(/\/$/, "");
}

export function getOAuthRedirectUri(provider: OAuthProvider) {
    return `${getBaseUrl()}/api/auth/oauth/${provider}/callback`;
}

export function getSafeNextPath(nextPath: string | null) {
    if (!nextPath || !nextPath.startsWith("/") || nextPath.startsWith("//")) {
        return "/profile";
    }

    return nextPath;
}

export function randomToken() {
    return crypto.randomBytes(32).toString("base64url");
}

export function createCodeChallenge(verifier: string) {
    return crypto.createHash("sha256").update(verifier).digest("base64url");
}

export function setOAuthCookies(response: NextResponse, provider: OAuthProvider, state: string, verifier: string, nextPath: string) {
    const cookieOptions = {
        httpOnly: true,
        sameSite: "lax" as const,
        secure: process.env.NODE_ENV === "production",
        maxAge: 60 * 10,
        path: "/",
    };

    response.cookies.set(`${STATE_COOKIE_PREFIX}_${provider}`, state, cookieOptions);
    response.cookies.set(`${VERIFIER_COOKIE_PREFIX}_${provider}`, verifier, cookieOptions);
    response.cookies.set(`${NEXT_COOKIE_PREFIX}_${provider}`, nextPath, cookieOptions);
}

export function readOAuthCookies(request: Request, provider: OAuthProvider) {
    const cookie = request.headers.get("cookie") ?? "";
    const cookies = Object.fromEntries(cookie.split(";").map((part) => {
        const [name, ...value] = part.trim().split("=");

        return [name, decodeURIComponent(value.join("="))];
    }));

    return {
        state: cookies[`${STATE_COOKIE_PREFIX}_${provider}`] ?? "",
        verifier: cookies[`${VERIFIER_COOKIE_PREFIX}_${provider}`] ?? "",
        nextPath: getSafeNextPath(cookies[`${NEXT_COOKIE_PREFIX}_${provider}`] ?? null),
    };
}

export function clearOAuthCookies(response: NextResponse, provider: OAuthProvider) {
    response.cookies.set(`${STATE_COOKIE_PREFIX}_${provider}`, "", {maxAge: 0, path: "/"});
    response.cookies.set(`${VERIFIER_COOKIE_PREFIX}_${provider}`, "", {maxAge: 0, path: "/"});
    response.cookies.set(`${NEXT_COOKIE_PREFIX}_${provider}`, "", {maxAge: 0, path: "/"});
}

function normalizeEmail(email: string | null | undefined) {
    return email ? email.trim().toLowerCase() : null;
}

function normalizeNickname(value: string) {
    const normalized = value
        .trim()
        .replace(/^@/, "")
        .replace(/[.-]/g, "_")
        .replace(/[^a-zA-Z0-9_]/g, "")
        .slice(0, 10);

    return normalized.length >= 4 ? normalized : `user${normalized}`;
}

function getEmailNickname(email: string | null) {
    return email?.split("@")[0] ?? "";
}

function getPreferredNickname(profile: OAuthProfile, email: string | null) {
    if (profile.provider === "google") {
        return getEmailNickname(email) || profile.nickname || profile.name;
    }

    return profile.nickname || getEmailNickname(email) || profile.name;
}

async function createUniqueNickname(preferred: string) {
    const base = normalizeNickname(preferred || "user").slice(0, 10);

    for (let index = 0; index < 100; index += 1) {
        const suffix = index === 0 ? "" : String(index);
        const nickname = `${base.slice(0, 10 - suffix.length)}${suffix}`;
        const existingUser = await prisma.user.findUnique({
            where: {nickname},
            select: {id: true},
        });

        if (!existingUser) {
            return nickname;
        }
    }

    return `user${randomToken().slice(0, 6)}`;
}

async function importOAuthProfileImage(imageUrl: string | null) {
    try {
        const uploadedImage = await uploadCloudinaryImageFromUrl(imageUrl, "profile");

        return uploadedImage?.url ?? null;
    } catch (error) {
        console.error("Не вдалося імпортувати OAuth аватар у Cloudinary:", error);

        return null;
    }
}

export async function signInWithOAuthProfile(profile: OAuthProfile) {
    const email = normalizeEmail(profile.email);
    const existingAccount = await prisma.userOAuthAccount.findUnique({
        where: {
            provider_providerAccountId: {
                provider: profile.provider,
                providerAccountId: profile.providerAccountId,
            },
        },
        select: {
            user: {
                select: {
                    id: true,
                    roles: { select: { role: { select: { key: true } } } },
                    nickname: true,
                },
            },
        },
    });

    if (existingAccount) {
        return existingAccount.user;
    }

    const existingUser = email
        ? await prisma.user.findUnique({
            where: {email},
            select: {
                id: true,
                roles: { select: { role: { select: { key: true } } } },
                nickname: true,
            },
        })
        : null;

    if (existingUser) {
        await prisma.userOAuthAccount.create({
            data: {
                userId: existingUser.id,
                provider: profile.provider,
                providerAccountId: profile.providerAccountId,
                email,
            },
        });

        return existingUser;
    }

    const nickname = await createUniqueNickname(getPreferredNickname(profile, email));
    const imageUrl = await importOAuthProfileImage(profile.imageUrl);

    try {
        const user = await prisma.user.create({
            data: {
                nickname,
                email,
                imageUrl,
                password: null,
                oauthAccounts: {
                    create: {
                        provider: profile.provider,
                        providerAccountId: profile.providerAccountId,
                        email,
                    },
                },
            },
            select: {
                id: true,
                roles: { select: { role: { select: { key: true } } } },
                nickname: true,
            },
        });

        return user;
    } catch (error) {
        await deleteCloudinaryImage(imageUrl).catch((deleteError) => {
            console.error("Не вдалося видалити OAuth аватар після помилки створення користувача:", deleteError);
        });

        throw error;
    }
}

export function redirectWithSession(user: {id: string; roles: {role: {key: string}}[]}, nextPath: string) {
    const response = NextResponse.redirect(new URL(nextPath, getBaseUrl()));

    setSessionCookie(response, user.id, user.roles.map((entry) => entry.role.key));

    return response;
}
