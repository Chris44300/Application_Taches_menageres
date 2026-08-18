-- ============================================================================
-- Migration 003 — Abonnements aux notifications push
-- ============================================================================
-- À exécuter UNE FOIS dans Supabase (SQL Editor), après les migrations
-- précédentes. Sans risque à relancer par erreur.
-- ============================================================================

create table if not exists push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  member_id uuid not null references members(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create index if not exists push_subscriptions_household_idx
  on push_subscriptions (household_id);

alter table push_subscriptions enable row level security;

create policy "select own household push subscriptions" on push_subscriptions
  for select using (household_id in (select auth_household_ids()));
create policy "insert own household push subscriptions" on push_subscriptions
  for insert with check (household_id in (select auth_household_ids()));
create policy "delete own household push subscriptions" on push_subscriptions
  for delete using (household_id in (select auth_household_ids()));

-- Pas de policy UPDATE : pour changer un abonnement, on le supprime et on
-- en recrée un (plus simple, et c'est de toute façon ce qui se passe quand
-- le navigateur renouvelle un abonnement expiré).
