import { describe, expect, it } from "vitest";
import { addDays, compareIsoDates, formatFrenchWeekdayDate, startOfIsoWeek, todayIso } from "./dates";
import {
  completeTask,
  computeNextDueDate,
  formatRecurrenceLabel,
  frequencyGroup,
  isDue,
  projectOccurrences,
  snoozeTask,
  type TaskScheduleState,
} from "./recurrence";

function state(overrides: Partial<TaskScheduleState> = {}): TaskScheduleState {
  return {
    recurrenceDays: 7,
    lastCompletedOn: null,
    snoozedUntil: null,
    createdOn: "2026-01-01",
    ...overrides,
  };
}

describe("dates utils", () => {
  it("addDays gère les fins de mois et d'année sans décalage", () => {
    expect(addDays("2026-01-30", 5)).toBe("2026-02-04");
    expect(addDays("2026-12-30", 5)).toBe("2027-01-04");
  });

  it("addDays traverse correctement une année bissextile (2028)", () => {
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2028-02-29", 1)).toBe("2028-03-01");
  });

  it("startOfIsoWeek renvoie le lundi de la semaine, y compris pour un dimanche", () => {
    expect(startOfIsoWeek("2026-07-22")).toBe("2026-07-20"); // mercredi -> lundi
    expect(startOfIsoWeek("2026-07-26")).toBe("2026-07-20"); // dimanche -> lundi de la même semaine
    expect(startOfIsoWeek("2026-07-20")).toBe("2026-07-20"); // déjà un lundi
  });

  it(
    "todayIso reste sur le jour France même quand le serveur (UTC) est déjà passé " +
      "à minuit du jour suivant (le bug qui décalerait les échéances de ~2h après minuit)",
    () => {
      // 21 juillet 2026, 23:30 heure de Paris (été, UTC+2) = 21:30 UTC : encore le 21 côté serveur.
      expect(todayIso(new Date("2026-07-21T21:30:00Z"))).toBe("2026-07-21");
      // 22 juillet 2026, 00:30 heure de Paris = 21 juillet 22:30 UTC : le serveur croit encore
      // être le 21, mais pour le foyer (Paris) c'est déjà le 22.
      expect(todayIso(new Date("2026-07-21T22:30:00Z"))).toBe("2026-07-22");
    }
  );

  it("formatFrenchWeekdayDate affiche le bon jour de semaine sans décalage de fuseau", () => {
    expect(formatFrenchWeekdayDate("2026-07-20")).toBe("Lundi 20/07");
    expect(formatFrenchWeekdayDate("2026-07-26")).toBe("Dimanche 26/07");
  });
});

describe("computeNextDueDate — prochaine occurrence", () => {
  it("tâche jamais faite : échéance = date de création + fréquence", () => {
    const s = state({ recurrenceDays: 7, createdOn: "2026-07-01" });
    expect(computeNextDueDate(s)).toBe("2026-07-08");
  });

  it("tâche déjà faite : échéance = dernière action + fréquence", () => {
    const s = state({ recurrenceDays: 14, lastCompletedOn: "2026-07-10" });
    expect(computeNextDueDate(s)).toBe("2026-07-24");
  });

  it("une date forcée (report) prend le pas sur le calcul normal", () => {
    const s = state({
      recurrenceDays: 7,
      lastCompletedOn: "2026-07-10",
      snoozedUntil: "2026-07-30",
    });
    expect(computeNextDueDate(s)).toBe("2026-07-30");
  });

  it("fréquence mensuelle (28j) et trimestrielle (84j) restent un intervalle glissant, pas un mois calendaire", () => {
    const monthly = state({ recurrenceDays: 28, lastCompletedOn: "2026-01-31" });
    expect(computeNextDueDate(monthly)).toBe("2026-02-28");

    const quarterly = state({ recurrenceDays: 84, lastCompletedOn: "2026-01-01" });
    expect(computeNextDueDate(quarterly)).toBe("2026-03-26");
  });

  it("refuse une fréquence non entière ou nulle (donnée corrompue)", () => {
    expect(() => computeNextDueDate(state({ recurrenceDays: 0 }))).toThrow();
    expect(() => computeNextDueDate(state({ recurrenceDays: 1.5 }))).toThrow();
  });
});

