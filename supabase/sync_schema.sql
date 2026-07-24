-- ============================================================
-- Idempotent schema sync for dashboard-v2
-- Safe to run as many times as you want. Run in Supabase SQL Editor.
-- ============================================================

create extension if not exists "pgcrypto";

-- ---------- ENUMS ----------
do $$ begin create type priority_level   as enum ('high','medium','low'); exception when duplicate_object then null; end $$;
do $$ begin create type task_category    as enum ('personal','work','health'); exception when duplicate_object then null; end $$;
do $$ begin create type deal_stage       as enum ('sourcing','diligence','negotiation','closed','passed'); exception when duplicate_object then null; end $$;
do $$ begin create type conviction_level as enum ('high','medium','low'); exception when duplicate_object then null; end $$;

-- ---------- TABLES ----------
create table if not exists habits (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  is_active boolean default true not null,
  sort_order integer default 0 not null,
  created_at timestamp with time zone default now() not null
);

create table if not exists habit_logs (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  habit_id uuid references habits(id) on delete cascade not null,
  date date not null,
  completed boolean default false not null,
  created_at timestamp with time zone default now() not null,
  unique(user_id, habit_id, date)
);

create table if not exists body_metrics (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  date date not null,
  weight_lbs numeric(5,1),
  calories integer,
  protein_g integer,
  carbs_g integer,
  fat_g integer,
  energy_level integer check (energy_level between 1 and 5),
  mood integer check (mood between 1 and 5),
  stress_level integer check (stress_level between 1 and 5),
  sleep_quality integer check (sleep_quality between 1 and 5),
  created_at timestamp with time zone default now() not null,
  unique(user_id, date)
);

create table if not exists exercises (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  created_at timestamp with time zone default now() not null
);

create table if not exists sessions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  date date not null,
  notes text,
  created_at timestamp with time zone default now() not null
);

create table if not exists sets (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  session_id uuid references sessions(id) on delete cascade not null,
  exercise_id uuid references exercises(id) on delete cascade not null,
  set_number integer not null,
  weight_lbs numeric(6,1) not null,
  reps integer not null,
  created_at timestamp with time zone default now() not null
);

create table if not exists todos (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  title text not null,
  due_date date,
  priority priority_level default 'medium',
  category task_category default 'personal',
  completed boolean default false not null,
  completed_at timestamp with time zone,
  created_at timestamp with time zone default now() not null
);

create table if not exists journal_entries (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  date date not null,
  energy_rating integer check (energy_rating between 1 and 5),
  biggest_win text,
  main_blocker text,
  intentions text,
  notes text,
  created_at timestamp with time zone default now() not null,
  unique(user_id, date)
);

create table if not exists deals (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  stage deal_stage default 'sourcing',
  value numeric(15,2),
  next_action text,
  next_action_date date,
  notes text,
  created_at timestamp with time zone default now() not null
);

create table if not exists research_log (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  ticker text,
  company text not null,
  thesis text,
  conviction conviction_level default 'medium',
  notes text,
  date date default current_date,
  created_at timestamp with time zone default now() not null
);

create table if not exists meetings (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  date date not null,
  attendees text,
  company text,
  deal_id uuid references deals(id) on delete set null,
  key_takeaways text,
  action_items text,
  follow_up_date date,
  needs_follow_up boolean default false,
  created_at timestamp with time zone default now() not null
);

create table if not exists whoop_tokens (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null unique,
  access_token text not null,
  refresh_token text not null,
  expires_at timestamp with time zone not null,
  created_at timestamp with time zone default now() not null
);

create table if not exists whoop_data (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  date date not null,
  recovery_score integer,
  hrv numeric(6,2),
  resting_heart_rate integer,
  sleep_performance integer,
  sleep_duration_hours numeric(4,2),
  strain numeric(4,2),
  created_at timestamp with time zone default now() not null,
  unique(user_id, date)
);

create table if not exists notification_subscriptions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  subscription_json jsonb not null,
  created_at timestamp with time zone default now() not null
);

create table if not exists user_settings (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null unique,
  habit_reminder_time time,
  notifications_enabled boolean default false not null,
  created_at timestamp with time zone default now() not null
);

-- ---------- BACKFILL COLUMNS (for tables that pre-existed without newer columns) ----------
alter table todos        add column if not exists priority priority_level default 'medium';
alter table todos        add column if not exists category task_category default 'personal';
alter table todos        add column if not exists completed_at timestamp with time zone;
alter table body_metrics add column if not exists energy_level integer;
alter table body_metrics add column if not exists mood integer;
alter table body_metrics add column if not exists stress_level integer;
alter table body_metrics add column if not exists sleep_quality integer;

-- ---------- ROW LEVEL SECURITY + POLICIES (idempotent) ----------
do $$
declare tbl text;
begin
  foreach tbl in array array[
    'habits','habit_logs','body_metrics','exercises','sessions','sets',
    'todos','journal_entries','deals','research_log','meetings',
    'whoop_tokens','whoop_data','notification_subscriptions','user_settings'
  ]
  loop
    execute format('alter table %1$s enable row level security', tbl);
    execute format('drop policy if exists "user_owns_%1$s" on %1$s', tbl);
    execute format(
      'create policy "user_owns_%1$s" on %1$s for all using (auth.uid() = user_id) with check (auth.uid() = user_id)',
      tbl
    );
  end loop;
end $$;

notify pgrst, 'reload schema';
