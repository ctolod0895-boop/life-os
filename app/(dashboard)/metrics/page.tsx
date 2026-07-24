"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { format, subDays, parseISO } from "date-fns";
import {
  LineChart, Line, BarChart, Bar,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from "recharts";
import type { BodyMetrics, WhoopData } from "@/types";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="text-xs font-bold text-muted uppercase tracking-wider mb-3">{title}</h2>
      {children}
    </div>
  );
}

function Field({
  label, value, unit = "", onChange,
}: {
  label: string;
  value: number | null;
  unit?: string;
  onChange: (v: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  return (
    <div className="flex items-center justify-between py-3 border-b border-subtle last:border-0">
      <span className="text-sm text-muted font-medium">{label}</span>
      {editing ? (
        <div className="flex items-center gap-2">
          <input
            type="number"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => {
              if (draft) onChange(parseFloat(draft));
              setEditing(false);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                if (draft) onChange(parseFloat(draft));
                setEditing(false);
              }
              if (e.key === "Escape") setEditing(false);
            }}
            autoFocus
            className="w-24 bg-background border border-accent rounded-lg px-2 py-1 text-white text-sm text-right outline-none"
          />
          <span className="text-muted text-xs">{unit}</span>
        </div>
      ) : (
        <button
          onClick={() => { setDraft(value?.toString() ?? ""); setEditing(true); }}
          className="text-sm font-bold text-white"
        >
          {value !== null ? `${value}${unit ? " " + unit : ""}` : "—  "}
        </button>
      )}
    </div>
  );
}

function RatingRow({
  label, value, onChange,
}: {
  label: string;
  value: number | null;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center justify-between py-3 border-b border-subtle last:border-0">
      <span className="text-sm text-muted font-medium">{label}</span>
      <div className="flex gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            onClick={() => onChange(n)}
            className={`w-8 h-8 rounded-lg text-sm font-bold transition-colors ${
              value === n ? "bg-accent text-black" : "bg-surface-2 text-muted"
            }`}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-surface border border-subtle rounded-lg px-3 py-2 text-xs">
      <p className="text-muted mb-1">{label}</p>
      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
      {payload.map((p: any) => (
        <p key={p.dataKey} style={{ color: p.color }} className="font-bold">
          {p.value}
        </p>
      ))}
    </div>
  );
};

