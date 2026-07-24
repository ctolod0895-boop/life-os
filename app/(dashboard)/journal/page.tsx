"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { format, subDays, parseISO } from "date-fns";
import { ChevronLeft, ChevronRight, Save } from "lucide-react";
import type { JournalEntry } from "@/types";

function RatingRow({ label, value, onChange }: { label: string; value: number | null; onChange: (v: number) => void }) {
  return (
    <div className="space-y-2">
      <label className="text-sm font-medium text-muted">{label}</label>
      <div className="flex gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            onClick={() => onChange(n)}
            className={`flex-1 h-10 rounded-xl text-sm font-bold transition-all ${
              value === n ? "bg-accent text-black scale-105" : "bg-surface-2 text-muted hover:bg-[#222]"
            }`}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}

function TextPrompt({
  label, placeholder, value, onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-2">
      <label className="text-sm font-medium text-muted">{label}</label>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={3}
        className="w-full bg-background border border-subtle rounded-xl px-4 py-3 text-white text-sm resize-none outline-none focus:border-accent transition-colors leading-relaxed"
      />
    </div>
  );
}

export default function JournalPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [userId, setUserId] = useState("");
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [pastEntries, setPastEntries] = useState<JournalEntry[]>([]);

  const [entry, setEntry] = useState({
    energy_rating: null as number | null,
    biggest_win: "",
    main_blocker: "",
    intentions: "",
    notes: "",
  });

  const supabase = createClient();
  const dateStr = format(selectedDate, "yyyy-MM-dd");

  const fetchData = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setUserId(user.id);

    const [entryRes, pastRes] = await Promise.all([
      supabase.from("journal_entries").select("*").eq("user_id", user.id).eq("date", dateStr).maybeSingle(),
      supabase.from("journal_entries").select("*").eq("user_id", user.id).order("date", { ascending: false }).limit(30),
    ]);

    if (entryRes.data) {
      setEntry({
        energy_rating: entryRes.data.energy_rating,
        biggest_win: entryRes.data.biggest_win ?? "",
        main_blocker: entryRes.data.main_blocker ?? "",
        intentions: entryRes.data.intentions ?? "",
        notes: entryRes.data.notes ?? "",
      });
    } else {
      setEntry({ energy_rating: null, biggest_win: "", main_blocker: "", intentions: "", notes: "" });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    setPastEntries((pastRes.data ?? []).filter((e: any) => e.date !== dateStr));
    setLoading(false);
  }, [dateStr]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const save = async () => {
    setSaving(true);
    const { error } = await supabase.from("journal_entries").upsert(
      {
        user_id: userId,
        date: dateStr,
        energy_rating: entry.energy_rating,
        biggest_win: entry.biggest_win || null,
        main_blocker: entry.main_blocker || null,
        intentions: entry.intentions || null,
        notes: entry.notes || null,
      },
      { onConflict: "user_id,date" }
    );
    setSaving(false);
    if (error) {
      console.error("Journal save failed:", error.message);
      alert("Could not save journal: " + error.message);
      return;
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const isToday = dateStr === format(new Date(), "yyyy-MM-dd");

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="px-4 pt-4 space-y-5">
      {/* Header with date navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => setSelectedDate((d) => subDays(d, 1))}
          className="p-1.5 text-muted hover:text-white transition-colors"
        >
          <ChevronLeft size={18} />
        </button>
        <div className="text-center">
          <h1 className="text-lg font-black text-white">
            {isToday ? "Today's Journal" : format(selectedDate, "MMMM d")}
          </h1>
          <p className="text-xs text-muted">{format(selectedDate, "EEEE")}</p>
        </div>
        <button
          onClick={() => setSelectedDate((d) => { const n = new Date(d); n.setDate(n.getDate() + 1); return n; })}
          disabled={isToday}
          className="p-1.5 text-muted hover:text-white transition-colors disabled:opacity-30"
        >
          <ChevronRight size={18} />
        </button>
      </div>

      {/* Entry form */}
      <div className="space-y-5">
        <RatingRow
          label="Energy today (1–5)"
          value={entry.energy_rating}
          onChange={(v) => setEntry((p) => ({ ...p, energy_rating: v }))}
        />

        <TextPrompt
          label="Biggest win today"
          placeholder="What went well? What are you proud of?"
          value={entry.biggest_win}
          onChange={(v) => setEntry((p) => ({ ...p, biggest_win: v }))}
        />

        <TextPrompt
          label="Main blocker or challenge"
          placeholder="What held you back? What was hard?"
          value={entry.main_blocker}
          onChange={(v) => setEntry((p) => ({ ...p, main_blocker: v }))}
        />

        <TextPrompt
          label="Intentions for tomorrow"
          placeholder="What do you want to accomplish tomorrow?"
          value={entry.intentions}
          onChange={(v) => setEntry((p) => ({ ...p, intentions: v }))}
        />

        <TextPrompt
          label="Notes"
          placeholder="Anything else on your mind..."
          value={entry.notes}
          onChange={(v) => setEntry((p) => ({ ...p, notes: v }))}
        />

        <button
          onClick={save}
          disabled={saving}
          className={`w-full flex items-center justify-center gap-2 font-bold py-3.5 rounded-xl transition-all ${
            saved ? "bg-accent/20 text-accent" : "bg-accent text-black"
          }`}
        >
          <Save size={15} />
          {saved ? "Saved!" : saving ? "Saving…" : "Save Entry"}
        </button>
      </div>

      {/* Past entries */}
      {pastEntries.length > 0 && (
        <div>
          <h2 className="text-xs font-bold text-muted uppercase tracking-wider mb-3">Past Entries</h2>
          <div className="space-y-2">
            {pastEntries.map((e) => (
              <button
                key={e.id}
                onClick={() => setSelectedDate(parseISO(e.date))}
                className="w-full bg-surface border border-subtle rounded-xl p-4 text-left hover:bg-surface-2 transition-colors"
              >
                <div className="flex items-center justify-between mb-1">
                  <p className="text-sm font-medium text-white">
                    {format(parseISO(e.date), "EEEE, MMM d")}
                  </p>
                  {e.energy_rating && (
                    <span className="text-xs text-accent font-bold">Energy: {e.energy_rating}/5</span>
                  )}
                </div>
                {e.biggest_win && (
                  <p className="text-xs text-muted truncate">{e.biggest_win}</p>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
