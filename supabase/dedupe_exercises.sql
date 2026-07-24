-- ============================================================
-- One-time cleanup: remove duplicate exercises + prevent recurrence.
-- Safe to run once in Supabase SQL Editor.
-- ============================================================

-- 1) Repoint any logged sets from duplicate exercises to the kept (earliest) row
with ranked as (
  select id,
         row_number() over (partition by user_id, name order by created_at, id) as rn,
         first_value(id) over (partition by user_id, name order by created_at, id) as keep_id
  from exercises
)
update sets s
set exercise_id = r.keep_id
from ranked r
where s.exercise_id = r.id and r.rn > 1;

-- 2) Delete the duplicate exercise rows (keep the earliest of each name)
delete from exercises e
using (
  select id from (
    select id, row_number() over (partition by user_id, name order by created_at, id) as rn
    from exercises
  ) t where t.rn > 1
) d
where e.id = d.id;

-- 3) Block duplicates going forward (matches the app's new upsert onConflict)
do $$ begin
  alter table exercises add constraint exercises_user_name_unique unique (user_id, name);
exception when duplicate_object then null; when duplicate_table then null;
end $$;

notify pgrst, 'reload schema';