export default function MetricsPage() {
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState("");
  const today = format(new Date(), "yyyy-MM-dd");

  const [todayMetrics, setTodayMetrics] = useState<Partial<BodyMetrics>>({});
  const [whoop, setWhoop] = useState<WhoopData | null>(null);
  const [history, setHistory] = useState<BodyMetrics[]>([]);
  const [saving, setSaving] = useState(false);
  const [chartRange, setChartRange] = useState<7 | 30>(7);

  const supabase = createClient();

  const fetchData = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setUserId(user.id);

    const since = format(subDays(new Date(), 30), "yyyy-MM-dd");
    const [mRes, wRes, hRes] = await Promise.all([
      supabase.from("body_metrics").select("*").eq("user_id", user.id).eq("date", today).maybeSingle(),
      supabase.from("whoop_data").select("*").eq("user_id", user.id).eq("date", today).maybeSingle(),
      supabase
        .from("body_metrics")
        .select("*")
        .eq("user_id", user.id)
        .gte("date", since)
        .order("date"),
    ]);

    if (mRes.data) setTodayMetrics(mRes.data);
    if (wRes.data) setWhoop(wRes.data);
    setHistory(hRes.data ?? []);
    setLoading(false);
  }, [today]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const saveField = async (key: string, value: number) => {
    setSaving(true);
    const updated = { ...todayMetrics, [key]: value } as Partial<BodyMetrics>;
    setTodayMetrics(updated);

    await supabase.from("body_metrics").upsert(
      { user_id: userId, date: today, ...updated },
      { onConflict: "user_id,date" }
    );

    setHistory((prev) => {
      const idx = prev.findIndex((h) => h.date === today);
      const newEntry = { ...updated, date: today, user_id: userId } as BodyMetrics;
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = newEntry;
        return copy;
      }
      return [...prev, newEntry].sort((a, b) => a.date.localeCompare(b.date));
    });

    setSaving(false);
  };

  const chartData = history.slice(-(chartRange)).map((m) => ({
    date: format(parseISO(m.date), "M/d"),
    weight: m.weight_lbs,
    protein: m.protein_g,
    calories: m.calories,
  }));

  const avg7Weight = (() => {
    const recent = history.slice(-7).filter((h) => h.weight_lbs !== null);
    if (!recent.length) return null;
    return (recent.reduce((s, h) => s + (h.weight_lbs ?? 0), 0) / recent.length).toFixed(1);
  })();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="px-4 pt-4 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-black text-white">Metrics</h1>
        {saving && <span className="text-xs text-muted">Saving…</span>}
      </div>

      {/* WHOOP Section */}
      {whoop ? (
        <Section title="WHOOP Today">
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: "Recovery", value: whoop.recovery_score, unit: "%", color: whoop.recovery_score && whoop.recovery_score >= 67 ? "text-accent" : whoop.recovery_score && whoop.recovery_score >= 34 ? "text-warn" : "text-danger" },
              { label: "HRV", value: whoop.hrv ? Math.round(whoop.hrv) : null, unit: "ms", color: "text-white" },
              { label: "RHR", value: whoop.resting_heart_rate, unit: "bpm", color: "text-white" },
              { label: "Sleep", value: whoop.sleep_performance, unit: "%", color: "text-white" },
              { label: "Sleep Hrs", value: whoop.sleep_duration_hours, unit: "h", color: "text-white" },
              { label: "Strain", value: whoop.strain, unit: "", color: "text-white" },
            ].map(({ label, value, unit, color }) => (
              <div key={label} className="bg-surface border border-subtle rounded-xl p-3">
                <p className="text-[10px] text-muted uppercase tracking-wider mb-1">{label}</p>
                <p className={`text-xl font-black ${color}`}>
                  {value !== null && value !== undefined ? `${value}${unit}` : "—"}
                </p>
              </div>
            ))}
          </div>
        </Section>
      ) : (
        <div className="bg-surface border border-subtle rounded-xl p-4 flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-white">WHOOP not connected</p>
            <p className="text-xs text-muted mt-0.5">Connect to see recovery data</p>
          </div>
          <a
            href="/settings"
            className="bg-accent text-black text-xs font-bold px-3 py-1.5 rounded-lg"
          >
            Connect
          </a>
        </div>
      )}

      {/* Body Metrics */}
      <Section title="Body">
        <div className="bg-surface border border-subtle rounded-2xl px-4">
          <Field
            label="Weight"
            value={todayMetrics.weight_lbs ?? null}
            unit="lbs"
            onChange={(v) => saveField("weight_lbs", v)}
          />
          <Field
            label="Calories"
            value={todayMetrics.calories ?? null}
            unit="kcal"
            onChange={(v) => saveField("calories", v)}
          />
          <Field
            label="Protein"
            value={todayMetrics.protein_g ?? null}
            unit="g"
            onChange={(v) => saveField("protein_g", v)}
          />
          <Field
            label="Carbs"
            value={todayMetrics.carbs_g ?? null}
            unit="g"
            onChange={(v) => saveField("carbs_g", v)}
          />
          <Field
            label="Fat"
            value={todayMetrics.fat_g ?? null}
            unit="g"
            onChange={(v) => saveField("fat_g", v)}
          />
        </div>
      </Section>

      {/* Subjective */}
      <Section title="How Are You Feeling?">
        <div className="bg-surface border border-subtle rounded-2xl px-4">
          <RatingRow
            label="Energy"
            value={todayMetrics.energy_level ?? null}
            onChange={(v) => saveField("energy_level", v)}
          />
          <RatingRow
            label="Mood"
            value={todayMetrics.mood ?? null}
            onChange={(v) => saveField("mood", v)}
          />
          <RatingRow
            label="Stress"
            value={todayMetrics.stress_level ?? null}
            onChange={(v) => saveField("stress_level", v)}
          />
          <RatingRow
            label="Sleep Quality"
            value={todayMetrics.sleep_quality ?? null}
            onChange={(v) => saveField("sleep_quality", v)}
          />
        </div>
      </Section>

      {/* Charts */}
      <Section title="Trends">
        <div className="flex gap-2 mb-4">
          {([7, 30] as const).map((n) => (
            <button
              key={n}
              onClick={() => setChartRange(n)}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                chartRange === n
                  ? "bg-accent text-black"
                  : "bg-surface border border-subtle text-muted"
              }`}
            >
              {n}d
            </button>
          ))}
          {avg7Weight && (
            <div className="ml-auto flex items-center gap-2">
              <span className="text-xs text-muted">7d avg:</span>
              <span className="text-sm font-bold text-accent">{avg7Weight} lbs</span>
            </div>
          )}
        </div>

        {chartData.length < 2 ? (
          <div className="bg-surface border border-subtle rounded-xl p-8 text-center text-muted text-sm">
            Log a few days of data to see trends
          </div>
        ) : (
          <div className="space-y-4">
            {/* Weight Chart */}
            <div className="bg-surface border border-subtle rounded-2xl p-4">
              <p className="text-xs text-muted font-medium mb-3">Weight (lbs)</p>
              <ResponsiveContainer width="100%" height={100}>
                <LineChart data={chartData} margin={{ left: -20, right: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e1e1e" vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: "#666", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#666", fontSize: 10 }} axisLine={false} tickLine={false} domain={["dataMin - 2", "dataMax + 2"]} />
                  <Tooltip content={<CustomTooltip />} />
                  <Line type="monotone" dataKey="weight" stroke="#00ff87" strokeWidth={2} dot={false} connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Protein Chart */}
            <div className="bg-surface border border-subtle rounded-2xl p-4">
              <p className="text-xs text-muted font-medium mb-3">Protein (g)</p>
              <ResponsiveContainer width="100%" height={100}>
                <BarChart data={chartData} margin={{ left: -20, right: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e1e1e" vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: "#666", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#666", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="protein" fill="#00ff87" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Calories Chart */}
            <div className="bg-surface border border-subtle rounded-2xl p-4">
              <p className="text-xs text-muted font-medium mb-3">Calories (kcal)</p>
              <ResponsiveContainer width="100%" height={100}>
                <LineChart data={chartData} margin={{ left: -20, right: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e1e1e" vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: "#666", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#666", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Line type="monotone" dataKey="calories" stroke="#ffd700" strokeWidth={2} dot={false} connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </Section>
    </div>
  );
}
