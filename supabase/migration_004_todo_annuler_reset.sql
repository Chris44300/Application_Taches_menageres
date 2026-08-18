-- ============================================================================
-- Migration 004 — Tâches ponctuelles (To do), annulation, réinitialisation
-- ============================================================================
-- À exécuter UNE FOIS dans Supabase (SQL Editor), après les migrations
-- précédentes. Sans risque à relancer par erreur.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Tâches ponctuelles ("To do") : pas de récurrence, disparaissent une fois
-- faites (elles restent visibles le temps qu'on les voit dans "Fait
-- aujourd'hui", puis ne réapparaissent plus jamais — contrairement aux
-- tâches récurrentes de `tasks`).
-- ----------------------------------------------------------------------------
create table if not exists todos (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  name text not null,
  assignee_member_id uuid references members(id) on delete set null,
  created_by_member_id uuid references members(id) on delete set null,
  is_done boolean not null default false,
  completed_by_member_id uuid references members(id) on delete set null,
  completed_on date,
  created_at timestamptz not null default now()
);

create index if not exists todos_household_open_idx
  on todos (household_id)
  where not is_done;

alter table todos enable row level security;

create policy "select household todos" on todos
  for select using (household_id in (select auth_household_ids()));
create policy "insert household todos" on todos
  for insert with check (household_id in (select auth_household_ids()));
create policy "update household todos" on todos
  for update using (household_id in (select auth_household_ids()))
  with check (household_id in (select auth_household_ids()));
create policy "delete household todos" on todos
  for delete using (household_id in (select auth_household_ids()));

alter publication supabase_realtime add table todos;

-- ----------------------------------------------------------------------------
-- Annuler la dernière complétion d'une tâche récurrente ("je me suis trompé")
-- ----------------------------------------------------------------------------
-- SECURITY DEFINER car `completions` n'a volontairement aucune policy
-- DELETE (historique normalement inviolable) — cette fonction est la seule
-- exception contrôlée, et uniquement pour la complétion du jour même
-- (p_today, calculé côté application dans le fuseau du foyer).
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
  v_new_last date;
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

  select max(completed_on) into v_new_last from completions where task_id = p_task_id;

  update tasks
  set last_completed_on = v_new_last,
      updated_at = now()
  where id = p_task_id
  returning * into v_task;

  return v_task;
end;
$$;

grant execute on function undo_last_completion(uuid, date) to authenticated;

-- ----------------------------------------------------------------------------
-- Réinitialiser l'historique d'un foyer (données de test) : vide
-- `completions` et remet chaque tâche récurrente à l'état "jamais faite".
-- Ne touche ni aux tâches/catégories/personnes elles-mêmes, ni aux "To do".
-- ----------------------------------------------------------------------------
create or replace function reset_household_history(p_household_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_household_id not in (select auth_household_ids()) then
    raise exception 'Non autorisé';
  end if;

  delete from completions where household_id = p_household_id;

  update tasks
  set last_completed_on = null,
      snoozed_until = null,
      snooze_count = 0,
      updated_at = now()
  where household_id = p_household_id;
end;
$$;

grant execute on function reset_household_history(uuid) to authenticated;
