-- ============================================================================
-- Import des tâches depuis l'Excel d'origine
-- ============================================================================
-- Généré automatiquement par scripts/generate_import_sql.py à partir de
-- reference/Organisateur hebdomadaire - Tâches ménagère (App).xlsm.
-- Ne modifie ce fichier qu'en le régénérant (ne pas éditer les valeurs à la
-- main). À exécuter UNE FOIS dans Supabase (SQL Editor), après schema.sql.
--
-- Idempotent : si vous le relancez par erreur, les catégories et tâches déjà
-- présentes (même nom) ne sont pas dupliquées.
-- ============================================================================

do $$
declare
  v_household_id uuid;
begin
  select id into v_household_id from households limit 1;
  if v_household_id is null then
    raise exception 'Aucun foyer trouvé : exécutez d''abord schema.sql';
  end if;

  insert into categories (household_id, name)
  select v_household_id, c.name
  from (values
    ('Lessives'),
    ('Arroser plantes'),
    ('Sols'),
    ('Surfaces'),
    ('Flux (dechet / vivant)'),
    ('Piece d''eau'),
    ('Cuisine'),
    ('Entretien lourds maison'),
    ('Entretien technique')
  ) as c(name)
  where not exists (
    select 1 from categories
    where categories.household_id = v_household_id and categories.name = c.name
  );

  insert into tasks (household_id, category_id, name, recurrence_days, last_completed_on, snoozed_until)
  select
    v_household_id,
    (select id from categories where categories.household_id = v_household_id and categories.name = t.category),
    t.name,
    t.recurrence_days,
    t.last_completed_on,
    t.snoozed_until
  from (values
    ('Lessives', 'Serviette jaunes / bleues', 7, date '2026-07-20', null),
    ('Lessives', 'Serviette + torchons', 7, date '2026-07-20', null),
    ('Lessives', 'Drap', 7, date '2026-05-09', date '2026-07-27'),
    ('Lessives', 'Panier Loumi', 28, date '2026-07-23', null),
    ('Arroser plantes', 'Terre', 5, date '2026-05-06', date '2026-08-01'),
    ('Arroser plantes', 'Bain', 10, date '2026-05-06', date '2026-07-31'),
    ('Sols', 'Serpillere', 14, date '2026-04-25', date '2026-07-27'),
    ('Surfaces', 'Poussiere jour', 14, date '2026-07-20', null),
    ('Surfaces', 'Poussiere nuit', 28, date '2026-07-20', null),
    ('Surfaces', 'Miroirs', 28, date '2026-07-21', null),
    ('Flux (dechet / vivant)', 'Composte', 14, date '2026-07-22', null),
    ('Flux (dechet / vivant)', 'Changement litiere', 28, date '2026-07-20', null),
    ('Piece d''eau', 'Toilettes', 7, date '2026-07-21', null),
    ('Piece d''eau', 'Douche + lavabo', 14, date '2026-07-24', null),
    ('Cuisine', 'Gamelle animaux', 7, date '2026-07-23', null),
    ('Cuisine', 'Poubelle', 7, date '2026-07-22', null),
    ('Cuisine', 'Micro onde', 28, date '2026-07-22', null),
    ('Cuisine', 'Frigo', 28, date '2026-07-22', null),
    ('Cuisine', 'Porte placard', 28, date '2026-07-22', null),
    ('Entretien lourds maison', 'plinthes', 84, date '2026-07-20', null),
    ('Entretien lourds maison', 'Vitres', 84, date '2026-07-21', null),
    ('Entretien lourds maison', 'Nettoyage balcon', 84, date '2026-07-21', null),
    ('Entretien lourds maison', 'Poignees - interrupteurs', 84, date '2026-05-09', null),
    ('Entretien lourds maison', 'Portes', 84, date '2026-05-09', null),
    ('Entretien technique', 'Entretien aspirateur', 28, date '2026-07-20', null),
    ('Entretien technique', 'Hotte', 84, date '2026-04-28', date '2026-07-28'),
    ('Entretien technique', 'Four', 84, date '2026-03-07', date '2026-08-01'),
    ('Entretien technique', 'Joints douche', 84, date '2026-07-24', null),
    ('Entretien technique', 'VMC', 84, date '2026-07-24', null),
    ('Entretien technique', 'Paroi', 84, date '2026-07-24', null)
  ) as t(category, name, recurrence_days, last_completed_on, snoozed_until)
  where not exists (
    select 1 from tasks
    where tasks.household_id = v_household_id and tasks.name = t.name
  );
end $$;
