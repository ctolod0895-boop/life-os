"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { format, parseISO } from "date-fns";
import { Plus, X, Flag, Trash2 } from "lucide-react";
import type { Deal, DealStage, ResearchEntry, ConvictionLevel, Meeting } from "@/types";

type Tab = "deals" | "research" | "meetings";

const STAGES: DealStage[] = ["sourcing", "diligence", "negotiation", "closed", "passed"];
const STAGE_COLOR: Record<DealStage, string> = {
  sourcing: "text-muted border-muted",
  diligence: "text-warn border-warn",
  negotiation: "text-accent border-accent",
  closed: "text-blue-400 border-blue-400",
  passed: "text-danger border-danger",
};

const CONVICTION_COLOR: Record<ConvictionLevel, string> = {
  high: "text-accent",
  medium: "text-warn",
  low: "text-muted",
};

export default function WorkPage() {
  const [tab, setTab] = useState<Tab>("deals");
  const [userId, setUserId] = useState("");
  const [loading, setLoading] = useState(true);

  const [deals, setDeals] = useState<Deal[]>([]);
  const [research, setResearch] = useState<ResearchEntry[]>([]);
  const [meetings, setMeetings] = useState<Meeting[]>([]);

  const [stageFilter, setStageFilter] = useState<DealStage | "all">("all");
  const [convictionFilter, setConvictionFilter] = useState<ConvictionLevel | "all">("all");

  // Modals
  const [showAddDeal, setShowAddDeal] = useState(false);
  const [showAddResearch, setShowAddResearch] = useState(false);
  const [showAddMeeting, setShowAddMeeting] = useState(false);

  // Deal form
  const [dealForm, setDealForm] = useState({ name: "", stage: "sourcing" as DealStage, value: "", next_action: "", next_action_date: "", notes: "" });

  // Research form
  const [researchForm, setResearchForm] = useState({ ticker: "", company: "", thesis: "", conviction: "medium" as ConvictionLevel, notes: "" });

  // Meeting form
  const [meetingForm, setMeetingForm] = useState({ date: "", attendees: "", company: "", key_takeaways: "", action_items: "", follow_up_date: "", needs_follow_up: false });

  const supabase = createClient();

  const fetchData = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setUserId(user.id);

    const [dRes, rRes, mRes] = await Promise.all([
      supabase.from("deals").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
      supabase.from("research_log").select("*").eq("user_id", user.id).order("date", { ascending: false }),
      supabase.from("meetings").select("*").eq("user_id", user.id).order("date", { ascending: false }),
    ]);

    setDeals(dRes.data ?? []);
    setResearch(rRes.data ?? []);
    setMeetings(mRes.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const addDeal = async () => {
    if (!dealForm.name.trim()) return;
    const { data, error: dealErr } = await supabase
      .from("deals")
      .insert({
        user_id: userId,
        name: dealForm.name.trim(),
        stage: dealForm.stage,
        value: dealForm.value ? parseFloat(dealForm.value) : null,
        next_action: dealForm.next_action || null,
        next_action_date: dealForm.next_action_date || null,
        notes: dealForm.notes || null,
      })
      .select()
      .single();
    if (dealErr || !data) {
      console.error("Add deal failed:", dealErr?.message);
      if (dealErr) alert("Could not add deal: " + dealErr.message);
      return;
    }
    setDeals((p) => [data, ...p]);
    setShowAddDeal(false);
    setDealForm({ name: "", stage: "sourcing", value: "", next_action: "", next_action_date: "", notes: "" });
  };

  const updateDealStage = async (id: string, stage: DealStage) => {
    setDeals((p) => p.map((d) => d.id === id ? { ...d, stage } : d));
    await supabase.from("deals").update({ stage }).eq("id", id);
  };

  const deleteDeal = async (id: string) => {
    setDeals((p) => p.filter((d) => d.id !== id));
    await supabase.from("deals").delete().eq("id", id);
  };

  const addResearch = async () => {
    if (!researchForm.company.trim()) return;
    const { data, error: resErr } = await supabase
      .from("research_log")
      .insert({
        user_id: userId,
        ticker: researchForm.ticker || null,
        company: researchForm.company.trim(),
        thesis: researchForm.thesis || null,
        conviction: researchForm.conviction,
        notes: researchForm.notes || null,
        date: format(new Date(), "yyyy-MM-dd"),
      })
      .select()
      .single();
    if (resErr || !data) {
      console.error("Add research failed:", resErr?.message);
      if (resErr) alert("Could not add research: " + resErr.message);
      return;
    }
    setResearch((p) => [data, ...p]);
    setShowAddResearch(false);
    setResearchForm({ ticker: "", company: "", thesis: "", conviction: "medium", notes: "" });
  };

  const addMeeting = async () => {
    if (!meetingForm.date) return;
    const { data, error: meetErr } = await supabase
      .from("meetings")
      .insert({
        user_id: userId,
        date: meetingForm.date,
        attendees: meetingForm.attendees || null,
        company: meetingForm.company || null,
        key_takeaways: meetingForm.key_takeaways || null,
        action_items: meetingForm.action_items || null,
        follow_up_date: meetingForm.follow_up_date || null,
        needs_follow_up: meetingForm.needs_follow_up,
      })
      .select()
      .single();
    if (meetErr || !data) {
      console.error("Add meeting failed:", meetErr?.message);
      if (meetErr) alert("Could not log meeting: " + meetErr.message);
      return;
    }
    setMeetings((p) => [data, ...p]);
    setShowAddMeeting(false);
    setMeetingForm({ date: "", attendees: "", company: "", key_takeaways: "", action_items: "", follow_up_date: "", needs_follow_up: false });
  };

  const filteredDeals = stageFilter === "all" ? deals : deals.filter((d) => d.stage === stageFilter);
  const filteredResearch = convictionFilter === "all" ? research : research.filter((r) => r.conviction === convictionFilter);
  const pendingFollowUps = meetings.filter((m) => m.needs_follow_up);

  const inputClass = "w-full bg-background border border-subtle rounded-xl px-3 py-2.5 text-white text-sm outline-none focus:border-accent";
  const labelClass = "text-[10px] text-muted uppercase font-medium block mb-1";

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
        <h1 className="text-xl font-black text-white">Work</h1>
        <button
          onClick={() => {
            if (tab === "deals") setShowAddDeal(true);
            if (tab === "research") setShowAddResearch(true);
            if (tab === "meetings") setShowAddMeeting(true);
          }}
          className="flex items-center gap-1.5 bg-accent text-black font-bold px-3 py-2 rounded-xl text-sm"
        >
          <Plus size={14} />
          Add
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        {(["deals", "research", "meetings"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-xl text-sm font-medium capitalize transition-colors ${
              tab === t ? "bg-accent text-black" : "bg-surface border border-subtle text-muted"
            }`}
          >
            {t}
            {t === "meetings" && pendingFollowUps.length > 0 && (
              <span className="ml-1.5 bg-danger text-white text-[9px] px-1.5 py-0.5 rounded-full">
                {pendingFollowUps.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* DEALS TAB */}
      {tab === "deals" && (
        <div className="space-y-3">
          {/* Stage filter */}
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {(["all", ...STAGES] as const).map((s) => (
              <button
                key={s}
                onClick={() => setStageFilter(s)}
                className={`flex-shrink-0 px-3 py-1 rounded-lg text-xs font-medium capitalize transition-colors ${
                  stageFilter === s ? "bg-white text-black" : "bg-surface border border-subtle text-muted"
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          {filteredDeals.length === 0 ? (
            <div className="bg-surface border border-subtle rounded-2xl p-8 text-center text-muted text-sm">
              No deals in {stageFilter === "all" ? "pipeline" : stageFilter}
            </div>
          ) : (
            filteredDeals.map((deal) => (
              <div key={deal.id} className="bg-surface border border-subtle rounded-2xl p-4 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-bold text-white">{deal.name}</p>
                    {deal.value && (
                      <p className="text-sm text-muted">
                        ${deal.value.toLocaleString()}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={deal.stage}
                      onChange={(e) => updateDealStage(deal.id, e.target.value as DealStage)}
                      className={`text-xs border rounded-lg px-2 py-1 bg-background capitalize font-medium outline-none ${STAGE_COLOR[deal.stage]}`}
                    >
                      {STAGES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    <button onClick={() => deleteDeal(deal.id)} className="text-muted hover:text-danger p-1">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                {deal.next_action && (
                  <p className="text-xs text-muted">
                    Next: {deal.next_action}
                    {deal.next_action_date && (
                      <span className="text-warn ml-1">({format(parseISO(deal.next_action_date), "MMM d")})</span>
                    )}
                  </p>
                )}
                {deal.notes && <p className="text-xs text-muted">{deal.notes}</p>}
              </div>
            ))
          )}
        </div>
      )}

      {/* RESEARCH TAB */}
      {tab === "research" && (
        <div className="space-y-3">
          <div className="flex gap-1.5">
            {(["all", "high", "medium", "low"] as const).map((c) => (
              <button
                key={c}
                onClick={() => setConvictionFilter(c)}
                className={`px-3 py-1 rounded-lg text-xs font-medium capitalize transition-colors ${
                  convictionFilter === c ? "bg-white text-black" : "bg-surface border border-subtle text-muted"
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          {filteredResearch.map((r) => (
            <div key={r.id} className="bg-surface border border-subtle rounded-2xl p-4">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <div className="flex items-center gap-2">
                    {r.ticker && (
                      <span className="text-xs bg-surface-2 text-accent font-bold px-2 py-0.5 rounded-lg">
                        {r.ticker}
                      </span>
                    )}
                    <p className="font-bold text-white">{r.company}</p>
                  </div>
                  <p className="text-[10px] mt-0.5">
                    <span className={`font-medium uppercase ${CONVICTION_COLOR[r.conviction]}`}>
                      {r.conviction} conviction
                    </span>
                    <span className="text-muted ml-2">{format(parseISO(r.date), "MMM d")}</span>
                  </p>
                </div>
                <button
                  onClick={() => {
                    setResearch((p) => p.filter((x) => x.id !== r.id));
                    supabase.from("research_log").delete().eq("id", r.id);
                  }}
                  className="text-muted hover:text-danger p-1"
                >
                  <Trash2 size={13} />
                </button>
              </div>
              {r.thesis && <p className="text-xs text-muted mb-1">{r.thesis}</p>}
              {r.notes && <p className="text-xs text-muted">{r.notes}</p>}
            </div>
          ))}

          {filteredResearch.length === 0 && (
            <div className="bg-surface border border-subtle rounded-2xl p-8 text-center text-muted text-sm">
              No research entries
            </div>
          )}
        </div>
      )}

      {/* MEETINGS TAB */}
      {tab === "meetings" && (
        <div className="space-y-3">
          {meetings.map((m) => (
            <div
              key={m.id}
              className={`bg-surface border rounded-2xl p-4 ${m.needs_follow_up ? "border-warn/40" : "border-subtle"}`}
            >
              <div className="flex items-start justify-between mb-2">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-white text-sm">
                      {format(parseISO(m.date), "MMM d, yyyy")}
                    </p>
                    {m.needs_follow_up && (
                      <span className="flex items-center gap-1 text-[10px] text-warn font-bold">
                        <Flag size={9} />
                        Follow-up
                      </span>
                    )}
                  </div>
                  {m.company && <p className="text-xs text-muted">{m.company}</p>}
                  {m.attendees && <p className="text-xs text-muted">{m.attendees}</p>}
                </div>
                <button
                  onClick={() => {
                    setMeetings((p) => p.filter((x) => x.id !== m.id));
                    supabase.from("meetings").delete().eq("id", m.id);
                  }}
                  className="text-muted hover:text-danger p-1"
                >
                  <Trash2 size={13} />
                </button>
              </div>
              {m.key_takeaways && (
                <p className="text-xs text-muted mb-1">
                  <span className="text-white font-medium">Takeaways: </span>
                  {m.key_takeaways}
                </p>
              )}
              {m.action_items && (
                <p className="text-xs text-muted">
                  <span className="text-white font-medium">Actions: </span>
                  {m.action_items}
                </p>
              )}
              {m.follow_up_date && (
                <p className="text-xs text-warn mt-1">
                  Follow up by {format(parseISO(m.follow_up_date), "MMM d")}
                </p>
              )}
            </div>
          ))}
          {meetings.length === 0 && (
            <div className="bg-surface border border-subtle rounded-2xl p-8 text-center text-muted text-sm">
              No meetings logged
            </div>
          )}
        </div>
      )}

      {/* ADD DEAL MODAL */}
      {showAddDeal && (
        <div className="fixed inset-0 bg-black/80 flex items-end z-50" onClick={() => setShowAddDeal(false)}>
          <div className="w-full max-w-app mx-auto bg-surface border-t border-subtle rounded-t-2xl p-5 space-y-3 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-white">New Deal</h3>
              <button onClick={() => setShowAddDeal(false)}><X size={18} className="text-muted" /></button>
            </div>
            <div><label className={labelClass}>Deal Name *</label><input value={dealForm.name} onChange={(e) => setDealForm((p) => ({ ...p, name: e.target.value }))} placeholder="Company / Deal name" className={inputClass} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Stage</label>
                <select value={dealForm.stage} onChange={(e) => setDealForm((p) => ({ ...p, stage: e.target.value as DealStage }))} className={inputClass}>
                  {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div><label className={labelClass}>Value ($)</label><input type="number" value={dealForm.value} onChange={(e) => setDealForm((p) => ({ ...p, value: e.target.value }))} placeholder="0" className={inputClass} /></div>
            </div>
            <div><label className={labelClass}>Next Action</label><input value={dealForm.next_action} onChange={(e) => setDealForm((p) => ({ ...p, next_action: e.target.value }))} placeholder="Schedule call..." className={inputClass} /></div>
            <div><label className={labelClass}>Next Action Date</label><input type="date" value={dealForm.next_action_date} onChange={(e) => setDealForm((p) => ({ ...p, next_action_date: e.target.value }))} className={inputClass} style={{ colorScheme: "dark" }} /></div>
            <div><label className={labelClass}>Notes</label><textarea value={dealForm.notes} onChange={(e) => setDealForm((p) => ({ ...p, notes: e.target.value }))} rows={2} className={`${inputClass} resize-none`} /></div>
            <button onClick={addDeal} className="w-full bg-accent text-black font-bold py-3 rounded-xl">Add Deal</button>
          </div>
        </div>
      )}

      {/* ADD RESEARCH MODAL */}
      {showAddResearch && (
        <div className="fixed inset-0 bg-black/80 flex items-end z-50" onClick={() => setShowAddResearch(false)}>
          <div className="w-full max-w-app mx-auto bg-surface border-t border-subtle rounded-t-2xl p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-white">New Research Entry</h3>
              <button onClick={() => setShowAddResearch(false)}><X size={18} className="text-muted" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className={labelClass}>Ticker</label><input value={researchForm.ticker} onChange={(e) => setResearchForm((p) => ({ ...p, ticker: e.target.value }))} placeholder="AAPL" className={inputClass} /></div>
              <div><label className={labelClass}>Company *</label><input value={researchForm.company} onChange={(e) => setResearchForm((p) => ({ ...p, company: e.target.value }))} placeholder="Apple Inc." className={inputClass} /></div>
            </div>
            <div><label className={labelClass}>Conviction</label>
              <select value={researchForm.conviction} onChange={(e) => setResearchForm((p) => ({ ...p, conviction: e.target.value as ConvictionLevel }))} className={inputClass}>
                {(["high", "medium", "low"] as ConvictionLevel[]).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div><label className={labelClass}>Thesis</label><textarea value={researchForm.thesis} onChange={(e) => setResearchForm((p) => ({ ...p, thesis: e.target.value }))} rows={2} placeholder="Why this is interesting..." className={`${inputClass} resize-none`} /></div>
            <div><label className={labelClass}>Notes</label><textarea value={researchForm.notes} onChange={(e) => setResearchForm((p) => ({ ...p, notes: e.target.value }))} rows={2} className={`${inputClass} resize-none`} /></div>
            <button onClick={addResearch} className="w-full bg-accent text-black font-bold py-3 rounded-xl">Add Research</button>
          </div>
        </div>
      )}

      {/* ADD MEETING MODAL */}
      {showAddMeeting && (
        <div className="fixed inset-0 bg-black/80 flex items-end z-50" onClick={() => setShowAddMeeting(false)}>
          <div className="w-full max-w-app mx-auto bg-surface border-t border-subtle rounded-t-2xl p-5 space-y-3 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-white">Log Meeting</h3>
              <button onClick={() => setShowAddMeeting(false)}><X size={18} className="text-muted" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className={labelClass}>Date *</label><input type="date" value={meetingForm.date} onChange={(e) => setMeetingForm((p) => ({ ...p, date: e.target.value }))} className={inputClass} style={{ colorScheme: "dark" }} /></div>
              <div><label className={labelClass}>Company</label><input value={meetingForm.company} onChange={(e) => setMeetingForm((p) => ({ ...p, company: e.target.value }))} className={inputClass} /></div>
            </div>
            <div><label className={labelClass}>Attendees</label><input value={meetingForm.attendees} onChange={(e) => setMeetingForm((p) => ({ ...p, attendees: e.target.value }))} placeholder="John, Jane..." className={inputClass} /></div>
            <div><label className={labelClass}>Key Takeaways</label><textarea value={meetingForm.key_takeaways} onChange={(e) => setMeetingForm((p) => ({ ...p, key_takeaways: e.target.value }))} rows={2} className={`${inputClass} resize-none`} /></div>
            <div><label className={labelClass}>Action Items</label><textarea value={meetingForm.action_items} onChange={(e) => setMeetingForm((p) => ({ ...p, action_items: e.target.value }))} rows={2} className={`${inputClass} resize-none`} /></div>
            <div className="flex items-center gap-3 py-2">
              <input type="checkbox" id="followup" checked={meetingForm.needs_follow_up} onChange={(e) => setMeetingForm((p) => ({ ...p, needs_follow_up: e.target.checked }))} className="w-4 h-4 accent-accent" />
              <label htmlFor="followup" className="text-sm text-white">Needs follow-up</label>
            </div>
            {meetingForm.needs_follow_up && (
              <div><label className={labelClass}>Follow-up Date</label><input type="date" value={meetingForm.follow_up_date} onChange={(e) => setMeetingForm((p) => ({ ...p, follow_up_date: e.target.value }))} className={inputClass} style={{ colorScheme: "dark" }} /></div>
            )}
            <button onClick={addMeeting} className="w-full bg-accent text-black font-bold py-3 rounded-xl">Log Meeting</button>
          </div>
        </div>
      )}
    </div>
  );
}
