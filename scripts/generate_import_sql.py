#!/usr/bin/env python3
"""
Génère supabase/import_data.sql à partir du fichier Excel d'origine.

Contrairement à une intégration par API, ce script ne se connecte à rien :
il lit juste le fichier .xlsm en local et écrit un fichier .sql en clair, que
vous relisez et exécutez vous-même dans l'éditeur SQL Supabase (exactement
comme schema.sql). Aucune clé d'API, publique ou privée, n'est nécessaire.

Usage :
    pip install openpyxl
    python scripts/generate_import_sql.py
"""

from __future__ import annotations

import datetime as dt
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parent.parent
EXCEL_PATH = ROOT / "reference" / "Organisateur hebdomadaire - Tâches ménagère (App).xlsm"
OUTPUT_PATH = ROOT / "supabase" / "import_data.sql"


def sql_string(value: str) -> str:
    """Échappe une chaîne pour du SQL (double les apostrophes)."""
    return "'" + value.replace("'", "''") + "'"


def sql_date_or_null(value) -> str:
    if value is None or value == "":
        return "null"
    if isinstance(value, dt.datetime):
        value = value.date()
    if isinstance(value, dt.date):
        return f"date {sql_string(value.isoformat())}"
    return "null"


def main() -> None:
    if not EXCEL_PATH.exists():
        raise SystemExit(f"Fichier Excel introuvable : {EXCEL_PATH}")

    wb = openpyxl.load_workbook(EXCEL_PATH, data_only=True)
    ws = wb["Taches"]

    category_names: list[str] = []
    task_rows: list[str] = []

    for row in ws.iter_rows(min_row=2, values_only=True):
        _id, categorie, tache, frequence, derniere_action, date_forcee, _next, _groupe = (
            row + (None,) * (8 - len(row))
        )[:8]
        if not tache or not frequence:
            continue

        categorie = (categorie or "Sans catégorie").strip()
        if categorie not in category_names:
            category_names.append(categorie)

        task_rows.append(
            "    ({cat}, {name}, {freq}, {last}, {snoozed})".format(
                cat=sql_string(categorie),
                name=sql_string(str(tache).strip()),
                freq=int(frequence),
                last=sql_date_or_null(derniere_action),
                snoozed=sql_date_or_null(date_forcee),
            )
        )

    categories_values = ",\n".join(f"    ({sql_string(name)})" for name in category_names)
    tasks_values = ",\n".join(task_rows)

    sql = f"""-- ============================================================================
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
{categories_values}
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
{tasks_values}
  ) as t(category, name, recurrence_days, last_completed_on, snoozed_until)
  where not exists (
    select 1 from tasks
    where tasks.household_id = v_household_id and tasks.name = t.name
  );
end $$;
"""

    OUTPUT_PATH.write_text(sql, encoding="utf-8")
    print(f"Écrit : {OUTPUT_PATH}")
    print(f"{len(task_rows)} tâches, {len(category_names)} catégories.")


if __name__ == "__main__":
    main()
