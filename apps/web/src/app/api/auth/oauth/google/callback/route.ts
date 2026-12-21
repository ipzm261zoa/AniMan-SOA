import {NextResponse} from "next/server";
import {
    clearOAuthCookies,
    getOAuthRedirectUri,
    readOAuthCookies,
    redirectWithSession,
    signInWithOAuthProfile,
} from "@/lib/oauth";

type GoogleTokenResponse = {
    access_token?: string;
    error?: string;
};

type GoogleProfileResponse = {
    sub?: string;
    email?: string;
    name?: string;
    picture?: string;
};

export async function GET(request: Request) {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
        return NextResponse.json({error: "Google OAuth is not configured."}, {status: 500});
    }

    const requestUrl = new URL(request.url);
    const code = requestUrl.searchParams.get("code");
    const state = requestUrl.searchParams.get("state");
    const cookies = readOAuthCookies(request, "google");

    if (!code || !state || state !== cookies.state || !cookies.verifier) {
        return NextResponse.redirect(new URL("/auth/login?error=oauth", request.url));
    }

    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: {"Content-Type": "application/x-www-form-urlencoded"},
        body: new URLSearchParams({
            client_id: clientId,
            client_secret: clientSecret,
            code,
            code_verifier: cookies.verifier,
            grant_type: "authorization_code",
            redirect_uri: getOAuthRedirectUri("google"),
        }),
    });
    const tokenData = (await tokenResponse.json()) as GoogleTokenResponse;

    if (!tokenResponse.ok || !tokenData.access_token) {
        return NextResponse.redirect(new URL("/auth/login?error=oauth", request.url));
    }

    const profileResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
        headers: {
            Authorization: `Bearer ${tokenData.access_token}`,
        },
    });
    const profile = (await profileResponse.json()) as GoogleProfileResponse;

    if (!profileResponse.ok || !profile.sub) {
        return NextResponse.redirect(new URL("/auth/login?error=oauth", request.url));
    }

    const user = await signInWithOAuthProfile({
        provider: "google",
        providerAccountId: profile.sub,
        email: profile.email ?? null,
        name: profile.name ?? profile.email ?? "Google user",
        nickname: profile.name ?? profile.email ?? "google",
        imageUrl: profile.picture ?? null,
    });
    const response = redirectWithSession(user, cookies.nextPath);

    clearOAuthCookies(response, "google");

    return response;
}
