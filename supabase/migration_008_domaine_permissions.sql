-- ============================================================================
-- Migration 008 — Permissions par personne pour Le Domaine
-- ============================================================================
-- À exécuter UNE FOIS dans Supabase (SQL Editor), après les migrations
-- précédentes. Sans risque à relancer par erreur.
--
-- Ajoute la notion "quelles applications du Domaine cette personne peut
-- voir" sur les membres du foyer déjà existants (mêmes comptes que Ménage,
-- voir Le Domaine/PLAN.md - chantier "Ménage réellement intégré", étape C).
--
-- NULL = accès complet (administrateur, ex. Chris) - pas de liste à tenir
-- à jour pour la personne qui a droit à tout. Une liste explicite restreint
-- aux applications nommées (ex. Mel -> {documents,menage,chat}). Un tableau
-- de texte plutôt qu'une colonne booléenne par application : ajouter une
-- nouvelle application plus tard ne demande aucune migration, juste une
-- nouvelle chaîne dans la liste d'une personne.
-- ============================================================================

alter table members add column if not exists apps_autorises text[];

comment on column members.apps_autorises is
  'Applications du Domaine visibles par cette personne. NULL = accès complet. '
  'Valeurs possibles aujourd''hui : documents, menage, chat, tasks.';

-- Portée confirmée par Chris le 2026-08-30 : Mel a accès à Documents +
-- Ménage + Chat, pas au reste (pas de Tâches Nigel, pas de future pièce
-- Programmation/admin) ; Chris garde accès à tout (NULL, rien à changer
-- pour lui - déjà la valeur par défaut de la colonne).
update members
set apps_autorises = array['documents', 'menage', 'chat']
where email = 'melanie.marec@hotmail.com';

