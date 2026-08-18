/**
 * Moteur de récurrence des tâches ménagères.
 *
 * Modèle repris de l'organisateur Excel d'origine, simplifié :
 * - une tâche a une fréquence en nombre de jours ("tous les N jours") ;
 * - sa prochaine échéance = date de dernière réalisation + fréquence,
 *   SAUF s'il existe une date "reportée" (snoozedUntil), qui prend le dessus ;
 * - marquer une tâche "Fait" fixe la dernière réalisation à la date choisie
 *   et efface tout report en attente ;
 * - reporter une tâche ne touche jamais la dernière réalisation : elle ne
 *   change que la prochaine échéance, donc ne casse pas le cycle normal.
 *
 * Toutes les fonctions ici sont pures (aucun accès réseau/DB) pour rester
 * faciles à tester et à faire évoluer sans risque.
 *
 * Important : la même formule est implémentée en SQL comme colonne générée
 * `tasks.next_due_date` (voir supabase/schema.sql) pour que le tri/filtre
 * "qu'est-ce qui est dû ?" se fasse efficacement côté base de données. Les
 * deux doivent rester en accord — si vous changez la formule ici, reportez
 * le changement dans supabase/schema.sql.
 */

import { addDays, compareIsoDates, type IsoDate } from "./dates";

export const DEFAULT_SNOOZE_DAYS = 7;

/** Groupe d'affichage dérivé de la fréquence, repris de l'Excel (H/M/T). */
export type FrequencyGroup = "H" | "M" | "T";

export function frequencyGroup(recurrenceDays: number): FrequencyGroup {
  if (recurrenceDays <= 7) return "H";
  if (recurrenceDays <= 35) return "M";
  return "T";
}

export interface TaskScheduleState {
  /** Fréquence en jours entre deux réalisations (doit être un entier >= 1). */
  recurrenceDays: number;
  /** Dernière date à laquelle la tâche a été marquée "Fait", ou null si jamais faite. */
  lastCompletedOn: IsoDate | null;
  /** Date de report manuel en cours, ou null si aucun report actif. */
  snoozedUntil: IsoDate | null;
  /**
   * Date de repli utilisée si la tâche n'a jamais été faite (typiquement sa
   * date de création). Garantit qu'une tâche toute neuve a toujours une
   * prochaine échéance calculable.
   */
  createdOn: IsoDate;
}

/** Calcule la prochaine échéance d'une tâche à partir de son état. */
export function computeNextDueDate(state: TaskScheduleState): IsoDate {
  if (state.recurrenceDays < 1 || !Number.isInteger(state.recurrenceDays)) {
    throw new Error("recurrenceDays doit être un entier >= 1");
  }
  if (state.snoozedUntil) {
    return state.snoozedUntil;
  }
  const anchor = state.lastCompletedOn ?? state.createdOn;
  return addDays(anchor, state.recurrenceDays);
}

/** Une tâche est due si sa prochaine échéance est aujourd'hui ou déjà passée. */
export function isDue(nextDueDate: IsoDate, onDate: IsoDate): boolean {
  return compareIsoDates(nextDueDate, onDate) <= 0;
}

export interface CompleteTaskResult {
  lastCompletedOn: IsoDate;
  snoozedUntil: null;
}

/**
 * Marque une tâche comme faite à la date donnée.
 *
 * Règle : si la tâche avait déjà été marquée faite à une date plus récente
 * que `completedOn` (ex. double-clic depuis deux téléphones, l'un avec une
 * horloge légèrement différente), on ne fait jamais reculer la dernière
 * réalisation — on garde la plus récente des deux. Le report en cours est
 * toujours effacé : une tâche faite n'a plus de raison d'être reportée.
 */
export function completeTask(
  state: Pick<TaskScheduleState, "lastCompletedOn">,
  completedOn: IsoDate
): CompleteTaskResult {
  const lastCompletedOn = state.lastCompletedOn
    ? (compareIsoDates(completedOn, state.lastCompletedOn) > 0
        ? completedOn
        : state.lastCompletedOn)
    : completedOn;
  return { lastCompletedOn, snoozedUntil: null };
}

export interface SnoozeTaskResult {
  snoozedUntil: IsoDate;
}

/**
 * Reporte une tâche de `days` jours à partir de sa prochaine échéance actuelle
 * (et non à partir d'aujourd'hui, pour ne pas perdre de retard déjà accumulé).
 * Ne touche jamais `lastCompletedOn` : le cycle normal de la tâche n'est pas
 * affecté, seule l'échéance en cours est repoussée.
 */
export function snoozeTask(
  state: TaskScheduleState,
  days: number = DEFAULT_SNOOZE_DAYS
): SnoozeTaskResult {
  const currentDue = computeNextDueDate(state);
  return { snoozedUntil: addDays(currentDue, days) };
}
