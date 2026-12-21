import {NextResponse} from "next/server";
import {
    clearOAuthCookies,
    getOAuthRedirectUri,
    readOAuthCookies,
    redirectWithSession,
    signInWithOAuthProfile,
} from "@/lib/oauth";

type XTokenResponse = {
    access_token?: string;
    error?: string;
};

type XProfileResponse = {
    data?: {
        id?: string;
        name?: string;
        username?: string;
        profile_image_url?: string;
    };
};

function createBasicAuthHeader(clientId: string, clientSecret: string) {
    return `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`;
}

export async function GET(request: Request) {
    const clientId = process.env.X_CLIENT_ID;
    const clientSecret = process.env.X_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
        return NextResponse.json({error: "X OAuth is not configured."}, {status: 500});
    }

    const requestUrl = new URL(request.url);
    const code = requestUrl.searchParams.get("code");
    const state = requestUrl.searchParams.get("state");
    const cookies = readOAuthCookies(request, "x");

    if (!code || !state || state !== cookies.state || !cookies.verifier) {
        return NextResponse.redirect(new URL("/auth/login?error=oauth", request.url));
    }

    const tokenResponse = await fetch("https://api.x.com/2/oauth2/token", {
        method: "POST",
        headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Authorization: createBasicAuthHeader(clientId, clientSecret),
        },
        body: new URLSearchParams({
            code,
            code_verifier: cookies.verifier,
            grant_type: "authorization_code",
            redirect_uri: getOAuthRedirectUri("x"),
        }),
    });
    const tokenData = (await tokenResponse.json()) as XTokenResponse;

    if (!tokenResponse.ok || !tokenData.access_token) {
        return NextResponse.redirect(new URL("/auth/login?error=oauth", request.url));
    }

    const profileResponse = await fetch("https://api.x.com/2/users/me?user.fields=profile_image_url", {
        headers: {
            Authorization: `Bearer ${tokenData.access_token}`,
        },
    });
    const profile = (await profileResponse.json()) as XProfileResponse;
    const xUser = profile.data;

    if (!profileResponse.ok || !xUser?.id || !xUser.username) {
        return NextResponse.redirect(new URL("/auth/login?error=oauth", request.url));
    }

    const user = await signInWithOAuthProfile({
        provider: "x",
        providerAccountId: xUser.id,
        email: null,
        name: xUser.name ?? xUser.username,
        nickname: xUser.username,
        imageUrl: xUser.profile_image_url ?? null,
    });
    const response = redirectWithSession(user, cookies.nextPath);

    clearOAuthCookies(response, "x");

    return response;
}
