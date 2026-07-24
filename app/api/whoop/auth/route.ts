import { NextResponse } from "next/server";

export async function GET() {
  const clientId = process.env.WHOOP_CLIENT_ID;
  const redirectUri = process.env.WHOOP_REDIRECT_URI;

  if (!clientId || !redirectUri) {
    return NextResponse.json({ error: "WHOOP not configured" }, { status: 500 });
  }

  const state = crypto.randomUUID();
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: "offline read:recovery read:cycles read:sleep read:workout read:body_measurement",
    response_type: "code",
    state,
  });

  const authUrl = `https://api.prod.whoop.com/oauth/oauth2/auth?${params.toString()}`;

  const response = NextResponse.redirect(authUrl);
  // Store state in cookie for CSRF validation
  response.cookies.set("whoop_oauth_state", state, { httpOnly: true, maxAge: 600, path: "/" });
  return response;
}
