import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./supabase/database.types";
import { getActiveTasks } from "./data";
import { formatMinutes, sumEstimatedMinutes } from "./format";
import { isDue } from "./recurrence";

/**
 * Plusieurs formulations pour ne pas recevoir exactement le même message
 * chaque matin. `count`/`s` (accord pluriel) et `timePart` (ex. " (≈ 45
 * min)", ou "" si aucune tâche n'a de temps estimé) sont déjà préparés par
 * `buildDailySummary` — chaque variation reste donc grammaticalement
 * correcte quel que soit le cas.
 */
const DUE_TEMPLATES: ((count: number, s: string, timePart: string) => string)[] = [
  (count, s, timePart) =>
    `Bonjour ! C'est parti pour une nouvelle journée 🚀 Au programme : ${count} tâche${s}${timePart}. Facile !`,
  (count, s, timePart) =>
    `Debout ! ${count} tâche${s} vous attend${count > 1 ? "ent" : ""} aujourd'hui${timePart}. Vous allez gérer ça 💪`,
  (count, s, timePart) =>
    `Nouvelle journée, nouveau programme : ${count} tâche${s}${timePart}. À vous de jouer !`,
  (count, s, timePart) => `Bonjour ! ${count} tâche${s} au menu aujourd'hui${timePart}. Rien d'insurmontable ✨`,
  (count, s, timePart) => `C'est reparti ! ${count} tâche${s} à cocher aujourd'hui${timePart}. Bonne journée !`,
  (count, s, timePart) => `Aujourd'hui : ${count} tâche${s}${timePart}. On y va ! 🏡`,
];

const EMPTY_TEMPLATES: string[] = [
  "Rien de prévu aujourd'hui. Bonne journée ! ☀️",
  "Journée libre, aucune tâche au programme. Profitez-en ! 🌿",
  "Rien à faire aujourd'hui. Détente totale 😌",
];

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export async function buildDailySummary(
  supabase: SupabaseClient<Database>,
  householdId: string,
  today: string
): Promise<{ title: string; body: string } | null> {
  const tasks = await getActiveTasks(supabase, householdId);
  const due = tasks.filter((t) => isDue(t.next_due_date, today));

  if (due.length === 0) {
    return { title: "Tâches ménagères", body: pickRandom(EMPTY_TEMPLATES) };
  }

  const minutes = sumEstimatedMinutes(due);
  const count = due.length;
  const s = count > 1 ? "s" : "";
  const timePart = minutes > 0 ? ` (≈ ${formatMinutes(minutes)})` : "";
  const body = pickRandom(DUE_TEMPLATES)(count, s, timePart);

  return { title: "Tâches ménagères", body };
}
