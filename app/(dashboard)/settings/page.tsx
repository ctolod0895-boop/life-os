"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { LogOut, Plus, Trash2 } from "lucide-react";
import type { Habit, UserSettings } from "@/types";

export default function SettingsPage() {
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [whoopConnected, setWhoopConnected] = useState(false);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [settings, setSettings] = useState<Partial<UserSettings>>({});
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState("");
  const [newHabitName, setNewHabitName] = useState("");
  const [showAddHabit, setShowAddHabit] = useState(false);

  const router = useRouter();
  const supabase = createClient();

  const fetchData = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setUserId(user.id);
    setUserEmail(user.email ?? "");

    const [tokenRes, habitsRes, settingsRes] = await Promise.all([
      supabase.from("whoop_tokens").select("id").eq("user_id", user.id).maybeSingle(),
      supabase.from("habits").select("*").eq("user_id", user.id).eq("is_active", true).order("sort_order"),
      supabase.from("user_settings").select("*").eq("user_id", user.id).maybeSingle(),
    ]);

    setWhoopConnected(!!tokenRes.data);
    setHabits(habitsRes.data ?? []);
    setSettings(settingsRes.data ?? {});
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const signOut = async () => {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  const connectWhoop = () => {
    window.location.href = "/api/whoop/auth";
  };

  const disconnectWhoop = async () => {
    await supabase.from("whoop_tokens").delete().eq("user_id", userId);
    setWhoopConnected(false);
  };

  const syncWhoop = async () => {
    setSyncing(true);
    setSyncMsg("");
    try {
      const res = await fetch("/api/whoop/sync", { method: "POST" });
      const json = await res.json();
      setSyncMsg(res.ok ? "Synced successfully!" : json.error ?? "Sync failed");
    } catch {
      setSyncMsg("Sync failed");
    }
    setSyncing(false);
  };

  const addHabit = async () => {
    if (!newHabitName.trim()) return;
    const { data, error } = await supabase
      .from("habits")
      .insert({ user_id: userId, name: newHabitName.trim(), sort_order: habits.length })
      .select()
      .single();
    if (error || !data) {
      console.error("Add habit failed:", error?.message);
      if (error) alert("Could not add habit: " + error.message);
      return;
    }
    setHabits((p) => [...p, data]);
    setNewHabitName("");
    setShowAddHabit(false);
  };

  const deleteHabit = async (id: string) => {
    setHabits((p) => p.filter((h) => h.id !== id));
    await supabase.from("habits").delete().eq("id", id);
  };

  const saveNotificationSettings = async (time: string, enabled: boolean) => {
    setSettings((p) => ({ ...p, habit_reminder_time: time, notifications_enabled: enabled }));
    const { error } = await supabase.from("user_settings").upsert(
      { user_id: userId, habit_reminder_time: time || null, notifications_enabled: enabled },
      { onConflict: "user_id" }
    );
    if (error) {
      console.error("Save settings failed:", error.message);
      alert("Could not save settings: " + error.message);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const sectionClass = "bg-surface border border-subtle rounded-2xl overflow-hidden";
  const rowClass = "flex items-center justify-between px-4 py-3.5 border-b border-subtle last:border-0";
  const labelClass = "text-sm font-medium text-white";
  const subClass = "text-xs text-muted mt-0.5";

  return (
    <div className="px-4 pt-4 pb-8 space-y-6">
      <h1 className="text-xl font-black text-white">Settings</h1>

      {/* Account */}
      <div>
        <h2 className="text-xs font-bold text-muted uppercase tracking-wider mb-3">Account</h2>
        <div className={sectionClass}>
          <div className={rowClass}>
            <div>
              <p className={labelClass}>Email</p>
              <p className={subClass}>{userEmail}</p>
            </div>
          </div>
          <button onClick={signOut} className={`${rowClass} w-full text-left hover:bg-surface-2 transition-colors`}>
            <div className="flex items-center gap-3 text-danger">
              <LogOut size={16} />
              <span className="text-sm font-medium">Sign Out</span>
            </div>
          </button>
        </div>
      </div>

      {/* WHOOP */}
      <div>
        <h2 className="text-xs font-bold text-muted uppercase tracking-wider mb-3">WHOOP Integration</h2>
        <div className={sectionClass}>
          <div className={rowClass}>
            <div className="flex items-center gap-3">
              <div className={`w-2 h-2 rounded-full ${whoopConnected ? "bg-accent" : "bg-muted"}`} />
              <div>
                <p className={labelClass}>{whoopConnected ? "Connected" : "Not Connected"}</p>
                <p className={subClass}>
                  {whoopConnected ? "Recovery data syncing" : "Connect to see recovery, HRV & sleep"}
                </p>
              </div>
            </div>
            {whoopConnected ? (
              <button onClick={disconnectWhoop} className="text-xs text-danger font-medium border border-danger/30 px-3 py-1.5 rounded-lg">
                Disconnect
              </button>
            ) : (
              <button onClick={connectWhoop} className="text-xs text-black bg-accent font-bold px-3 py-1.5 rounded-lg">
                Connect
              </button>
            )}
          </div>
          {whoopConnected && (
            <div className={rowClass}>
              <div>
                <p className={labelClass}>Sync Data</p>
                <p className={subClass}>Pull latest from WHOOP</p>
              </div>
              <button
                onClick={syncWhoop}
                disabled={syncing}
                className="text-xs text-accent border border-accent/30 px-3 py-1.5 rounded-lg font-medium disabled:opacity-50"
              >
                {syncing ? "Syncing…" : syncMsg || "Sync Now"}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Notifications */}
      <div>
        <h2 className="text-xs font-bold text-muted uppercase tracking-wider mb-3">Notifications</h2>
        <div className={sectionClass}>
          <div className={rowClass}>
            <div>
              <p className={labelClass}>Habit Reminders</p>
              <p className={subClass}>Daily reminder to log habits</p>
            </div>
            <button
              onClick={() => saveNotificationSettings(settings.habit_reminder_time ?? "", !settings.notifications_enabled)}
              className={`w-12 h-6 rounded-full transition-colors ${settings.notifications_enabled ? "bg-accent" : "bg-surface-2"}`}
            >
              <div className={`w-5 h-5 bg-white rounded-full mx-0.5 transition-transform ${settings.notifications_enabled ? "translate-x-6" : "translate-x-0"}`} />
            </button>
          </div>
          {settings.notifications_enabled && (
            <div className={rowClass}>
              <p className={labelClass}>Reminder Time</p>
              <input
                type="time"
                value={settings.habit_reminder_time ?? "20:00"}
                onChange={(e) => saveNotificationSettings(e.target.value, settings.notifications_enabled ?? true)}
                className="bg-background border border-subtle rounded-lg px-3 py-1.5 text-white text-sm outline-none focus:border-accent"
                style={{ colorScheme: "dark" }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Habits */}
      <div>
        <h2 className="text-xs font-bold text-muted uppercase tracking-wider mb-3">Habits</h2>
        <div className={sectionClass}>
          {habits.map((h) => (
            <div key={h.id} className={rowClass}>
              <p className="text-sm text-white flex-1">{h.name}</p>
              <button onClick={() => deleteHabit(h.id)} className="text-muted hover:text-danger transition-colors p-1">
                <Trash2 size={14} />
              </button>
            </div>
          ))}

          {showAddHabit ? (
            <div className="p-3 space-y-2">
              <input
                type="text"
                value={newHabitName}
                onChange={(e) => setNewHabitName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addHabit()}
                placeholder="New habit name..."
                autoFocus
                className="w-full bg-background border border-subtle rounded-xl px-3 py-2 text-white text-sm outline-none focus:border-accent"
              />
              <div className="flex gap-2">
                <button onClick={addHabit} className="flex-1 bg-accent text-black font-bold py-2 rounded-lg text-sm">Add</button>
                <button onClick={() => { setShowAddHabit(false); setNewHabitName(""); }} className="px-4 text-muted text-sm">Cancel</button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setShowAddHabit(true)}
              className="w-full flex items-center gap-2 px-4 py-3 text-sm text-muted hover:text-white transition-colors"
            >
              <Plus size={14} />
              Add habit
            </button>
          )}
        </div>
      </div>

      {/* About */}
      <div>
        <h2 className="text-xs font-bold text-muted uppercase tracking-wider mb-3">About</h2>
        <div className={sectionClass}>
          <div className="px-4 py-4">
            <p className="text-sm font-black text-white tracking-[0.15em]">M.O.N.D.A.Y</p>
            <p className="text-[11px] text-muted mt-1">Mindset-Oriented Nexus for Discipline, Accountability &amp; Yield</p>
            <div className="mt-3 space-y-1">
              <p className="text-xs text-muted"><span className="text-accent font-black">M</span> &mdash; Mindset</p>
              <p className="text-xs text-muted"><span className="text-accent font-black">O</span> &mdash; Oriented</p>
              <p className="text-xs text-muted"><span className="text-accent font-black">N</span> &mdash; Nexus</p>
              <p className="text-xs text-muted"><span className="text-accent font-black">D</span> &mdash; Discipline</p>
              <p className="text-xs text-muted"><span className="text-accent font-black">A</span> &mdash; Accountability</p>
              <p className="text-xs text-muted"><span className="text-accent font-black">Y</span> &mdash; Yield</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
