"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { format, parseISO } from "date-fns";
import { Plus, Trophy, Dumbbell, X } from "lucide-react";
import type { Exercise, Session, SetRow } from "@/types";

const DEFAULT_EXERCISES = [
  "Squat", "Bench Press", "Deadlift", "Romanian Deadlift",
  "Overhead Press", "Barbell Row", "Incline Bench", "Lat Pulldown",
  "Leg Press", "Hip Thrust", "Cable Row", "Tricep Pushdown",
  "Bicep Curl", "Face Pull",
];

function epley1RM(weight: number, reps: number) {
  if (reps === 1) return weight;
  return Math.round(weight * (1 + reps / 30));
}

interface ExerciseWithSets {
  exercise: Exercise;
  sets: SetRow[];
}

interface SessionWithExercises extends Session {
  exercises: ExerciseWithSets[];
}

export default function LiftPage() {
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState("");
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [todaySession, setTodaySession] = useState<Session | null>(null);
  const [sessionExercises, setSessionExercises] = useState<ExerciseWithSets[]>([]);
  const [pastSessions, setPastSessions] = useState<SessionWithExercises[]>([]);

  // Add exercise modal
  const [showAddExercise, setShowAddExercise] = useState(false);
  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(null);
  const [exerciseSearch, setExerciseSearch] = useState("");

  // Add set modal
  const [logExercise, setLogExercise] = useState<ExerciseWithSets | null>(null);
  const [setWeight, setSetWeight] = useState("");
  const [setReps, setSetReps] = useState("");

  // Add custom exercise
  const [newExName, setNewExName] = useState("");

  const supabase = createClient();
  const today = format(new Date(), "yyyy-MM-dd");

  const fetchData = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setUserId(user.id);

    let exData: Exercise[] = [];
    const exRes = await supabase
      .from("exercises")
      .select("*")
      .eq("user_id", user.id)
      .order("name");

    if ((exRes.data ?? []).length === 0) {
      const inserts = DEFAULT_EXERCISES.map((name) => ({ user_id: user.id, name }));
      await supabase.from("exercises").upsert(inserts, { onConflict: "user_id,name", ignoreDuplicates: true });
      const reRes = await supabase.from("exercises").select("*").eq("user_id", user.id).order("name");
      exData = reRes.data ?? [];
    } else {
      exData = exRes.data ?? [];
    }
    setExercises(exData);

    // Today's session
    const sessRes = await supabase
      .from("sessions")
      .select("*")
      .eq("user_id", user.id)
      .eq("date", today)
      .maybeSingle();

    if (sessRes.data) {
      setTodaySession(sessRes.data);
      await loadSessionExercises(sessRes.data.id, exData);
    }

    // Past sessions
    const pastRes = await supabase
      .from("sessions")
      .select("*")
      .eq("user_id", user.id)
      .neq("date", today)
      .order("date", { ascending: false })
      .limit(10);

    const past: SessionWithExercises[] = [];
    for (const s of pastRes.data ?? []) {
      const exWithSets = await loadSessionExercisesRaw(s.id, exData);
      past.push({ ...s, exercises: exWithSets });
    }
    setPastSessions(past);
    setLoading(false);
  }, [today]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const loadSessionExercisesRaw = async (sessionId: string, exData: Exercise[]): Promise<ExerciseWithSets[]> => {
    const setsRes = await supabase
      .from("sets")
      .select("*")
      .eq("session_id", sessionId)
      .order("set_number");

    const byEx = new Map<string, SetRow[]>();
    for (const s of setsRes.data ?? []) {
      if (!byEx.has(s.exercise_id)) byEx.set(s.exercise_id, []);
      byEx.get(s.exercise_id)!.push(s);
    }

    const result: ExerciseWithSets[] = [];
    byEx.forEach((sets, exId) => {
      const ex = exData.find((e) => e.id === exId);
      if (ex) result.push({ exercise: ex, sets });
    });
    return result;
  };

  const loadSessionExercises = async (sessionId: string, exData: Exercise[]) => {
    const data = await loadSessionExercisesRaw(sessionId, exData);
    setSessionExercises(data);
  };

  const ensureTodaySession = async (): Promise<Session> => {
    if (todaySession) return todaySession;
    const { data } = await supabase
      .from("sessions")
      .insert({ user_id: userId, date: today })
      .select()
      .single();
    setTodaySession(data!);
    return data!;
  };

  const addExerciseToSession = async () => {
    if (!selectedExercise) return;
    await ensureTodaySession();
    const alreadyAdded = sessionExercises.some((e) => e.exercise.id === selectedExercise.id);
    if (!alreadyAdded) {
      setSessionExercises((p) => [...p, { exercise: selectedExercise, sets: [] }]);
    }
    setShowAddExercise(false);
    setSelectedExercise(null);
    setExerciseSearch("");
    setLogExercise({ exercise: selectedExercise, sets: [] });
  };

  const addSet = async () => {
    if (!logExercise || !setWeight || !setReps) return;
    const session = await ensureTodaySession();
    const exEntry = sessionExercises.find((e) => e.exercise.id === logExercise.exercise.id);
    const setNumber = (exEntry?.sets.length ?? 0) + 1;

    const { data } = await supabase
      .from("sets")
      .insert({
        user_id: userId,
        session_id: session.id,
        exercise_id: logExercise.exercise.id,
        set_number: setNumber,
        weight_lbs: parseFloat(setWeight),
        reps: parseInt(setReps),
      })
      .select()
      .single();

    if (data) {
      setSessionExercises((p) =>
        p.map((e) =>
          e.exercise.id === logExercise.exercise.id
            ? { ...e, sets: [...e.sets, data] }
            : e
        )
      );
      setLogExercise((prev) =>
        prev ? { ...prev, sets: [...prev.sets, data] } : prev
      );
      setSetWeight("");
      setSetReps("");
    }
  };

  const deleteSet = async (setId: string, exerciseId: string) => {
    await supabase.from("sets").delete().eq("id", setId);
    setSessionExercises((p) =>
      p.map((e) =>
        e.exercise.id === exerciseId
          ? { ...e, sets: e.sets.filter((s) => s.id !== setId) }
          : e
      )
    );
    if (logExercise?.exercise.id === exerciseId) {
      setLogExercise((prev) =>
        prev ? { ...prev, sets: prev.sets.filter((s) => s.id !== setId) } : prev
      );
    }
  };

  const addCustomExercise = async () => {
    const name = (newExName || exerciseSearch).trim();
    if (!name) return;
    const { data, error } = await supabase
      .from("exercises")
      .insert({ user_id: userId, name })
      .select()
      .single();
    if (error || !data) {
      console.error("Add exercise failed:", error?.message);
      if (error) alert("Could not add exercise: " + error.message);
      return;
    }
    setExercises((p) => [...p, data].sort((a, b) => a.name.localeCompare(b.name)));
    setSelectedExercise(data);
    setNewExName("");
    setExerciseSearch("");
  };

  const getPR = (exId: string): { weight: number; rm: number } | null => {
    let best: { weight: number; rm: number } | null = null;
    for (const s of pastSessions) {
      for (const e of s.exercises) {
        if (e.exercise.id === exId) {
          for (const set of e.sets) {
            const rm = epley1RM(set.weight_lbs, set.reps);
            if (!best || rm > best.rm) {
              best = { weight: set.weight_lbs, rm };
            }
          }
        }
      }
    }
    return best;
  };

  const getLastSession = (exId: string): { date: string; sets: SetRow[] } | null => {
    for (const s of pastSessions) {
      const ex = s.exercises.find((e) => e.exercise.id === exId);
      if (ex && ex.sets.length > 0) return { date: s.date, sets: ex.sets };
    }
    return null;
  };

  const filteredExercises = exercises.filter((e) =>
    e.name.toLowerCase().includes(exerciseSearch.toLowerCase())
  );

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
        <div>
          <h1 className="text-xl font-black text-white">Lift</h1>
          <p className="text-xs text-muted">{format(new Date(), "EEEE, MMMM d")}</p>
        </div>
        <button
          onClick={() => setShowAddExercise(true)}
          className="flex items-center gap-2 bg-accent text-black font-bold px-3 py-2 rounded-xl text-sm"
        >
          <Plus size={14} />
          Exercise
        </button>
      </div>

      {/* Today's session */}
      {sessionExercises.length === 0 ? (
        <div className="bg-surface border border-subtle rounded-2xl p-8 text-center">
          <Dumbbell size={32} className="text-muted mx-auto mb-3" />
          <p className="text-white font-medium mb-1">No session yet today</p>
          <p className="text-muted text-sm">Tap &quot;Exercise&quot; to start logging</p>
        </div>
      ) : (
        <div className="space-y-3">
          {sessionExercises.map(({ exercise, sets }) => {
            const pr = getPR(exercise.id);
            const currentRM = sets.length
              ? Math.max(...sets.map((s) => epley1RM(s.weight_lbs, s.reps)))
              : 0;
            const isPR = pr ? currentRM > pr.rm : sets.length > 0;

            return (
              <div key={exercise.id} className="bg-surface border border-subtle rounded-2xl overflow-hidden">
                <button
                  onClick={() => setLogExercise({ exercise, sets })}
                  className="w-full flex items-center justify-between p-4"
                >
                  <div>
                    <p className="font-bold text-white text-left">{exercise.name}</p>
                    <p className="text-xs text-muted mt-0.5">
                      {sets.length} set{sets.length !== 1 ? "s" : ""}
                      {pr && (
                        <span className="ml-2 text-warn">
                          PR: {pr.rm} lbs est. 1RM
                        </span>
                      )}
                    </p>
                  </div>
                  {isPR && sets.length > 0 && (
                    <Trophy size={16} className="text-warn" />
                  )}
                </button>

                {sets.length > 0 && (
                  <div className="px-4 pb-4 space-y-1.5">
                    {sets.map((s) => (
                      <div key={s.id} className="flex items-center gap-3 text-sm">
                        <span className="text-muted w-6">#{s.set_number}</span>
                        <span className="text-white font-medium flex-1">
                          {s.weight_lbs} lbs × {s.reps}
                        </span>
                        <span className="text-muted text-xs">
                          ~{epley1RM(s.weight_lbs, s.reps)} 1RM
                        </span>
                        <button
                          onClick={() => deleteSet(s.id, exercise.id)}
                          className="text-muted hover:text-danger p-1"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Past sessions */}
      {pastSessions.length > 0 && (
        <div>
          <h2 className="text-xs font-bold text-muted uppercase tracking-wider mb-3">History</h2>
          <div className="space-y-2">
            {pastSessions.map((s) => (
              <div key={s.id} className="bg-surface border border-subtle rounded-xl p-4">
                <p className="text-sm font-medium text-white mb-2">
                  {format(parseISO(s.date), "EEEE, MMM d")}
                </p>
                <div className="flex flex-wrap gap-2">
                  {s.exercises.map(({ exercise, sets }) => (
                    <span key={exercise.id} className="text-xs bg-surface-2 text-muted px-2 py-1 rounded-lg">
                      {exercise.name} ({sets.length})
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Exercise Modal */}
      {showAddExercise && (
        <div className="fixed inset-0 bg-black/80 flex items-end z-50" onClick={() => setShowAddExercise(false)}>
          <div className="w-full max-w-app mx-auto bg-surface border-t border-subtle rounded-t-2xl p-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-bold text-white mb-3">Select Exercise</h3>
            <input
              type="text"
              placeholder="Search exercises..."
              value={exerciseSearch}
              onChange={(e) => setExerciseSearch(e.target.value)}
              autoFocus
              className="w-full bg-background border border-subtle rounded-xl px-3 py-2.5 text-white text-sm outline-none focus:border-accent mb-3"
            />

            {exerciseSearch && !filteredExercises.find((e) => e.name.toLowerCase() === exerciseSearch.toLowerCase()) && (
              <div className="flex gap-2 mb-3">
                <input
                  type="text"
                  placeholder="New exercise name..."
                  value={newExName || exerciseSearch}
                  onChange={(e) => setNewExName(e.target.value)}
                  className="flex-1 bg-background border border-subtle rounded-xl px-3 py-2 text-white text-sm outline-none"
                />
                <button
                  onClick={addCustomExercise}
                  className="bg-accent text-black font-bold px-3 py-2 rounded-xl text-sm"
                >
                  Add
                </button>
              </div>
            )}

            <div className="max-h-64 overflow-y-auto space-y-1">
              {filteredExercises.map((ex) => (
                <button
                  key={ex.id}
                  onClick={() => setSelectedExercise(ex)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl text-sm transition-colors ${
                    selectedExercise?.id === ex.id
                      ? "bg-accent text-black font-bold"
                      : "text-white hover:bg-surface-2"
                  }`}
                >
                  {ex.name}
                </button>
              ))}
            </div>

            {selectedExercise && (
              <button
                onClick={addExerciseToSession}
                className="mt-3 w-full bg-accent text-black font-bold py-3 rounded-xl"
              >
                Log {selectedExercise.name}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Log Set Modal */}
      {logExercise && (
        <div className="fixed inset-0 bg-black/80 flex items-end z-50" onClick={() => setLogExercise(null)}>
          <div className="w-full max-w-app mx-auto bg-surface border-t border-subtle rounded-t-2xl p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-white">{logExercise.exercise.name}</h3>
              <button onClick={() => setLogExercise(null)} className="text-muted hover:text-white">
                <X size={18} />
              </button>
            </div>

            {/* Previous session reference */}
            {(() => {
              const last = getLastSession(logExercise.exercise.id);
              return last ? (
                <div className="bg-surface-2 rounded-xl p-3 mb-4">
                  <p className="text-[10px] text-muted uppercase tracking-wider mb-2">
                    Last session ({format(parseISO(last.date), "MMM d")})
                  </p>
                  {last.sets.map((s) => (
                    <p key={s.id} className="text-xs text-muted">
                      #{s.set_number} — {s.weight_lbs} lbs × {s.reps}
                    </p>
                  ))}
                </div>
              ) : null;
            })()}

            {/* Current sets */}
            {logExercise.sets.length > 0 && (
              <div className="space-y-1.5 mb-4">
                {logExercise.sets.map((s) => (
                  <div key={s.id} className="flex items-center gap-3 text-sm bg-surface-2 rounded-lg px-3 py-2">
                    <span className="text-muted">#{s.set_number}</span>
                    <span className="text-white flex-1">
                      {s.weight_lbs} lbs × {s.reps}
                    </span>
                    <span className="text-accent text-xs">~{epley1RM(s.weight_lbs, s.reps)} 1RM</span>
                  </div>
                ))}
              </div>
            )}

            {/* Add set */}
            <div className="space-y-3">
              <p className="text-xs text-muted font-medium uppercase tracking-wider">
                Set #{logExercise.sets.length + 1}
              </p>
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="text-[10px] text-muted mb-1 block">Weight (lbs)</label>
                  <input
                    type="number"
                    value={setWeight}
                    onChange={(e) => setSetWeight(e.target.value)}
                    placeholder="135"
                    className="w-full bg-background border border-subtle rounded-xl px-3 py-3 text-white text-lg font-bold text-center outline-none focus:border-accent"
                  />
                </div>
                <div className="flex-1">
                  <label className="text-[10px] text-muted mb-1 block">Reps</label>
                  <input
                    type="number"
                    value={setReps}
                    onChange={(e) => setSetReps(e.target.value)}
                    placeholder="5"
                    className="w-full bg-background border border-subtle rounded-xl px-3 py-3 text-white text-lg font-bold text-center outline-none focus:border-accent"
                  />
                </div>
              </div>
              {setWeight && setReps && (
                <p className="text-center text-xs text-muted">
                  Est. 1RM:{" "}
                  <span className="text-accent font-bold">
                    {epley1RM(parseFloat(setWeight), parseInt(setReps))} lbs
                  </span>
                </p>
              )}
              <button
                onClick={addSet}
                disabled={!setWeight || !setReps}
                className="w-full bg-accent text-black font-bold py-3 rounded-xl disabled:opacity-40"
              >
                Log Set
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
