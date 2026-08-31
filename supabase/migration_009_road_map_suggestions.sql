-- ============================================================================
-- Migration 009 — Boîte à suggestions de la Road Map (Domaine)
-- ============================================================================
-- À exécuter UNE FOIS dans Supabase (SQL Editor), après les migrations
-- précédentes. Sans risque à relancer par erreur.
--
-- Demande de Chris (2026-08-31) : une page "Road Map" dans Le Domaine, avec
-- une boîte à suggestions où Chris et Mel notent leurs idées au fil de
-- l'eau, relues et triées en session de travail pour ajuster le plan.
-- Vit dans la même base que Ménage (même foyer, même mécanisme RLS) même
-- si la table elle-même n'a rien à voir avec le ménage - pas de raison de
-- créer un second projet Supabase juste pour ça.
-- ============================================================================

create table if not exists suggestions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  texte text not null,
  auteur_member_id uuid references members(id) on delete set null,
  -- 'nouvelle' par defaut : pas de workflow complique au depart, juste de
  -- quoi distinguer plus tard "deja traitee" si le besoin se confirme.
  statut text not null default 'nouvelle',
  created_at timestamptz not null default now()
);

create index if not exists suggestions_household_idx
  on suggestions (household_id, created_at desc);

alter table suggestions enable row level security;

create policy "select household suggestions" on suggestions
  for select using (household_id in (select auth_household_ids()));
create policy "insert household suggestions" on suggestions
  for insert with check (household_id in (select auth_household_ids()));
create policy "update household suggestions" on suggestions
  for update using (household_id in (select auth_household_ids()))
  with check (household_id in (select auth_household_ids()));
create policy "delete household suggestions" on suggestions
  for delete using (household_id in (select auth_household_ids()));

alter publication supabase_realtime add table suggestions;

-- Mel a accès à la Road Map (Chris l'a explicitement citée comme autrice
-- de suggestions) - Chris garde deja l'accès complet (NULL), rien à
-- changer pour lui.
update members
set apps_autorises = array_append(apps_autorises, 'roadmap')
where email = 'melanie.marec@hotmail.com'
  and not ('roadmap' = any(apps_autorises));
