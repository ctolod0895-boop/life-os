"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { format, isToday, isBefore, startOfDay } from "date-fns";
import {
  Check,
  X,
  Plus,
  Zap,
  Brain,
  Heart,
  TrendingDown,
  Scale,
  Settings,
} from "lucide-react";
import Link from "next/link";
import type { BodyMetrics, WhoopData, HabitWithCompletion, Todo } from "@/types";

const PROTEIN_GOAL = 190;
const CALORIE_GOAL = 2500;

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning, sir.";
  if (h < 17) return "Good afternoon, sir.";
  if (h < 22) return "Good evening, sir.";
  return "Still up, sir?";
}

function getStatusLine() {
  const h = new Date().getHours();
  if (h < 12) return "All systems online — your day's mapped and waiting.";
  if (h < 17) return "Still with you. The numbers are holding; keep the pace.";
  if (h < 22) return "Shall we close the day out properly?";
  return "I'll keep everything running while you rest.";
}

function MetricTile({
  label,
  value,
  max = 5,
  Icon,
  color = "text-accent",
  onClick,
  suffix = "",
}: {
  label: string;
  value: number | null;
  max?: number;
  Icon: React.ElementType;
  color?: string;
  onClick?: () => void;
  suffix?: string;
}) {
  return (
    <button
      onClick={onClick}
      className="bg-surface border border-subtle rounded-xl p-3 flex-1 min-w-0 text-left active:opacity-60 transition-opacity"
    >
      <div className="flex items-center gap-1.5 mb-2">
        <Icon size={11} className="text-muted" />
        <span className="text-[10px] text-muted uppercase tracking-wider font-medium">
          {label}
        </span>
      </div>
      <div className={`text-2xl font-black ${value !== null ? "text-white" : "text-muted"}`}>
        {value !== null ? `${value}${suffix}` : "—"}
      </div>
      {max === 5 && value !== null && (
        <div className="flex gap-0.5 mt-1.5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className={`h-0.5 flex-1 rounded-full transition-colors ${i <= value ? color.replace("text-", "bg-") : "bg-[#1e1e1e]"}`}
            />
          ))}
        </div>
      )}
      {max > 5 && value !== null && (
        <div className="h-0.5 bg-[#1e1e1e] rounded-full mt-1.5">
          <div
            className={`h-full rounded-full ${color.replace("text-", "bg-")}`}
            style={{ width: `${(value / max) * 100}%` }}
          />
        </div>
      )}
    </button>
  );
}

