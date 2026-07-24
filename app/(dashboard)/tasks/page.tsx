"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { format, isBefore, isToday, startOfDay, parseISO } from "date-fns";
import { Plus, Check, Trash2, X } from "lucide-react";
import type { Todo, Priority, TaskCategory } from "@/types";

type Filter = "all" | "today" | "high" | "overdue" | "completed";

const PRIORITY_TEXT: Record<Priority, string> = {
  high: "text-danger",
  medium: "text-warn",
  low: "text-muted",
};

function isOverdue(todo: Todo) {
  if (!todo.due_date || todo.completed) return false;
  const due = startOfDay(parseISO(todo.due_date));
  const now = startOfDay(new Date());
  return isBefore(due, now) && !isToday(parseISO(todo.due_date));
}

function isDueToday(todo: Todo) {
  if (!todo.due_date) return false;
  return isToday(parseISO(todo.due_date));
}

export default function TasksPage() {
  const [tasks, setTasks] = useState<Todo[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [showAdd, setShowAdd] = useState(false);
  const [completing, setCompleting] = useState<string | null>(null);

  // New task form
  const [newTitle, setNewTitle] = useState("");
  const [newDue, setNewDue] = useState("");
  const [newPriority, setNewPriority] = useState<Priority>("medium");
  const [newCategory, setNewCategory] = useState<TaskCategory>("personal");

  const supabase = createClient();

  const fetchTasks = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setUserId(user.id);

    const { data } = await supabase
      .from("todos")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    setTasks(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchTasks(); }, [fetchTasks]);

  const addTask = async () => {
    if (!newTitle.trim()) return;

    const optimistic: Todo = {
      id: `temp-${Date.now()}`,
      user_id: userId,
      title: newTitle.trim(),
      due_date: newDue || null,
      priority: newPriority,
      category: newCategory,
      completed: false,
      completed_at: null,
      created_at: new Date().toISOString(),
    };

    // Optimistic insert
    setTasks((p) => [optimistic, ...p]);
    setShowAdd(false);
    setNewTitle("");
    setNewDue("");
    setNewPriority("medium");
    setNewCategory("personal");

    const { data, error } = await supabase
      .from("todos")
      .insert({
        user_id: userId,
        title: optimistic.title,
        due_date: optimistic.due_date,
        priority: optimistic.priority,
        category: optimistic.category,
      })
      .select()
      .single();

    if (error || !data) {
      console.error("Add task failed:", error?.message);
      setTasks((p) => p.filter((t) => t.id !== optimistic.id));
      if (error) alert("Could not save task: " + error.message);
      return;
    }
    setTasks((p) => p.map((t) => t.id === optimistic.id ? data : t));
  };

  const completeTask = async (task: Todo) => {
    setCompleting(task.id);
    const updated = { ...task, completed: !task.completed, completed_at: !task.completed ? new Date().toISOString() : null };
    setTasks((p) => p.map((t) => t.id === task.id ? updated : t));
    await supabase
      .from("todos")
      .update({ completed: updated.completed, completed_at: updated.completed_at })
      .eq("id", task.id);
    setTimeout(() => setCompleting(null), 300);
  };

  const deleteTask = async (id: string) => {
    setTasks((p) => p.filter((t) => t.id !== id));
    await supabase.from("todos").delete().eq("id", id);
  };

  const filteredTasks = tasks.filter((t) => {
    switch (filter) {
      case "today": return isDueToday(t) && !t.completed;
      case "high": return t.priority === "high" && !t.completed;
      case "overdue": return isOverdue(t);
      case "completed": return t.completed;
      default: return true;
    }
  });

  const incomplete = filteredTasks.filter((t) => !t.completed);
  const complete = filteredTasks.filter((t) => t.completed);
  const sorted = [
    ...incomplete.sort((a, b) => {
      const po: Record<Priority, number> = { high: 0, medium: 1, low: 2 };
      return po[a.priority] - po[b.priority];
    }),
    ...complete,
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const filters: { key: Filter; label: string }[] = [
    { key: "all", label: "All" },
    { key: "today", label: "Today" },
    { key: "high", label: "High" },
    { key: "overdue", label: "Overdue" },
    { key: "completed", label: "Done" },
  ];

  return (
    <div className="px-4 pt-4 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-black text-white">Tasks</h1>
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-1.5 bg-accent text-black font-bold px-3 py-2 rounded-xl text-sm"
        >
          <Plus size={14} />
          Add
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {filters.map(({ key, label }) => {
          const count = tasks.filter((t) => {
            switch (key) {
              case "today": return isDueToday(t) && !t.completed;
              case "high": return t.priority === "high" && !t.completed;
              case "overdue": return isOverdue(t);
              case "completed": return t.completed;
              default: return !t.completed;
            }
          }).length;
          return (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`flex-shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                filter === key
                  ? "bg-accent text-black"
                  : "bg-surface border border-subtle text-muted"
              }`}
            >
              {label}
              {count > 0 && (
                <span className={`ml-1.5 ${filter === key ? "text-black/60" : "text-muted"}`}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Task List */}
      {sorted.length === 0 ? (
        <div className="bg-surface border border-subtle rounded-2xl p-8 text-center">
          <p className="text-muted text-sm">
            {filter === "completed" ? "No completed tasks" : "No tasks here"}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {sorted.map((task) => {
            const overdue = isOverdue(task);
            const dueToday = isDueToday(task);
            const isAnimating = completing === task.id;

            return (
              <div
                key={task.id}
                className={`flex items-center gap-3 bg-surface border rounded-xl p-3.5 transition-all duration-200 ${
                  overdue ? "border-danger/40" : "border-subtle"
                } ${task.completed ? "opacity-50" : ""} ${isAnimating ? "scale-[0.98]" : ""}`}
              >
                <button
                  onClick={() => completeTask(task)}
                  className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
                    task.completed
                      ? "bg-accent border-accent"
                      : "border-[#333] hover:border-accent"
                  }`}
                >
                  {task.completed && <Check size={11} className="text-black" strokeWidth={3} />}
                </button>

                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-medium ${task.completed ? "line-through text-muted" : "text-white"}`}>
                    {task.title}
                  </p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className={`text-[10px] font-medium capitalize ${PRIORITY_TEXT[task.priority]}`}>
                      {task.priority}
                    </span>
                    {task.due_date && (
                      <span className={`text-[10px] ${overdue ? "text-danger font-bold" : dueToday ? "text-warn" : "text-muted"}`}>
                        {overdue ? "Overdue · " : dueToday ? "Today · " : ""}
                        {format(parseISO(task.due_date), "MMM d")}
                      </span>
                    )}
                    <span className="text-[10px] text-muted capitalize">{task.category}</span>
                  </div>
                </div>

                <button
                  onClick={() => deleteTask(task.id)}
                  className="text-muted hover:text-danger transition-colors p-1 flex-shrink-0"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Task Modal */}
      {showAdd && (
        <div
          className="fixed inset-0 bg-black/80 flex items-end z-50"
          onClick={() => setShowAdd(false)}
        >
          <div
            className="w-full max-w-app mx-auto bg-surface border-t border-subtle rounded-t-2xl p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-white">New Task</h3>
              <button onClick={() => setShowAdd(false)} className="text-muted hover:text-white">
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addTask()}
                placeholder="Task title..."
                autoFocus
                className="w-full bg-background border border-subtle rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-accent"
              />

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] text-muted uppercase font-medium block mb-1.5">Priority</label>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as Priority)}
                    className="w-full bg-background border border-subtle rounded-xl px-3 py-2.5 text-white text-sm outline-none focus:border-accent"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-muted uppercase font-medium block mb-1.5">Category</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as TaskCategory)}
                    className="w-full bg-background border border-subtle rounded-xl px-3 py-2.5 text-white text-sm outline-none focus:border-accent"
                  >
                    <option value="personal">Personal</option>
                    <option value="work">Work</option>
                    <option value="health">Health</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[10px] text-muted uppercase font-medium block mb-1.5">Due Date</label>
                <input
                  type="date"
                  value={newDue}
                  onChange={(e) => setNewDue(e.target.value)}
                  className="w-full bg-background border border-subtle rounded-xl px-3 py-2.5 text-white text-sm outline-none focus:border-accent"
                  style={{ colorScheme: "dark" }}
                />
              </div>

              <button
                onClick={addTask}
                disabled={!newTitle.trim()}
                className="w-full bg-accent text-black font-bold py-3 rounded-xl disabled:opacity-40 transition-opacity"
              >
                Add Task
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
