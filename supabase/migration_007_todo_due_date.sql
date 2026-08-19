-- ============================================================================
-- Migration 007 — Date optionnelle sur une To do
-- ============================================================================
-- À exécuter UNE FOIS dans Supabase (SQL Editor), après les migrations
-- précédentes. Sans risque à relancer par erreur.
--
-- Par défaut une To do n'a pas de date (comportement inchangé). On peut lui
-- en associer une après coup, depuis le bouton 📅 sur la carte, pour la
-- rattacher à un jour précis (ex. "mercredi je dois déposer la voiture").
-- Une fois datée, elle reste visible dans le menu déroulant "To do" ET
-- apparaît en plus sur ce jour précis dans la vue Semaine.
--
-- Pas de RPC nécessaire : la policy "update household todos" existante
-- autorise déjà la mise à jour de n'importe quelle colonne par un membre du
-- foyer, comme pour is_done/completed_on.
-- ============================================================================

alter table todos add column if not exists due_date date;

create index if not exists todos_household_due_date_idx
  on todos (household_id, due_date)
  where due_date is not null;
