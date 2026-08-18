-- ============================================================================
-- Migration 006 — Corriger la date réelle d'une tâche faite
-- ============================================================================
-- À exécuter UNE FOIS dans Supabase (SQL Editor), après les migrations
-- précédentes. Sans risque à relancer par erreur.
--
-- Cas d'usage : une tâche est cochée "Fait" aujourd'hui (la date par défaut,
-- rapide), mais en réalité elle avait été faite la veille et on avait
-- oublié de la valider. Cette fonction corrige la date après coup, sur la
-- carte "Fait" elle-même (bouton "Changer la date" à côté de "Annuler").
--
-- Comme pour `undo_last_completion`, on ne permet de corriger que la
-- complétion la PLUS RÉCENTE d'une tâche (jamais une plus ancienne), pour
-- ne jamais désynchroniser `tasks.last_completed_on` — qui doit toujours
-- refléter la complétion la plus récente réellement enregistrée.
-- ============================================================================

create or replace function update_completion_date(
  p_completion_id uuid,
  p_new_date date,
  p_today date
)
returns tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  v_completion completions;
  v_latest_id uuid;
  v_task tasks;
begin
  select * into v_completion from completions where id = p_completion_id;
  if not found then
    raise exception 'Complétion introuvable';
  end if;

  if v_completion.household_id not in (select auth_household_ids()) then
    raise exception 'Non autorisé';
  end if;

  if p_new_date > p_today then
    raise exception 'La date ne peut pas être dans le futur';
  end if;

  if v_completion.task_id is not null then
    select id into v_latest_id from completions
    where task_id = v_completion.task_id
    order by completed_on desc, created_at desc
    limit 1;

    if v_latest_id is distinct from p_completion_id then
      raise exception 'Seule la complétion la plus récente de cette tâche peut être corrigée';
    end if;
  end if;

  update completions set completed_on = p_new_date where id = p_completion_id;

  if v_completion.task_id is not null then
    update tasks
    set last_completed_on = p_new_date,
        updated_at = now()
    where id = v_completion.task_id
    returning * into v_task;
  end if;

  return v_task;
end;
$$;

grant execute on function update_completion_date(uuid, date, date) to authenticated;