describe("isDue", () => {
  it("une échéance aujourd'hui ou dans le passé est due", () => {
    expect(isDue("2026-07-20", "2026-07-20")).toBe(true);
    expect(isDue("2026-07-15", "2026-07-20")).toBe(true);
  });

  it("une échéance future n'est pas due", () => {
    expect(isDue("2026-07-25", "2026-07-20")).toBe(false);
  });
});

describe("completeTask — pas de génération en double, pas d'historique perdu", () => {
  it("fixe la dernière réalisation à la date de complétion et efface le report", () => {
    const s = state({ lastCompletedOn: "2026-06-01", snoozedUntil: "2026-07-30" });
    const result = completeTask(s, "2026-07-20");
    expect(result.lastCompletedOn).toBe("2026-07-20");
    expect(result.snoozedUntil).toBeNull();
  });

  it(
    "double complétion quasi simultanée (deux téléphones) : ne fait jamais reculer " +
      "la dernière action, donc pas de double avancement du cycle",
    () => {
      // Chris coche la tâche à 10:00, Mel la coche aussi à 10:00:05 avec une date
      // légèrement différente (retard réseau). Le second appel ne doit pas
      // régresser l'état déjà appliqué par le premier.
      let s = state({ lastCompletedOn: null });
      const afterChris = completeTask(s, "2026-07-20");
      s = { ...s, lastCompletedOn: afterChris.lastCompletedOn };

      const afterMel = completeTask(s, "2026-07-19"); // horloge légèrement en retard
      expect(afterMel.lastCompletedOn).toBe("2026-07-20"); // ne recule pas

      const nextDue = computeNextDueDate({ ...s, recurrenceDays: 7, snoozedUntil: null });
      expect(nextDue).toBe("2026-07-27"); // un seul cycle avancé, pas deux
    }
  );

  it("une tâche marquée faite deux fois à la même date reste idempotente", () => {
    const s = state({ lastCompletedOn: "2026-07-20" });
    const result = completeTask(s, "2026-07-20");
    expect(result.lastCompletedOn).toBe("2026-07-20");
  });
});

describe("snoozeTask — le report ne casse pas la récurrence normale", () => {
  it("reporte de 7 jours par défaut à partir de l'échéance actuelle, pas d'aujourd'hui", () => {
    const s = state({ recurrenceDays: 14, lastCompletedOn: "2026-07-01" }); // due le 15/07
    const result = snoozeTask(s);
    expect(result.snoozedUntil).toBe("2026-07-22");
  });

  it("un report accepte une durée personnalisée (+1, +3 jours...)", () => {
    const s = state({ recurrenceDays: 7, lastCompletedOn: "2026-07-13" }); // due le 20/07
    expect(snoozeTask(s, 1).snoozedUntil).toBe("2026-07-21");
    expect(snoozeTask(s, 3).snoozedUntil).toBe("2026-07-23");
  });

  it("reporter ne modifie jamais lastCompletedOn : le cycle normal reprend après complétion", () => {
    const s = state({ recurrenceDays: 7, lastCompletedOn: "2026-07-13" });
    const snoozed = snoozeTask(s, 7);
    const stateAfterSnooze = { ...s, snoozedUntil: snoozed.snoozedUntil };

    // La tâche est finalement faite le jour reporté, pas à la date théorique initiale.
    const completed = completeTask(stateAfterSnooze, stateAfterSnooze.snoozedUntil!);
    const nextAfterCompletion = computeNextDueDate({
      ...stateAfterSnooze,
      lastCompletedOn: completed.lastCompletedOn,
      snoozedUntil: completed.snoozedUntil,
    });

    // Le prochain cycle repart bien de la date réelle de réalisation + fréquence,
    // et non d'un calcul corrompu par le report.
    expect(completed.lastCompletedOn).toBe(stateAfterSnooze.snoozedUntil);
    expect(nextAfterCompletion).toBe(addDays(stateAfterSnooze.snoozedUntil!, 7));
  });
});

