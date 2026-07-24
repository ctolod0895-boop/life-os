import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const storedState = request.cookies.get("whoop_oauth_state")?.value;

  if (!code) {
    return NextResponse.redirect(new URL("/settings?whoop=error", request.url));
  }

  // Validate state
  if (state && storedState && state !== storedState) {
    return NextResponse.redirect(new URL("/settings?whoop=error", request.url));
  }

  try {
    // Exchange code for tokens
    const tokenRes = await fetch("https://api.prod.whoop.com/oauth/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: process.env.WHOOP_REDIRECT_URI!,
        client_id: process.env.WHOOP_CLIENT_ID!,
        client_secret: process.env.WHOOP_CLIENT_SECRET!,
      }),
    });

    if (!tokenRes.ok) {
      console.error("WHOOP token error:", await tokenRes.text());
      return NextResponse.redirect(new URL("/settings?whoop=error", request.url));
    }

    const tokens = await tokenRes.json();

    if (!tokens.access_token || !tokens.refresh_token) {
      console.error("WHOOP token response missing fields. Keys received:", Object.keys(tokens));
      return NextResponse.redirect(new URL("/settings?whoop=error", request.url));
    }

    const expiresAt = new Date(Date.now() + tokens.expires_in * 1000).toISOString();

    const supabase = createClient();
    const { data: { user }, error: userError } = await supabase.auth.getUser();

    if (userError || !user) {
      console.error("WHOOP callback: no authenticated user.", userError);
      return NextResponse.redirect(new URL("/login", request.url));
    }

    // Store tokens — and actually check whether the write succeeded
    const { error: upsertError } = await supabase.from("whoop_tokens").upsert(
      {
        user_id: user.id,
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        expires_at: expiresAt,
      },
      { onConflict: "user_id" }
    );

    if (upsertError) {
      console.error("WHOOP token save FAILED:", upsertError);
      return NextResponse.redirect(new URL("/settings?whoop=error", request.url));
    }

    const response = NextResponse.redirect(new URL("/settings?whoop=connected", request.url));
    response.cookies.delete("whoop_oauth_state");
    return response;
  } catch (err) {
    console.error("WHOOP callback error:", err);
    return NextResponse.redirect(new URL("/settings?whoop=error", request.url));
  }
}
