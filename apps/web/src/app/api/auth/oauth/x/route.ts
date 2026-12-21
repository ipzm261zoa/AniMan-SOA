import {NextResponse} from "next/server";
import {createCodeChallenge, getOAuthRedirectUri, getSafeNextPath, randomToken, setOAuthCookies} from "@/lib/oauth";

export async function GET(request: Request) {
    const clientId = process.env.X_CLIENT_ID;

    if (!clientId) {
        return NextResponse.json({error: "X_CLIENT_ID is not configured."}, {status: 500});
    }

    const requestUrl = new URL(request.url);
    const state = randomToken();
    const verifier = randomToken();
    const authorizeUrl = new URL("https://x.com/i/oauth2/authorize");

    authorizeUrl.searchParams.set("response_type", "code");
    authorizeUrl.searchParams.set("client_id", clientId);
    authorizeUrl.searchParams.set("redirect_uri", getOAuthRedirectUri("x"));
    authorizeUrl.searchParams.set("scope", "tweet.read users.read");
    authorizeUrl.searchParams.set("state", state);
    authorizeUrl.searchParams.set("code_challenge", createCodeChallenge(verifier));
    authorizeUrl.searchParams.set("code_challenge_method", "S256");

    const response = NextResponse.redirect(authorizeUrl);

    setOAuthCookies(response, "x", state, verifier, getSafeNextPath(requestUrl.searchParams.get("next")));

    return response;
}
