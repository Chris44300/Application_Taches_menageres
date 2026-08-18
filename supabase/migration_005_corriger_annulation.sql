-- ============================================================================
-- Migration 005 — Correction du bug d'annulation
-- ============================================================================
-- À exécuter UNE FOIS dans Supabase (SQL Editor), après les migrations
-- précédentes. Sans risque à relancer par erreur.
--
-- Le problème : `undo_last_completion` reconstruisait l'état précédent en
-- cherchant le MAX(completed_on) parmi les complétions restantes. Ça ne
-- marche pas pour la toute première complétion d'une tâche importée depuis
-- l'Excel : sa "Dernière action" d'origine n'a jamais eu de ligne dans
-- `completions` (elle a été écrite directement dans `tasks` par le script
-- d'import), donc l'annulation retombait sur "jamais faite" plutôt que sur
-- la vraie date d'avant. La tâche se retrouvait avec une prochaine échéance
-- dans le futur au lieu de redevenir "à faire".
--
-- La correction : chaque complétion mémorise désormais l'état exact d'avant
-- elle (previous_last_completed_on / previous_snoozed_until). Annuler
-- restaure cet état tel quel, sans avoir à le reconstruire.
-- ============================================================================

alter table completions add column if not exists previous_last_completed_on date;
alter table completions add column if not exists previous_snoozed_until date;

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
    estimated_minutes_snapshot, previous_last_completed_on, previous_snoozed_until
  ) values (
    v_task.household_id, v_task.id, v_task.name, v_category_name,
    v_assignee_name, v_completed_by_name,
    v_task.next_due_date, p_completed_on, v_task.assignee_member_id, p_completed_by_member_id,
    v_task.estimated_minutes, v_task.last_completed_on, v_task.snoozed_until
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

create or replace function undo_last_completion(
  p_task_id uuid,
  p_today date
)
returns tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  v_household_id uuid;
  v_last completions;
  v_task tasks;
begin
  select household_id into v_household_id from tasks where id = p_task_id;
  if v_household_id is null or v_household_id not in (select auth_household_ids()) then
    raise exception 'Non autorisé';
  end if;

  select * into v_last from completions
  where task_id = p_task_id
  order by completed_on desc, created_at desc
  limit 1;

  if not found then
    raise exception 'Aucune complétion à annuler pour cette tâche';
  end if;

  if v_last.completed_on <> p_today then
    raise exception 'Seule la complétion du jour même peut être annulée';
  end if;

  delete from completions where id = v_last.id;

  -- Restaure exactement l'état d'avant cette complétion, plutôt que de le
  -- reconstruire (voir explication en tête de fichier).
  update tasks
  set last_completed_on = v_last.previous_last_completed_on,
      snoozed_until = v_last.previous_snoozed_until,
      updated_at = now()
  where id = p_task_id
  returning * into v_task;

  return v_task;
end;
$$;

-- ----------------------------------------------------------------------------
-- Rattrapage pour les complétions déjà enregistrées avant ce correctif : on
-- ne peut pas deviner leur état "d'avant" avec certitude, mais la meilleure
-- approximation disponible est la complétion précédente de la même tâche
-- (ou NULL s'il n'y en avait aucune) — strictement l'ancien comportement,
-- pour ne pas casser l'annulation sur des complétions déjà existantes.
-- ----------------------------------------------------------------------------
with ordered as (
  select
    id,
    task_id,
    completed_on,
    lag(completed_on) over (partition by task_id order by completed_on, created_at) as prev_completed_on
  from completions
  where previous_last_completed_on is null
)
update completions c
set previous_last_completed_on = o.prev_completed_on
from ordered o
where c.id = o.id;
