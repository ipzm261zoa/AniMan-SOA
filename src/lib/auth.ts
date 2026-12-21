import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getCapabilities } from "@/features/auth/helpers/permissions";

const SESSION_COOKIE = "AniMan_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

type SessionPayload = {
    userId: string;
    roles: string[];
    expiresAt: number;
};

function getAuthSecret() {
    const secret = process.env.AUTH_SECRET;

    if (!secret || secret.length < 32) {
        throw new Error("AUTH_SECRET must be set and contain at least 32 characters.");
    }

    return secret;
}

function base64UrlEncode(value: string) {
    return Buffer.from(value).toString("base64url");
}

function base64UrlDecode(value: string) {
    return Buffer.from(value, "base64url").toString("utf8");
}

function sign(value: string) {
    return crypto
        .createHmac("sha256", getAuthSecret())
        .update(value)
        .digest("base64url");
}

export function hashPassword(password: string) {
    const salt = crypto.randomBytes(16).toString("base64url");
    const hash = crypto.scryptSync(password, salt, 64).toString("base64url");

    return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, storedPassword: string) {
    const [algorithm, salt, storedHash] = storedPassword.split("$");

    if (algorithm !== "scrypt" || !salt || !storedHash) {
        return false;
    }

    const hash = crypto.scryptSync(password, salt, 64);
    const stored = Buffer.from(storedHash, "base64url");

    return hash.length === stored.length && crypto.timingSafeEqual(hash, stored);
}

export function createSessionToken(userId: string, roles: string[]) {
    const payload: SessionPayload = {
        userId,
        roles,
        expiresAt: Date.now() + SESSION_TTL_SECONDS * 1000,
    };
    const encodedPayload = base64UrlEncode(JSON.stringify(payload));
    const signature = sign(encodedPayload);

    return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
    const [encodedPayload, signature] = token.split(".");

    if (!encodedPayload || !signature || sign(encodedPayload) !== signature) {
        return null;
    }

    try {
        const payload = JSON.parse(base64UrlDecode(encodedPayload)) as SessionPayload;

        if (!payload.userId || payload.expiresAt < Date.now()) {
            return null;
        }

        return payload;
    } catch {
        return null;
    }
}

export function setSessionCookie(response: Response, userId: string, roles: string[]) {
    const token = createSessionToken(userId, roles);
    const nextResponse = response as Response & {
        cookies: {
            set: (name: string, value: string, options: Record<string, unknown>) => void;
        };
    };

    nextResponse.cookies.set(SESSION_COOKIE, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: SESSION_TTL_SECONDS,
        path: "/",
    });
}

export function clearSessionCookie(response: Response) {
    const nextResponse = response as Response & {
        cookies: {
            set: (name: string, value: string, options: Record<string, unknown>) => void;
        };
    };

    nextResponse.cookies.set(SESSION_COOKIE, "", {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 0,
        path: "/",
    });
}

export async function getCurrentUser() {
    const token = (await cookies()).get(SESSION_COOKIE)?.value;

    if (!token) {
        return null;
    }

    const session = verifySessionToken(token);

    if (!session) {
        return null;
    }

    const user = await prisma.user.findUnique({
        where: { id: session.userId },
        select: {
            id: true,
            nickname: true,
            email: true,
            imageUrl: true,
            roles: { select: { role: { select: { key: true } } } },
        },
    });

    if (!user) {
        return null;
    }

    const roles = user.roles.map((entry) => entry.role.key);
    const role = roles.includes("admin") ? "admin" : roles.includes("moderator") ? "moderator" : "user";

    return {
        id: user.id,
        nickname: user.nickname,
        email: user.email,
        imageUrl: user.imageUrl,
        roles,
        role,
        capabilities: getCapabilities(roles),
    };
}
