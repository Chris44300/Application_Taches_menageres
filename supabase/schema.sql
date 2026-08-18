-- ============================================================================
-- Schéma de base de données — Organisateur de tâches ménagères
-- ============================================================================
-- À exécuter UNE SEULE FOIS dans Supabase : Project > SQL Editor > New query,
-- coller tout ce fichier, puis "Run". Voir web/README.md pour le pas-à-pas.
--
-- Principes :
--   - Un foyer ("household") regroupe des personnes, des catégories et des
--     tâches. Toutes les données sont cloisonnées par foyer via RLS (Row
--     Level Security) : un utilisateur ne peut jamais lire/écrire les
--     données d'un autre foyer, même en connaissant l'URL de l'appli.
--   - `tasks` ne stocke jamais de "prochaine échéance" figée : elle est
--     calculée à la volée par une colonne générée (`next_due_date`), donc
--     jamais périmée. Voir la formule dans web/src/lib/recurrence.ts, dont
--     elle est la traduction SQL exacte.
--   - `completions` est le vrai historique : on n'y écrit qu'en ajout, on
--     n'y modifie et n'y supprime jamais rien depuis l'application (aucune
--     policy UPDATE/DELETE n'est créée pour cette table, volontairement).
-- ============================================================================

create extension if not exists "pgcrypto"; -- gen_random_uuid()

-- ----------------------------------------------------------------------------
-- Tables
-- ----------------------------------------------------------------------------

create table if not exists households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Notre foyer',
  created_at timestamptz not null default now()
);

create table if not exists members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  auth_user_id uuid references auth.users(id) on delete set null,
  -- Email utilisé pour rattacher automatiquement ce membre au bon compte
  -- lors de sa première connexion par lien magique (voir trigger plus bas).
  email text,
  display_name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Un email ne peut correspondre qu'à un seul membre par foyer.
create unique index if not exists members_household_email_key
  on members (household_id, lower(email))
  where email is not null;

