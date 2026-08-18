-- ============================================================================
-- Migration 002 — Temps estimé, compteur de reports, déplacement de tâche
-- ============================================================================
-- À exécuter UNE FOIS dans Supabase (SQL Editor), après schema.sql. Sans
-- risque à relancer par erreur (chaque instruction est idempotente).
-- ============================================================================

alter table tasks add column if not exists estimated_minutes int check (estimated_minutes is null or estimated_minutes > 0);
alter table tasks add column if not exists snooze_count int not null default 0;

alter table completions add column if not exists estimated_minutes_snapshot int;

-- ----------------------------------------------------------------------------
-- complete_task : snapshotte aussi le temps estimé au moment de la complétion
-- ----------------------------------------------------------------------------
create or replace function complete_task(
  p_task_id uuid,
  p_completed_on date,
  p_completed_by_member_id uuid
)
returns tasks
language plpgsql
as $$
declare
  v_task tasks;
  v_category_name text;
  v_assignee_name text;
  v_completed_by_name text;
begin
  select * into v_task from tasks where id = p_task_id;
  if not found then
    raise exception 'Tâche introuvable';
  end if;

  select name into v_category_name from categories where id = v_task.category_id;
  select display_name into v_assignee_name from members where id = v_task.assignee_member_id;
  select display_name into v_completed_by_name from members where id = p_completed_by_member_id;

  insert into completions (
    household_id, task_id, task_name_snapshot, category_name_snapshot,
    assigned_to_name_snapshot, completed_by_name_snapshot,
    due_date, completed_on, assigned_to_member_id, completed_by_member_id,
    estimated_minutes_snapshot
  ) values (
    v_task.household_id, v_task.id, v_task.name, v_category_name,
    v_assignee_name, v_completed_by_name,
    v_task.next_due_date, p_completed_on, v_task.assignee_member_id, p_completed_by_member_id,
    v_task.estimated_minutes
  );

  update tasks
  set last_completed_on = greatest(coalesce(last_completed_on, p_completed_on), p_completed_on),
      snoozed_until = null,
      updated_at = now()
  where id = p_task_id
  returning * into v_task;

  return v_task;
end;
$$;

-- ----------------------------------------------------------------------------
-- snooze_task : compte désormais le nombre de fois qu'une tâche est reportée
-- ----------------------------------------------------------------------------
create or replace function snooze_task(
  p_task_id uuid,
  p_days int default 7
)
returns tasks
language plpgsql
as $$
declare
  v_task tasks;
begin
  select * into v_task from tasks where id = p_task_id;
  if not found then
    raise exception 'Tâche introuvable';
  end if;

  update tasks
  set snoozed_until = v_task.next_due_date + p_days,
      snooze_count = snooze_count + 1,
      updated_at = now()
  where id = p_task_id
  returning * into v_task;

  return v_task;
end;
$$;

-- ----------------------------------------------------------------------------
-- move_task_to : déplace une tâche à une date précise (vue Semaine), plutôt
-- qu'un décalage relatif. Même mécanisme que snoozed_until (= "Date forcée"
-- de l'Excel d'origine), compté lui aussi comme un report.
-- ----------------------------------------------------------------------------
create or replace function move_task_to(
  p_task_id uuid,
  p_date date
)
returns tasks
language plpgsql
as $$
declare
  v_task tasks;
begin
  select * into v_task from tasks where id = p_task_id;
  if not found then
    raise exception 'Tâche introuvable';
  end if;

  update tasks
  set snoozed_until = p_date,
      snooze_count = snooze_count + 1,
      updated_at = now()
  where id = p_task_id
  returning * into v_task;

  return v_task;
end;
$$;

grant execute on function move_task_to(uuid, date) to authenticated;