describe("changer la fréquence d'une tâche ne réécrit pas le passé", () => {
  it(
    "computeNextDueDate ne dépend que de l'état courant : un historique de " +
      "complétions déjà enregistré (hors de ce module) n'est jamais recalculé " +
      "quand recurrenceDays change, il ne sert qu'au calcul de la PROCHAINE échéance",
    () => {
      const before = computeNextDueDate(
        state({ recurrenceDays: 7, lastCompletedOn: "2026-07-01" })
      );
      expect(before).toBe("2026-07-08");

      // L'utilisateur allonge la fréquence à 14 jours dans les Paramètres.
      const after = computeNextDueDate(
        state({ recurrenceDays: 14, lastCompletedOn: "2026-07-01" })
      );
      expect(after).toBe("2026-07-15");

      // Seule la échéance future a changé ; lastCompletedOn (le seul lien vers le
      // passé dans cet état) est resté "2026-07-01" dans les deux cas : le module
      // recurrence ne touche jamais à une date de réalisation déjà écrite.
    }
  );
});

describe("frequencyGroup — reprise des seuils H/M/T de l'Excel", () => {
  it.each([
    [1, "H"],
    [7, "H"],
    [8, "M"],
    [28, "M"],
    [35, "M"],
    [36, "T"],
    [84, "T"],
  ] as const)("frequencyGroup(%i) === %s", (days, expected) => {
    expect(frequencyGroup(days)).toBe(expected);
  });
});

describe("formatRecurrenceLabel — jamais trompeur, contrairement à H/M/T", () => {
  it.each([
    [1, "chaque jour"],
    [7, "chaque semaine"],
    [14, "toutes les 2 semaines"],
    [21, "toutes les 3 semaines"],
    [28, "mensuelle"],
    [84, "trimestrielle"],
    // Le cas qui motive ce correctif : 10 jours n'est "mensuel" pour personne,
    // contrairement à 28 (mensuelle, ci-dessus) qui lui l'est vraiment.
    [10, "tous les 10 j"],
    [5, "tous les 5 j"],
  ] as const)("formatRecurrenceLabel(%i) === %s", (days, expected) => {
    expect(formatRecurrenceLabel(days)).toBe(expected);
  });
});

describe("compareIsoDates", () => {
  it("ordonne correctement des dates dans des mois/années différents", () => {
    expect(compareIsoDates("2026-01-01", "2025-12-31")).toBeGreaterThan(0);
    expect(compareIsoDates("2026-07-20", "2026-07-20")).toBe(0);
  });
});

describe("projectOccurrences — pour que les semaines futures ne semblent pas vides", () => {
  it("place l'échéance réelle en premier, marquée isReal, quand elle tombe dans la période", () => {
    const result = projectOccurrences("2026-07-20", 7, "2026-07-20", "2026-07-26");
    expect(result).toEqual([{ date: "2026-07-20", isReal: true }]);
  });

  it(
    "une tâche fréquente (5j) revient plusieurs fois dans la même semaine : seule la " +
      "première occurrence est réelle, les suivantes ne sont que des projections",
    () => {
      const result = projectOccurrences("2026-07-20", 5, "2026-07-20", "2026-07-26");
      expect(result).toEqual([
        { date: "2026-07-20", isReal: true },
        { date: "2026-07-25", isReal: false },
      ]);
    }
  );

  it(
    "une tâche en retard (échéance déjà passée) projetée dans une semaine future " +
      "n'affiche que des projections, jamais une occurrence réelle",
    () => {
      // Échéance réelle le 2026-07-01 (dans le passé), fréquence 7j (donc
      // 08-05 tombe bien dans la semaine visée), on regarde la semaine du
      // 2026-08-03 au 2026-08-09.
      const result = projectOccurrences("2026-07-01", 7, "2026-08-03", "2026-08-09");
      expect(result.every((o) => o.isReal === false)).toBe(true);
      expect(result.length).toBeGreaterThan(0);
    }
  );

  it("une tâche peu fréquente (84j) n'a souvent aucune occurrence dans une semaine donnée", () => {
    const result = projectOccurrences("2026-07-20", 84, "2026-07-27", "2026-08-02");
    expect(result).toEqual([]);
  });

  it("les projections tombent exactement sur échéance + k×fréquence, sans dérive de calcul", () => {
    const result = projectOccurrences("2026-01-01", 10, "2026-01-01", "2026-02-10");
    expect(result.map((o) => o.date)).toEqual([
      "2026-01-01",
      "2026-01-11",
      "2026-01-21",
      "2026-01-31",
      "2026-02-10",
    ]);
  });
});
