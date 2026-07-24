export type Json = string | number | boolean | null | { [key: string]: Json } | Json[];

export interface Database {
  public: {
    Tables: {
      habits: {
        Row: Habit;
        Insert: Omit<Habit, "id" | "created_at">;
        Update: Partial<Omit<Habit, "id" | "created_at">>;
      };
      habit_logs: {
        Row: HabitLog;
        Insert: Omit<HabitLog, "id" | "created_at">;
        Update: Partial<Omit<HabitLog, "id" | "created_at">>;
      };
      body_metrics: {
        Row: BodyMetrics;
        Insert: Omit<BodyMetrics, "id" | "created_at">;
        Update: Partial<Omit<BodyMetrics, "id" | "created_at">>;
      };
      exercises: {
        Row: Exercise;
        Insert: Omit<Exercise, "id" | "created_at">;
        Update: Partial<Omit<Exercise, "id" | "created_at">>;
      };
      sessions: {
        Row: Session;
        Insert: Omit<Session, "id" | "created_at">;
        Update: Partial<Omit<Session, "id" | "created_at">>;
      };
      sets: {
        Row: SetRow;
        Insert: Omit<SetRow, "id" | "created_at">;
        Update: Partial<Omit<SetRow, "id" | "created_at">>;
      };
      todos: {
        Row: Todo;
        Insert: Omit<Todo, "id" | "created_at">;
        Update: Partial<Omit<Todo, "id" | "created_at">>;
      };
      journal_entries: {
        Row: JournalEntry;
        Insert: Omit<JournalEntry, "id" | "created_at">;
        Update: Partial<Omit<JournalEntry, "id" | "created_at">>;
      };
      deals: {
        Row: Deal;
        Insert: Omit<Deal, "id" | "created_at">;
        Update: Partial<Omit<Deal, "id" | "created_at">>;
      };
      research_log: {
        Row: ResearchEntry;
        Insert: Omit<ResearchEntry, "id" | "created_at">;
        Update: Partial<Omit<ResearchEntry, "id" | "created_at">>;
      };
      meetings: {
        Row: Meeting;
        Insert: Omit<Meeting, "id" | "created_at">;
        Update: Partial<Omit<Meeting, "id" | "created_at">>;
      };
      whoop_tokens: {
        Row: WhoopToken;
        Insert: Omit<WhoopToken, "id" | "created_at">;
        Update: Partial<Omit<WhoopToken, "id" | "created_at">>;
      };
      whoop_data: {
        Row: WhoopData;
        Insert: Omit<WhoopData, "id" | "created_at">;
        Update: Partial<Omit<WhoopData, "id" | "created_at">>;
      };
      user_settings: {
        Row: UserSettings;
        Insert: Omit<UserSettings, "id" | "created_at">;
        Update: Partial<Omit<UserSettings, "id" | "created_at">>;
      };
    };
  };
}

export interface Habit {
  id: string;
  user_id: string;
  name: string;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

export interface HabitLog {
  id: string;
  user_id: string;
  habit_id: string;
  date: string;
  completed: boolean;
  created_at: string;
}

export interface BodyMetrics {
  id: string;
  user_id: string;
  date: string;
  weight_lbs: number | null;
  calories: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  energy_level: number | null;
  mood: number | null;
  stress_level: number | null;
  sleep_quality: number | null;
  created_at: string;
}

export interface Exercise {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
}

export interface Session {
  id: string;
  user_id: string;
  date: string;
  notes: string | null;
  created_at: string;
}

export interface SetRow {
  id: string;
  user_id: string;
  session_id: string;
  exercise_id: string;
  set_number: number;
  weight_lbs: number;
  reps: number;
  created_at: string;
}

export type Priority = "high" | "medium" | "low";
export type TaskCategory = "personal" | "work" | "health";

export interface Todo {
  id: string;
  user_id: string;
  title: string;
  due_date: string | null;
  priority: Priority;
  category: TaskCategory;
  completed: boolean;
  completed_at: string | null;
  created_at: string;
}

export interface JournalEntry {
  id: string;
  user_id: string;
  date: string;
  energy_rating: number | null;
  biggest_win: string | null;
  main_blocker: string | null;
  intentions: string | null;
  notes: string | null;
  created_at: string;
}

export type DealStage = "sourcing" | "diligence" | "negotiation" | "closed" | "passed";
export type ConvictionLevel = "high" | "medium" | "low";

export interface Deal {
  id: string;
  user_id: string;
  name: string;
  stage: DealStage;
  value: number | null;
  next_action: string | null;
  next_action_date: string | null;
  notes: string | null;
  created_at: string;
}

export interface ResearchEntry {
  id: string;
  user_id: string;
  ticker: string | null;
  company: string;
  thesis: string | null;
  conviction: ConvictionLevel;
  notes: string | null;
  date: string;
  created_at: string;
}

export interface Meeting {
  id: string;
  user_id: string;
  date: string;
  attendees: string | null;
  company: string | null;
  deal_id: string | null;
  key_takeaways: string | null;
  action_items: string | null;
  follow_up_date: string | null;
  needs_follow_up: boolean;
  created_at: string;
}

export interface WhoopToken {
  id: string;
  user_id: string;
  access_token: string;
  refresh_token: string;
  expires_at: string;
  created_at: string;
}

export interface WhoopData {
  id: string;
  user_id: string;
  date: string;
  recovery_score: number | null;
  hrv: number | null;
  resting_heart_rate: number | null;
  sleep_performance: number | null;
  sleep_duration_hours: number | null;
  strain: number | null;
  created_at: string;
}

export interface UserSettings {
  id: string;
  user_id: string;
  habit_reminder_time: string | null;
  notifications_enabled: boolean;
  created_at: string;
}

export interface HabitWithCompletion extends Habit {
  completed: boolean;
}
