import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { format } from "date-fns";

async function refreshWhoopToken(supabase: ReturnType<typeof createClient>, userId: string, refreshToken: string) {
  const res = await fetch("https://api.prod.whoop.com/oauth/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
      client_id: process.env.WHOOP_CLIENT_ID!,
      client_secret: process.env.WHOOP_CLIENT_SECRET!,
    }),
  });

  if (!res.ok) throw new Error("Failed to refresh WHOOP token");

  const tokens = await res.json();
  const expiresAt = new Date(Date.now() + tokens.expires_in * 1000).toISOString();

  await supabase.from("whoop_tokens").update({
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expires_at: expiresAt,
  }).eq("user_id", userId);

  return tokens.access_token as string;
}

async function whoopGet(url: string, token: string) {
  const res = await fetch(`https://api.prod.whoop.com/developer/v2${url}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`WHOOP API error: ${res.status}`);
  return res.json();
}

export async function POST() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const tokenRes = await supabase
    .from("whoop_tokens")
    .select("*")
    .eq("user_id", user.id)
    .single();

  if (!tokenRes.data) {
    return NextResponse.json({ error: "WHOOP not connected" }, { status: 400 });
  }

  let token = tokenRes.data.access_token;

  if (new Date(tokenRes.data.expires_at) < new Date()) {
    try {
      token = await refreshWhoopToken(supabase, user.id, tokenRes.data.refresh_token);
    } catch {
      return NextResponse.json({ error: "Token refresh failed — reconnect WHOOP" }, { status: 401 });
    }
  }

  try {
    const today = format(new Date(), "yyyy-MM-dd");

    const recoveryData = await whoopGet("/recovery?limit=1", token);
    const latestRecovery = recoveryData.records?.[0];

    const sleepData = await whoopGet("/activity/sleep?limit=1", token);
    const latestSleep = sleepData.records?.[0];

    const cycleData = await whoopGet("/cycle?limit=1", token);
    const latestCycle = cycleData.records?.[0];

    const stages = latestSleep?.score?.stage_summary;
    const sleepDurationHours = stages
      ? Math.round(((stages.total_light_sleep_time_milli + stages.total_slow_wave_sleep_time_milli + stages.total_rem_sleep_time_milli) / 3600000) * 10) / 10
      : null;

    const whoopEntry = {
      user_id: user.id,
      date: today,
      recovery_score: latestRecovery?.score?.recovery_score ?? null,
      hrv: latestRecovery?.score?.hrv_rmssd_milli ?? null,
      resting_heart_rate: latestRecovery?.score?.resting_heart_rate ?? null,
      sleep_performance: latestSleep?.score?.sleep_performance_percentage ?? null,
      sleep_duration_hours: sleepDurationHours,
      strain: latestCycle?.score?.strain ?? null,
    };

    const { error: saveError } = await supabase
      .from("whoop_data")
      .upsert(whoopEntry, { onConflict: "user_id,date" });

    if (saveError) {
      console.error("WHOOP data save failed:", saveError);
      return NextResponse.json({ error: saveError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, data: whoopEntry });
  } catch (err: unknown) {
    console.error("WHOOP sync error:", err);
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
