import {NextResponse} from "next/server";
import {createCodeChallenge, getOAuthRedirectUri, getSafeNextPath, randomToken, setOAuthCookies} from "@/lib/oauth";

export async function GET(request: Request) {
    const clientId = process.env.GOOGLE_CLIENT_ID;

    if (!clientId) {
        return NextResponse.json({error: "GOOGLE_CLIENT_ID is not configured."}, {status: 500});
    }

    const requestUrl = new URL(request.url);
    const state = randomToken();
    const verifier = randomToken();
    const redirectUri = getOAuthRedirectUri("google");
    const authorizeUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");

    authorizeUrl.searchParams.set("client_id", clientId);
    authorizeUrl.searchParams.set("redirect_uri", redirectUri);
    authorizeUrl.searchParams.set("response_type", "code");
    authorizeUrl.searchParams.set("scope", "openid email profile");
    authorizeUrl.searchParams.set("state", state);
    authorizeUrl.searchParams.set("code_challenge", createCodeChallenge(verifier));
    authorizeUrl.searchParams.set("code_challenge_method", "S256");
    authorizeUrl.searchParams.set("prompt", "select_account");

    const response = NextResponse.redirect(authorizeUrl);

    setOAuthCookies(response, "google", state, verifier, getSafeNextPath(requestUrl.searchParams.get("next")));

    return response;
}