function ProgressBar({
  current,
  goal,
  label,
  unit = "g",
  isProtein = false,
}: {
  current: number | null;
  goal: number;
  label: string;
  unit?: string;
  isProtein?: boolean;
}) {
  const val = current ?? 0;
  const pct = Math.min((val / goal) * 100, 100);
  let barClass = "bg-accent";
  if (isProtein) {
    if (val < 170) barClass = "bg-danger";
    else if (val < 190) barClass = "bg-warn";
    else barClass = "bg-accent";
  }

  return (
    <div className="space-y-1.5">
      <div className="flex justify-between items-center">
        <span className="text-xs text-muted font-medium">{label}</span>
        <span className="text-xs font-bold text-white">
          {val}
          {unit} / {goal}
          {unit}
        </span>
      </div>
      <div className="h-1.5 bg-[#1e1e1e] rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barClass}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function RatingSheet({
  label,
  current,
  onSelect,
  onClose,
}: {
  label: string;
  current: number | null;
  onSelect: (v: number) => void;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 bg-black/70 flex items-end z-50"
      onClick={onClose}
    >
      <div
        className="w-full max-w-app mx-auto bg-surface border-t border-subtle p-6 rounded-t-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-base font-bold text-white mb-1 capitalize">
          {label.replace(/_/g, " ")}
        </h3>
        <p className="text-xs text-muted mb-5">1 = Low, 5 = High</p>
        <div className="flex gap-3 justify-center">
          {[1, 2, 3, 4, 5].map((v) => (
            <button
              key={v}
              onClick={() => { onSelect(v); onClose(); }}
              className={`w-12 h-12 rounded-xl text-lg font-black transition-all ${
                current === v
                  ? "bg-accent text-black scale-110"
                  : "bg-surface-2 text-white hover:bg-[#222]"
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function NumberSheet({
  label,
  unit,
  current,
  onSave,
  onClose,
}: {
  label: string;
  unit: string;
  current: number | null;
  onSave: (v: number) => void;
  onClose: () => void;
}) {
  const [val, setVal] = useState(current?.toString() ?? "");
  return (
    <div className="fixed inset-0 bg-black/70 flex items-end z-50" onClick={onClose}>
      <div
        className="w-full max-w-app mx-auto bg-surface border-t border-subtle p-6 rounded-t-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-base font-bold text-white mb-4 capitalize">{label}</h3>
        <div className="flex gap-3 items-center mb-4">
          <input
            type="number"
            value={val}
            onChange={(e) => setVal(e.target.value)}
            placeholder="0"
            autoFocus
            className="flex-1 bg-background border border-subtle rounded-xl px-4 py-3 text-white text-2xl font-bold text-center outline-none focus:border-accent transition-colors"
          />
          <span className="text-muted font-medium">{unit}</span>
        </div>
        <button
          onClick={() => { if (val) { onSave(parseFloat(val)); onClose(); } }}
          className="w-full bg-accent text-black font-bold py-3 rounded-xl"
        >
          Save
        </button>
      </div>
    </div>
  );
}

export default function TodayPage() {
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string>("");
  const today = format(new Date(), "yyyy-MM-dd");

  const [metrics, setMetrics] = useState<Partial<BodyMetrics>>({});
  const [whoop, setWhoop] = useState<WhoopData | null>(null);
  const [habits, setHabits] = useState<HabitWithCompletion[]>([]);
  const [tasks, setTasks] = useState<Todo[]>([]);

  const [sheet, setSheet] = useState<{
    type: "rating" | "number";
    key: string;
    label: string;
    unit?: string;
  } | null>(null);

  const supabase = createClient();

  const fetchAll = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setUserId(user.id);

    const [mRes, wRes, hRes, hlRes, tRes] = await Promise.all([
      supabase.from("body_metrics").select("*").eq("user_id", user.id).eq("date", today).maybeSingle(),
      supabase.from("whoop_data").select("*").eq("user_id", user.id).eq("date", today).maybeSingle(),
      supabase.from("habits").select("*").eq("user_id", user.id).eq("is_active", true).order("sort_order"),
      supabase.from("habit_logs").select("*").eq("user_id", user.id).eq("date", today),
      supabase
        .from("todos")
        .select("*")
        .eq("user_id", user.id)
        .eq("completed", false)
        .order("created_at"),
    ]);

    if (mRes.data) setMetrics(mRes.data);
    if (wRes.data) setWhoop(wRes.data);

    const logs = hlRes.data ?? [];
    setHabits(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (hRes.data ?? []).map((h: any) => ({
        ...h,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        completed: logs.some((l: any) => l.habit_id === h.id && l.completed),
      }))
    );

    const allTasks = tRes.data ?? [];
    const highPriority = allTasks
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .filter((t: any) => t.priority === "high")
      .slice(0, 3);
    setTasks(highPriority);
    setLoading(false);
  }, [today]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const toggleHabit = async (habit: HabitWithCompletion) => {
    const next = !habit.completed;
    setHabits((p) => p.map((h) => h.id === habit.id ? { ...h, completed: next } : h));
    await supabase.from("habit_logs").upsert(
      { user_id: userId, habit_id: habit.id, date: today, completed: next },
      { onConflict: "user_id,habit_id,date" }
    );
  };

  const saveMetric = async (key: string, value: number) => {
    setMetrics((p) => ({ ...p, [key]: value }));
    await supabase.from("body_metrics").upsert(
      { user_id: userId, date: today, ...metrics, [key]: value },
      { onConflict: "user_id,date" }
    );
  };

  const done = habits.filter((h) => h.completed).length;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4 px-4 pt-4">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-accent text-[10px] font-black uppercase tracking-[0.25em]">M.O.N.D.A.Y</p>
            <span className="text-muted text-[10px]">·</span>
            <p className="text-muted text-[10px] font-medium uppercase tracking-wider">
              {format(new Date(), "EEE, MMM d")}
            </p>
          </div>
          <h1 className="text-2xl font-black text-white mt-1">{getGreeting()}</h1>
          <p className="text-muted text-xs mt-1">{getStatusLine()}</p>
        </div>
        <Link
          href="/settings"
          className="w-8 h-8 rounded-lg bg-surface border border-subtle flex items-center justify-center text-muted hover:text-white transition-colors"
        >
          <Settings size={15} />
        </Link>
      </div>

      {/* Metric Tiles */}
      <div className="grid grid-cols-2 gap-2">
        <MetricTile
          label={whoop ? "Recovery" : "Sleep Quality"}
          value={whoop ? whoop.recovery_score : (metrics.sleep_quality ?? null)}
          max={whoop ? 100 : 5}
          Icon={Heart}
          color="text-accent"
          suffix={whoop ? "%" : ""}
          onClick={() =>
            !whoop &&
            setSheet({ type: "rating", key: "sleep_quality", label: "Sleep Quality" })
          }
        />
        <MetricTile
          label="Energy"
          value={metrics.energy_level ?? null}
          Icon={Zap}
          color="text-warn"
          onClick={() => setSheet({ type: "rating", key: "energy_level", label: "Energy" })}
        />
        <MetricTile
          label="Mood"
          value={metrics.mood ?? null}
          Icon={Brain}
          color="text-accent"
          onClick={() => setSheet({ type: "rating", key: "mood", label: "Mood" })}
        />
        <MetricTile
          label="Stress"
          value={metrics.stress_level ?? null}
          Icon={TrendingDown}
          color="text-danger"
          onClick={() => setSheet({ type: "rating", key: "stress_level", label: "Stress" })}
        />
      </div>

      {/* WHOOP extra data */}
      {whoop && (
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: "HRV", value: whoop.hrv ? `${Math.round(whoop.hrv)}ms` : "—" },
            { label: "RHR", value: whoop.resting_heart_rate ? `${whoop.resting_heart_rate}bpm` : "—" },
            { label: "Strain", value: whoop.strain ? whoop.strain.toFixed(1) : "—" },
          ].map(({ label, value }) => (
            <div key={label} className="bg-surface border border-subtle rounded-xl p-3 text-center">
              <p className="text-[9px] text-muted uppercase tracking-wider mb-1">{label}</p>
              <p className="text-sm font-bold text-white">{value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Nutrition + Weight Card */}
      <div className="bg-surface border border-subtle rounded-2xl p-4 space-y-4">
        <button
          onClick={() =>
            setSheet({ type: "number", key: "weight_lbs", label: "Body Weight", unit: "lbs" })
          }
          className="w-full flex items-center justify-between active:opacity-60 transition-opacity"
        >
          <div className="flex items-center gap-2">
            <Scale size={14} className="text-muted" />
            <span className="text-sm text-muted font-medium">Weight</span>
          </div>
          <span className="text-xl font-black text-white">
            {metrics.weight_lbs ? `${metrics.weight_lbs} lbs` : "— lbs"}
          </span>
        </button>

        <div
          className="cursor-pointer"
          onClick={() =>
            setSheet({ type: "number", key: "protein_g", label: "Protein", unit: "g" })
          }
        >
          <ProgressBar
            current={metrics.protein_g ?? null}
            goal={PROTEIN_GOAL}
            label="Protein"
            isProtein
          />
        </div>

        <div
          className="cursor-pointer"
          onClick={() =>
            setSheet({ type: "number", key: "calories", label: "Calories", unit: "kcal" })
          }
        >
          <ProgressBar
            current={metrics.calories ?? null}
            goal={CALORIE_GOAL}
            label="Calories"
            unit=" kcal"
          />
        </div>
      </div>

      {/* Habits */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-bold text-muted uppercase tracking-wider">Habits Today</h2>
          <span className="text-sm font-black text-white">
            {done}/{habits.length}
          </span>
        </div>
        {habits.length === 0 ? (
          <div className="bg-surface border border-subtle rounded-xl p-4 text-center text-muted text-sm">
            No habits yet.{" "}
            <Link href="/habits" className="text-accent underline">
              Add some
            </Link>
          </div>
        ) : (
          <div className="space-y-2">
            {habits.map((h) => (
              <button
                key={h.id}
                onClick={() => toggleHabit(h)}
                className="w-full flex items-center gap-3 bg-surface border border-subtle rounded-xl p-3 text-left active:opacity-60 transition-opacity"
              >
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 border transition-colors ${
                    h.completed
                      ? "bg-accent border-accent"
                      : "border-[#333] bg-transparent"
                  }`}
                >
                  {h.completed ? (
                    <Check size={12} className="text-black" strokeWidth={3} />
                  ) : (
                    <X size={12} className="text-muted" />
                  )}
                </div>
                <span
                  className={`text-sm font-medium ${
                    h.completed ? "text-white" : "text-muted"
                  }`}
                >
                  {h.name}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Priorities */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-bold text-muted uppercase tracking-wider">
            High Priority Tasks
          </h2>
          <Link href="/tasks" className="text-accent text-xs font-medium">
            All tasks
          </Link>
        </div>
        {tasks.length === 0 ? (
          <div className="bg-surface border border-subtle rounded-xl p-4 text-center text-muted text-sm">
            No high-priority tasks
          </div>
        ) : (
          <div className="space-y-2">
            {tasks.map((t) => {
              const overdue =
                t.due_date &&
                isBefore(startOfDay(new Date(t.due_date + "T00:00:00")), startOfDay(new Date())) &&
                !isToday(new Date(t.due_date + "T00:00:00"));
              return (
                <div
                  key={t.id}
                  className={`flex items-center gap-3 bg-surface border rounded-xl p-3 ${
                    overdue ? "border-danger/40" : "border-subtle"
                  }`}
                >
                  <div className="w-1.5 h-1.5 rounded-full bg-danger flex-shrink-0" />
                  <span className="text-sm text-white flex-1">{t.title}</span>
                  {t.due_date && (
                    <span className={`text-xs ${overdue ? "text-danger" : "text-muted"}`}>
                      {format(new Date(t.due_date + "T00:00:00"), "MMM d")}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
        <Link href="/tasks">
          <button className="mt-2 w-full flex items-center justify-center gap-2 border border-dashed border-subtle rounded-xl p-3 text-sm text-muted hover:text-white hover:border-muted transition-colors">
            <Plus size={14} />
            Quick add task
          </button>
        </Link>
      </div>

      {/* Sheets */}
      {sheet?.type === "rating" && (
        <RatingSheet
          label={sheet.label}
          current={(metrics as Record<string, number | null>)[sheet.key] ?? null}
          onSelect={(v) => saveMetric(sheet.key, v)}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.type === "number" && (
        <NumberSheet
          label={sheet.label}
          unit={sheet.unit ?? ""}
          current={(metrics as Record<string, number | null>)[sheet.key] ?? null}
          onSave={(v) => saveMetric(sheet.key, v)}
          onClose={() => setSheet(null)}
        />
      )}
    </div>
  );
}