create table if not exists categories (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  name text not null,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  category_id uuid references categories(id) on delete set null,
  name text not null,
  -- Fréquence en jours : "tous les N jours" (7 = hebdo, 14 = toutes les 2
  -- semaines, etc.). Reprend exactement le modèle de l'Excel d'origine.
  recurrence_days int not null check (recurrence_days > 0),
  assignee_member_id uuid references members(id) on delete set null,
  is_active boolean not null default true,
  notes text,
  -- État de planification (équivalent "Dernière action" / "Date forcée" de l'Excel).
  last_completed_on date,
  snoozed_until date,
  created_at timestamptz not null default now(),
  -- Jour calendaier de création (fuseau du foyer), servant d'ancrage de repli
  -- pour le calcul ci-dessous si la tâche n'a jamais été faite. Séparé de
  -- `created_at` (timestamptz) car une colonne GENERATED doit utiliser une
  -- expression IMMUTABLE : caster un timestamptz en date dépend du fuseau de
  -- la session (donc pas immutable), alors qu'une colonne `date` toute prête
  -- n'a pas ce problème.
  created_on date not null default ((now() at time zone 'Europe/Paris')::date),
  updated_at timestamptz not null default now(),
  -- Prochaine échéance, calculée automatiquement — jamais à mettre à jour à la main.
  -- Doit rester identique à computeNextDueDate() dans web/src/lib/recurrence.ts.
  next_due_date date generated always as (
    coalesce(
      snoozed_until,
      coalesce(last_completed_on, created_on) + recurrence_days
    )
  ) stored
);

create index if not exists tasks_household_due_idx
  on tasks (household_id, next_due_date)
  where is_active;

-- Historique des réalisations — append-only, jamais réécrit.
create table if not exists completions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  task_id uuid references tasks(id) on delete set null,
  -- Copies figées au moment de la complétion : un renommage ou une
  -- désactivation ultérieure de la tâche/catégorie/personne ne doit jamais
  -- modifier l'historique déjà écrit.
  task_name_snapshot text not null,
  category_name_snapshot text,
  assigned_to_name_snapshot text,
  completed_by_name_snapshot text,
  due_date date,
  completed_on date not null,
  assigned_to_member_id uuid references members(id) on delete set null,
  completed_by_member_id uuid references members(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists completions_household_completed_idx
  on completions (household_id, completed_on desc);

-- ----------------------------------------------------------------------------
-- Row Level Security : chaque utilisateur ne voit que son foyer
-- ----------------------------------------------------------------------------

-- SECURITY DEFINER : la fonction lit `members` avec les droits du
-- propriétaire (donc sans re-déclencher les policies RLS de `members`, ce
-- qui créerait une boucle). C'est le point unique qui décide "à quel(s)
-- foyer(s) appartient l'utilisateur connecté ?".
create or replace function auth_household_ids()
returns setof uuid
language sql
security definer
set search_path = public
stable
as $$
  select household_id
  from members
  where auth_user_id = auth.uid()
    and is_active = true
$$;

alter table households enable row level security;
alter table members enable row level security;
alter table categories enable row level security;
alter table tasks enable row level security;
alter table completions enable row level security;

create policy "select own household" on households
  for select using (id in (select auth_household_ids()));

create policy "select household members" on members
  for select using (household_id in (select auth_household_ids()));
create policy "insert household members" on members
  for insert with check (household_id in (select auth_household_ids()));
create policy "update household members" on members
  for update using (household_id in (select auth_household_ids()))
  with check (household_id in (select auth_household_ids()));

create policy "select household categories" on categories
  for select using (household_id in (select auth_household_ids()));
create policy "insert household categories" on categories
  for insert with check (household_id in (select auth_household_ids()));
create policy "update household categories" on categories
  for update using (household_id in (select auth_household_ids()))
  with check (household_id in (select auth_household_ids()));
create policy "delete household categories" on categories
  for delete using (household_id in (select auth_household_ids()));

create policy "select household tasks" on tasks
  for select using (household_id in (select auth_household_ids()));
create policy "insert household tasks" on tasks
  for insert with check (household_id in (select auth_household_ids()));
create policy "update household tasks" on tasks
  for update using (household_id in (select auth_household_ids()))
  with check (household_id in (select auth_household_ids()));
create policy "delete household tasks" on tasks
  for delete using (household_id in (select auth_household_ids()));

create policy "select household completions" on completions
  for select using (household_id in (select auth_household_ids()));
create policy "insert household completions" on completions
  for insert with check (household_id in (select auth_household_ids()));
-- Volontairement : pas de policy UPDATE ni DELETE sur completions.
-- L'historique ne doit jamais pouvoir être modifié ou effacé depuis l'appli.

-- ----------------------------------------------------------------------------
-- Rattachement automatique d'un membre à son compte lors de sa 1ère connexion
-- ----------------------------------------------------------------------------
-- Quand quelqu'un se connecte pour la première fois par lien magique,
-- Supabase crée une ligne dans auth.users. Ce trigger relie automatiquement
-- cette ligne au membre du foyer qui a le même email (créé au préalable
-- depuis l'écran Paramètres ou via le script d'import).

create or replace function link_member_on_signup()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update members
  set auth_user_id = new.id
  where auth_user_id is null
    and lower(email) = lower(new.email);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function link_member_on_signup();

-- ----------------------------------------------------------------------------
-- Actions métier (RPC) — appelées depuis l'application via supabase.rpc(...)
-- ----------------------------------------------------------------------------
-- SECURITY INVOKER (par défaut) : ces fonctions s'exécutent avec les droits
-- de l'utilisateur appelant, donc les policies RLS ci-dessus s'appliquent
-- normalement — impossible de compléter une tâche d'un autre foyer.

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
    due_date, completed_on, assigned_to_member_id, completed_by_member_id
  ) values (
    v_task.household_id, v_task.id, v_task.name, v_category_name,
    v_assignee_name, v_completed_by_name,
    v_task.next_due_date, p_completed_on, v_task.assignee_member_id, p_completed_by_member_id
  );

  -- Ne fait jamais reculer la dernière action (protège contre une course
  -- entre deux téléphones qui complètent la même tâche presque en même temps).
  update tasks
  set last_completed_on = greatest(coalesce(last_completed_on, p_completed_on), p_completed_on),
      snoozed_until = null,
      updated_at = now()
  where id = p_task_id
  returning * into v_task;

  return v_task;
end;
$$;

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
      updated_at = now()
  where id = p_task_id
  returning * into v_task;

  return v_task;
end;
$$;

grant execute on function complete_task(uuid, date, uuid) to authenticated;
grant execute on function snooze_task(uuid, int) to authenticated;

-- ----------------------------------------------------------------------------
-- Temps réel : Chris et Mel voient les changements de l'autre en direct
-- ----------------------------------------------------------------------------
alter publication supabase_realtime add table tasks;
alter publication supabase_realtime add table completions;
alter publication supabase_realtime add table members;
alter publication supabase_realtime add table categories;

-- ----------------------------------------------------------------------------
-- Création du foyer et de son premier membre
-- ----------------------------------------------------------------------------
-- Mel n'a pas encore d'email confirmé : elle sera ajoutée plus tard depuis
-- l'appli (Réglages > Personnes > Ajouter une personne), aucun besoin de
-- retoucher ce script pour ça — c'est exactement le cas d'usage prévu.

with new_household as (
  insert into households (name) values ('Notre foyer')
  returning id
)
insert into members (household_id, email, display_name)
select new_household.id, membre.email, membre.display_name
from new_household, (values
  ('Chris.marec44@gmail.com', 'Chris')
) as membre(email, display_name);
