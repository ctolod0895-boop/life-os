"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  format,
  startOfWeek,
  addDays,
  subWeeks,
  addWeeks,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  subMonths,
  addMonths,
} from "date-fns";
import { Plus, Trash2, ChevronLeft, ChevronRight, Check, Flame } from "lucide-react";
import type { Habit, HabitLog } from "@/types";

type View = "list" | "week" | "month";

const DEFAULT_HABITS = [
  "Hit protein goal (190g)",
  "8,000+ steps",
  "Training session completed",
  "7+ hours of sleep",
  "No late-night overeating",
  "Morning routine completed",
  "Alcohol-free day",
  "Supplement stack taken",
];

export default function HabitsPage() {
  const [view, setView] = useState<View>("list");
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<HabitLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [newHabitName, setNewHabitName] = useState("");
  const [weekStart, setWeekStart] = useState(() =>
    startOfWeek(new Date(), { weekStartsOn: 1 })
  );
  const [monthDate, setMonthDate] = useState(new Date());
  const supabase = createClient();

  const today = format(new Date(), "yyyy-MM-dd");

  const fetchData = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setUserId(user.id);

    const [hRes, lRes] = await Promise.all([
      supabase.from("habits").select("*").eq("user_id", user.id).eq("is_active", true).order("sort_order"),
      supabase.from("habit_logs").select("*").eq("user_id", user.id).order("date", { ascending: false }),
    ]);

    setHabits(hRes.data ?? []);
    setLogs(lRes.data ?? []);

    // Seed default habits if none exist
    if ((hRes.data ?? []).length === 0) {
      const inserts = DEFAULT_HABITS.map((name, i) => ({
        user_id: user.id,
        name,
        is_active: true,
        sort_order: i,
      }));
      const { data } = await supabase.from("habits").insert(inserts).select();
      if (data) setHabits(data);
    }

    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const addHabit = async () => {
    if (!newHabitName.trim()) return;
    const { data } = await supabase
      .from("habits")
      .insert({ user_id: userId, name: newHabitName.trim(), sort_order: habits.length })
      .select()
      .single();
    if (data) {
      setHabits((p) => [...p, data]);
      setNewHabitName("");
      setShowAdd(false);
    }
  };

  const deleteHabit = async (id: string) => {
    setHabits((p) => p.filter((h) => h.id !== id));
    await supabase.from("habits").delete().eq("id", id);
  };

  const toggleLog = async (habitId: string, date: string) => {
    const existing = logs.find((l) => l.habit_id === habitId && l.date === date);
    const next = existing ? !existing.completed : true;

    setLogs((p) => {
      const filtered = p.filter((l) => !(l.habit_id === habitId && l.date === date));
      return [...filtered, { habit_id: habitId, date, completed: next } as HabitLog];
    });

    await supabase.from("habit_logs").upsert(
      { user_id: userId, habit_id: habitId, date, completed: next },
      { onConflict: "user_id,habit_id,date" }
    );
  };

  const getCompletion = (habitId: string, date: string) => {
    const log = logs.find((l) => l.habit_id === habitId && l.date === date);
    return log?.completed ?? false;
  };

  const getStreak = (habitId: string): { current: number; longest: number } => {
    const habitLogs = logs
      .filter((l) => l.habit_id === habitId && l.completed)
      .map((l) => l.date)
      .sort()
      .reverse();

    let current = 0;
    let longest = 0;
    let streak = 0;

    for (let i = 0; i < 365; i++) {
      const d = format(addDays(new Date(today + "T00:00:00"), -i), "yyyy-MM-dd");
      if (habitLogs.includes(d)) {
        streak++;
        if (i === current) current = streak;
      } else {
        if (streak > longest) longest = streak;
        if (i <= current) current = streak;
        streak = 0;
      }
    }
    if (streak > longest) longest = streak;

    return { current, longest };
  };

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const monthDays = eachDayOfInterval({ start: startOfMonth(monthDate), end: endOfMonth(monthDate) });

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="px-4 pt-4 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-black text-white">Habits</h1>
        <div className="flex gap-1">
          {(["list", "week", "month"] as View[]).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`px-3 py-1 text-xs rounded-lg font-medium capitalize transition-colors ${
                view === v ? "bg-accent text-black" : "bg-surface text-muted border border-subtle"
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {/* LIST VIEW */}
      {view === "list" && (
        <div className="space-y-3">
          {habits.map((h) => {
            const { current, longest } = getStreak(h.id);
            const completedToday = getCompletion(h.id, today);
            return (
              <div
                key={h.id}
                className="bg-surface border border-subtle rounded-xl p-4 flex items-center gap-3"
              >
                <button
                  onClick={() => toggleLog(h.id, today)}
                  className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 border-2 transition-colors ${
                    completedToday
                      ? "bg-accent border-accent"
                      : "bg-transparent border-[#333]"
                  }`}
                >
                  {completedToday && <Check size={13} className="text-black" strokeWidth={3} />}
                </button>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">{h.name}</p>
                  <div className="flex items-center gap-3 mt-0.5">
                    <span className="text-[10px] text-muted flex items-center gap-1">
                      <Flame size={9} className="text-warn" />
                      {current} streak
                    </span>
                    <span className="text-[10px] text-muted">Best: {longest}</span>
                  </div>
                </div>
                <button
                  onClick={() => deleteHabit(h.id)}
                  className="text-muted hover:text-danger transition-colors p-1"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            );
          })}

          {showAdd ? (
            <div className="bg-surface border border-accent/40 rounded-xl p-4 space-y-3">
              <input
                type="text"
                value={newHabitName}
                onChange={(e) => setNewHabitName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addHabit()}
                placeholder="Habit name..."
                autoFocus
                className="w-full bg-background border border-subtle rounded-lg px-3 py-2 text-white text-sm outline-none focus:border-accent"
              />
              <div className="flex gap-2">
                <button
                  onClick={addHabit}
                  className="flex-1 bg-accent text-black font-bold py-2 rounded-lg text-sm"
                >
                  Add Habit
                </button>
                <button
                  onClick={() => { setShowAdd(false); setNewHabitName(""); }}
                  className="px-4 bg-surface-2 text-muted rounded-lg text-sm"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setShowAdd(true)}
              className="w-full flex items-center justify-center gap-2 border border-dashed border-subtle rounded-xl p-3 text-sm text-muted hover:text-white hover:border-muted transition-colors"
            >
              <Plus size={14} />
              Add habit
            </button>
          )}
        </div>
      )}

      {/* WEEK VIEW */}
      {view === "week" && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <button onClick={() => setWeekStart((w) => subWeeks(w, 1))} className="p-1 text-muted hover:text-white">
              <ChevronLeft size={18} />
            </button>
            <span className="text-sm font-medium text-white">
              {format(weekStart, "MMM d")} – {format(addDays(weekStart, 6), "MMM d")}
            </span>
            <button onClick={() => setWeekStart((w) => addWeeks(w, 1))} className="p-1 text-muted hover:text-white">
              <ChevronRight size={18} />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr>
                  <th className="text-left text-muted font-medium pb-2 pr-2 w-32">Habit</th>
                  {weekDays.map((d) => (
                    <th key={d.toISOString()} className="text-center text-muted font-medium pb-2 w-8">
                      {format(d, "EEE")[0]}
                      <br />
                      <span className={format(d, "yyyy-MM-dd") === today ? "text-accent" : ""}>
                        {format(d, "d")}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="space-y-1">
                {habits.map((h) => (
                  <tr key={h.id}>
                    <td className="text-white pr-2 py-1 truncate max-w-[120px]">{h.name}</td>
                    {weekDays.map((d) => {
                      const dateStr = format(d, "yyyy-MM-dd");
                      const done = getCompletion(h.id, dateStr);
                      return (
                        <td key={d.toISOString()} className="text-center py-1">
                          <button
                            onClick={() => toggleLog(h.id, dateStr)}
                            className={`w-7 h-7 rounded-lg mx-auto flex items-center justify-center transition-colors ${
                              done ? "bg-accent/20 text-accent" : "bg-surface-2 text-muted"
                            }`}
                          >
                            {done ? <Check size={11} strokeWidth={3} /> : <span className="text-[10px]">·</span>}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MONTH VIEW */}
      {view === "month" && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <button onClick={() => setMonthDate((m) => subMonths(m, 1))} className="p-1 text-muted hover:text-white">
              <ChevronLeft size={18} />
            </button>
            <span className="text-sm font-medium text-white">{format(monthDate, "MMMM yyyy")}</span>
            <button onClick={() => setMonthDate((m) => addMonths(m, 1))} className="p-1 text-muted hover:text-white">
              <ChevronRight size={18} />
            </button>
          </div>

          <div className="space-y-4">
            {habits.map((h) => {
              const { current } = getStreak(h.id);
              return (
                <div key={h.id} className="bg-surface border border-subtle rounded-xl p-3">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-medium text-white">{h.name}</p>
                    <span className="text-[10px] text-muted flex items-center gap-1">
                      <Flame size={9} className="text-warn" /> {current}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {monthDays.map((d) => {
                      const dateStr = format(d, "yyyy-MM-dd");
                      const done = getCompletion(h.id, dateStr);
                      const isT = dateStr === today;
                      return (
                        <button
                          key={dateStr}
                          onClick={() => toggleLog(h.id, dateStr)}
                          title={format(d, "MMM d")}
                          className={`w-6 h-6 rounded text-[9px] font-medium transition-colors ${
                            done
                              ? "bg-accent text-black"
                              : isT
                              ? "bg-surface-2 border border-accent text-muted"
                              : "bg-surface-2 text-muted"
                          }`}
                        >
                          {format(d, "d")}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
