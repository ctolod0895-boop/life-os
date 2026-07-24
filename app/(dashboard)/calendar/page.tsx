"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  format, startOfMonth, endOfMonth, eachDayOfInterval,
  startOfWeek, endOfWeek, isSameMonth, isSameDay, addMonths,
  subMonths, parseISO, isToday,
} from "date-fns";
import { ChevronLeft, ChevronRight, X, Plus } from "lucide-react";
import type { Todo, Session, JournalEntry } from "@/types";

interface DayData {
  tasks: Todo[];
  habits: { total: number; done: number };
  hasLift: boolean;
  hasJournal: boolean;
}

export default function CalendarPage() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [userId, setUserId] = useState("");
  const [monthData, setMonthData] = useState<Map<string, DayData>>(new Map());

  // Detail panel data
  const [dayTasks, setDayTasks] = useState<Todo[]>([]);
  const [dayHabits, setDayHabits] = useState<{ name: string; completed: boolean }[]>([]);
  const [daySession, setDaySession] = useState<Session | null>(null);
  const [dayJournal, setDayJournal] = useState<JournalEntry | null>(null);

  // Quick add task
  const [addTaskTitle, setAddTaskTitle] = useState("");

  const supabase = createClient();

  const fetchMonthData = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setUserId(user.id);

    const start = format(startOfMonth(currentMonth), "yyyy-MM-dd");
    const end = format(endOfMonth(currentMonth), "yyyy-MM-dd");

    const [tasksRes, habitsRes, logsRes, sessionsRes, journalRes] = await Promise.all([
      supabase.from("todos").select("*").eq("user_id", user.id).gte("due_date", start).lte("due_date", end),
      supabase.from("habits").select("id").eq("user_id", user.id).eq("is_active", true),
      supabase.from("habit_logs").select("*").eq("user_id", user.id).gte("date", start).lte("date", end),
      supabase.from("sessions").select("*").eq("user_id", user.id).gte("date", start).lte("date", end),
      supabase.from("journal_entries").select("*").eq("user_id", user.id).gte("date", start).lte("date", end),
    ]);

    const days = eachDayOfInterval({ start: parseISO(start), end: parseISO(end) });
    const map = new Map<string, DayData>();
    const totalHabits = (habitsRes.data ?? []).length;

    days.forEach((d) => {
      const dateStr = format(d, "yyyy-MM-dd");
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const tasks = (tasksRes.data ?? []).filter((t: any) => t.due_date === dateStr);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const dayLogs = (logsRes.data ?? []).filter((l: any) => l.date === dateStr);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const done = dayLogs.filter((l: any) => l.completed).length;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const hasLift = (sessionsRes.data ?? []).some((s: any) => s.date === dateStr);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const hasJournal = (journalRes.data ?? []).some((j: any) => j.date === dateStr);
      map.set(dateStr, { tasks, habits: { total: totalHabits, done }, hasLift, hasJournal });
    });

    setMonthData(map);
  }, [currentMonth]);

  useEffect(() => { fetchMonthData(); }, [fetchMonthData]);

  const fetchDayDetail = async (day: Date) => {
    const dateStr = format(day, "yyyy-MM-dd");
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const [tasksRes, habitsRes, logsRes, sessRes, journalRes] = await Promise.all([
      supabase.from("todos").select("*").eq("user_id", user.id).eq("due_date", dateStr),
      supabase.from("habits").select("*").eq("user_id", user.id).eq("is_active", true).order("sort_order"),
      supabase.from("habit_logs").select("*").eq("user_id", user.id).eq("date", dateStr),
      supabase.from("sessions").select("*").eq("user_id", user.id).eq("date", dateStr).maybeSingle(),
      supabase.from("journal_entries").select("*").eq("user_id", user.id).eq("date", dateStr).maybeSingle(),
    ]);

    setDayTasks(tasksRes.data ?? []);
    const logs = logsRes.data ?? [];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    setDayHabits((habitsRes.data ?? []).map((h: any) => ({
      name: h.name,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      completed: logs.some((l: any) => l.habit_id === h.id && l.completed),
    })));
    setDaySession(sessRes.data ?? null);
    setDayJournal(journalRes.data ?? null);
  };

  const quickAddTask = async () => {
    if (!addTaskTitle.trim() || !selectedDay) return;
    const dateStr = format(selectedDay, "yyyy-MM-dd");
    const { data, error } = await supabase
      .from("todos")
      .insert({ user_id: userId, title: addTaskTitle.trim(), due_date: dateStr, priority: "medium", category: "personal" })
      .select()
      .single();
    if (error || !data) {
      console.error("Quick add task failed:", error?.message);
      if (error) alert("Could not add task: " + error.message);
      return;
    }
    setDayTasks((p) => [...p, data]);
    setAddTaskTitle("");
    fetchMonthData();
  };

  const handleDayClick = (day: Date) => {
    setSelectedDay(day);
    fetchDayDetail(day);
  };

  // Build calendar grid
  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
  const gridDays = eachDayOfInterval({ start: gridStart, end: gridEnd });

  const DAY_LABELS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

  return (
    <div className="px-4 pt-4 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <button onClick={() => setCurrentMonth((m) => subMonths(m, 1))} className="p-1 text-muted hover:text-white">
          <ChevronLeft size={20} />
        </button>
        <h1 className="text-lg font-black text-white">{format(currentMonth, "MMMM yyyy")}</h1>
        <button onClick={() => setCurrentMonth((m) => addMonths(m, 1))} className="p-1 text-muted hover:text-white">
          <ChevronRight size={20} />
        </button>
      </div>

      {/* Day labels */}
      <div className="grid grid-cols-7 text-center">
        {DAY_LABELS.map((d) => (
          <div key={d} className="text-[10px] text-muted font-medium py-1">{d}</div>
        ))}
      </div>

      {/* Calendar Grid */}
      <div className="grid grid-cols-7 gap-px bg-subtle rounded-2xl overflow-hidden">
        {gridDays.map((day) => {
          const dateStr = format(day, "yyyy-MM-dd");
          const data = monthData.get(dateStr);
          const inMonth = isSameMonth(day, currentMonth);
          const isSelected = selectedDay && isSameDay(day, selectedDay);
          const isT = isToday(day);
          const habitPct = data && data.habits.total > 0 ? data.habits.done / data.habits.total : null;

          return (
            <button
              key={dateStr}
              onClick={() => handleDayClick(day)}
              className={`bg-surface aspect-square flex flex-col items-center justify-start pt-1.5 pb-1 relative transition-colors ${
                isSelected ? "bg-surface-2" : "hover:bg-surface-2"
              } ${!inMonth ? "opacity-30" : ""}`}
            >
              <span
                className={`text-xs font-medium w-6 h-6 flex items-center justify-center rounded-full ${
                  isT ? "bg-accent text-black font-bold" : isSelected ? "text-white" : "text-muted"
                }`}
              >
                {format(day, "d")}
              </span>

              {/* Dots */}
              <div className="flex gap-0.5 mt-0.5 flex-wrap justify-center max-w-[28px]">
                {data?.tasks && data.tasks.length > 0 && (
                  <span className="w-1 h-1 rounded-full bg-blue-400 flex-shrink-0" />
                )}
                {habitPct !== null && (
                  <span
                    className={`w-1 h-1 rounded-full flex-shrink-0 ${
                      habitPct >= 0.7 ? "bg-accent" : habitPct >= 0.4 ? "bg-warn" : "bg-danger"
                    }`}
                  />
                )}
                {data?.hasLift && (
                  <span className="w-1 h-1 rounded-full bg-purple-400 flex-shrink-0" />
                )}
                {data?.hasJournal && (
                  <span className="w-1 h-1 rounded-full bg-warn flex-shrink-0" />
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 text-[10px] text-muted">
        {[
          { color: "bg-blue-400", label: "Tasks" },
          { color: "bg-accent", label: "Habits" },
          { color: "bg-purple-400", label: "Lift" },
          { color: "bg-warn", label: "Journal" },
        ].map(({ color, label }) => (
          <div key={label} className="flex items-center gap-1">
            <span className={`w-2 h-2 rounded-full ${color}`} />
            {label}
          </div>
        ))}
      </div>

      {/* Day Detail Panel */}
      {selectedDay && (
        <div className="bg-surface border border-subtle rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between p-4 border-b border-subtle">
            <h2 className="font-bold text-white">
              {format(selectedDay, "EEEE, MMMM d")}
            </h2>
            <button onClick={() => setSelectedDay(null)} className="text-muted hover:text-white">
              <X size={16} />
            </button>
          </div>

          <div className="p-4 space-y-4">
            {/* Tasks */}
            <div>
              <p className="text-[10px] text-muted uppercase tracking-wider font-bold mb-2">Tasks</p>
              {dayTasks.length === 0 ? (
                <p className="text-xs text-muted">No tasks</p>
              ) : (
                <div className="space-y-1.5">
                  {dayTasks.map((t) => (
                    <div key={t.id} className="flex items-center gap-2 text-sm">
                      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                        t.priority === "high" ? "bg-danger" : t.priority === "medium" ? "bg-warn" : "bg-muted"
                      }`} />
                      <span className={t.completed ? "line-through text-muted" : "text-white"}>{t.title}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex gap-2 mt-2">
                <input
                  type="text"
                  value={addTaskTitle}
                  onChange={(e) => setAddTaskTitle(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && quickAddTask()}
                  placeholder="Add task..."
                  className="flex-1 bg-background border border-subtle rounded-lg px-3 py-1.5 text-white text-xs outline-none focus:border-accent"
                />
                <button
                  onClick={quickAddTask}
                  className="bg-accent text-black font-bold px-2 py-1.5 rounded-lg"
                >
                  <Plus size={12} />
                </button>
              </div>
            </div>

            {/* Habits */}
            {dayHabits.length > 0 && (
              <div>
                <p className="text-[10px] text-muted uppercase tracking-wider font-bold mb-2">
                  Habits ({dayHabits.filter((h) => h.completed).length}/{dayHabits.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {dayHabits.map((h) => (
                    <span
                      key={h.name}
                      className={`text-[10px] px-2 py-1 rounded-md font-medium ${
                        h.completed ? "bg-accent/20 text-accent" : "bg-surface-2 text-muted"
                      }`}
                    >
                      {h.name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Lift */}
            {daySession && (
              <div>
                <p className="text-[10px] text-muted uppercase tracking-wider font-bold mb-1">Lift Session</p>
                <p className="text-xs text-accent">Session logged ✓</p>
              </div>
            )}

            {/* Journal */}
            {dayJournal && (
              <div>
                <p className="text-[10px] text-muted uppercase tracking-wider font-bold mb-1">Journal</p>
                {dayJournal.biggest_win && (
                  <p className="text-xs text-muted">Win: {dayJournal.biggest_win}</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
