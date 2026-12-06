import { describe, expect, it } from "vitest";
import { hendersonHasselbalch } from "../src/domain/formulas";
import { interpret } from "../src/domain/interpret";
import { roundTo } from "../src/domain/format";
import { FIXTURE } from "./helpers";
import { gas } from "./helpers";

describe("hendersonHasselbalch", () => {
  it("is about 7.40 for the normal pair and about 7.11 for the fixture pair", () => {
    expect(hendersonHasselbalch(24, 40)).toBeCloseTo(7.4, 2);
    expect(hendersonHasselbalch(18, 58)).toBeCloseTo(7.113, 2);
  });
});

describe("interpret", () => {
  it("reads the synthetic fixture as mixed acidosis with a high anion gap and an internal inconsistency", () => {
    const result = interpret(FIXTURE);

    expect(result.process).toBe("mixed_acidosis");
    expect(result.phStatus).toBe("acidemia");
    expect(result.headline).toBe("Acidose mista (respiratória e metabólica)");
    expect(result.compensationTitle).toBe("Não é compensação");
    expect(result.compensationDetail).toContain("33 a 37");
    expect(result.compensationDetail).toContain("23,8");
    expect(result.compensationDetail).toContain("31,2");

    expect(result.anionGap).toMatchObject({ raw: 18, corrected: null, used: 18, elevated: true });
    expect(result.delta).toMatchObject({
      deltaAg: 6,
      deltaHco3: 6,
      ratio: 1,
      category: "hagma",
    });
    expect(result.lactate).toMatchObject({ value: 2.4, level: "elevated" });
    expect(result.oxygen?.pfRatio).toBeNull();
    expect(result.oxygen?.hypoxemia).toBe("none");
    expect(result.consistency?.consistent).toBe(false);
    expect(result.consistency?.calculatedPh).toBe(7.11);
    expect(result.electrolyteFlags).toEqual([]);
    expect(result.partial).toBe(false);

    const text = result.bullets.join("\n");
    expect(text).toContain("Ânion gap 18");
    expect(text).toContain("Razão delta 1");
    expect(text).toContain("Lactato 2,4");
    expect(text).toContain("déficit de base");
    expect(text).toContain("Não fecham");
    expect(text).toContain("Glicose 126");
    expect(text).toContain("dentro das faixas habituais");
    expect(result.alerts.some((alert) => alert.includes("Não fecham"))).toBe(true);
    expect(result.formulas.map((line) => line.name)).toEqual(
      expect.arrayContaining(["Henderson-Hasselbalch", "Fórmula de Winter", "Ânion gap", "Razão delta"]),
    );
    expect(result.disclaimer).toMatch(/não é diagnóstico/i);
  });

  it("accepts a pure metabolic acidosis whose PaCO2 matches Winter", () => {
    const result = interpret(
      gas({
        ph: 7.29,
        paco2: 26,
        hco3: 12,
        na: 140,
        cl: 104,
        lactate: 6,
      }),
    );
    expect(result.process).toBe("metabolic_acidosis");
    expect(result.coexisting).toEqual([]);
    expect(result.compensationTitle).toBe("Compensação respiratória na faixa de Winter");
    expect(result.anionGap?.raw).toBe(24);
    expect(result.delta?.category).toBe("hagma");
    expect(result.delta?.ratio).toBe(1);
    expect(result.lactate?.level).toBe("high");
    expect(result.consistency?.consistent).toBe(true);
    expect(result.alerts.some((alert) => alert.includes("Lactato"))).toBe(true);
  });

  it("flags respiratory acidosis when the PaCO2 stays high for the bicarbonate", () => {
    const result = interpret(gas({ ph: 7.1, paco2: 40, hco3: 12, na: 140, cl: 104 }));
    expect(result.process).toBe("metabolic_acidosis");
    expect(result.coexisting).toContain("respiratory_acidosis");
    expect(result.headline).toBe("Acidose metabólica com acidose respiratória associada");
    expect(result.consistency?.consistent).toBe(true);
  });

  it("calls acute respiratory acidosis when bicarbonate has barely risen", () => {
    const result = interpret(gas({ ph: 7.26, paco2: 60, hco3: 26 }));
    expect(result.process).toBe("respiratory_acidosis");
    expect(result.course).toBe("acute");
    expect(result.headline).toBe("Acidose respiratória aguda");
    expect(result.consistency?.consistent).toBe(true);
  });

  it("calls chronic respiratory acidosis when bicarbonate has risen by about 4 per 10 mmHg", () => {
    const result = interpret(gas({ ph: 7.34, paco2: 60, hco3: 32 }));
    expect(result.process).toBe("respiratory_acidosis");
    expect(result.course).toBe("chronic");
    expect(result.headline).toBe("Acidose respiratória crônica");
    expect(result.consistency?.consistent).toBe(true);
  });

  it("separates acute and chronic respiratory alkalosis", () => {
    const acute = interpret(gas({ ph: 7.62, paco2: 20, hco3: 20 }));
    expect(acute.process).toBe("respiratory_alkalosis");
    expect(acute.course).toBe("acute");
    expect(acute.headline).toBe("Alcalose respiratória aguda");

    const chronic = interpret(gas({ ph: 7.47, paco2: 20, hco3: 14 }));
    expect(chronic.process).toBe("respiratory_alkalosis");
    expect(chronic.course).toBe("chronic");
    expect(chronic.headline).toBe("Alcalose respiratória crônica");
    expect(chronic.consistency?.consistent).toBe(true);
  });

  it("accepts metabolic alkalosis inside the Berend and ATS bands", () => {
    const result = interpret(gas({ ph: 7.5, paco2: 48, hco3: 36, na: 140, cl: 96 }));
    expect(result.process).toBe("metabolic_alkalosis");
    expect(result.coexisting).toEqual([]);
    expect(result.compensationTitle).toBe("Compensação respiratória na faixa esperada");
    expect(result.consistency?.consistent).toBe(true);
  });

  it("calls mixed alkalosis when both PaCO2 and bicarbonate push the pH up", () => {
    const result = interpret(gas({ ph: 7.78, paco2: 25, hco3: 36 }));
    expect(result.process).toBe("mixed_alkalosis");
    expect(result.headline).toBe("Alcalose mista (respiratória e metabólica)");
  });

  it("labels a normal gap metabolic acidosis as hyperchloremic", () => {
    const result = interpret(gas({ ph: 7.3, paco2: 29, hco3: 14, na: 140, cl: 114 }));
    expect(result.process).toBe("metabolic_acidosis");
    expect(result.coexisting).toEqual([]);
    expect(result.anionGap?.elevated).toBe(false);
    expect(result.delta).toBeNull();
    expect(result.bullets.join(" ")).toContain("hiperclorêmica");
    expect(result.electrolyteFlags).toContainEqual({ key: "cl", value: 114, kind: "high" });
  });

  it("corrects the anion gap for a low albumin and uses the corrected value", () => {
    const result = interpret(gas({ ph: 7.4, paco2: 40, hco3: 24, na: 140, cl: 104, albumin: 2 }));
    expect(result.anionGap).toMatchObject({ raw: 12, corrected: 17, used: 17, elevated: true });
    expect(result.headline).toBe("pH na faixa, com ânion gap elevado");
  });

  it("raises a hidden metabolic alkalosis when the delta ratio is above 2", () => {
    const result = interpret(gas({ ph: 7.4, paco2: 40, hco3: 22, na: 145, cl: 90 }));
    expect(result.anionGap?.raw).toBe(33);
    expect(result.delta?.category).toBe("hagma_plus_alkalosis");
    expect(result.coexisting).toContain("metabolic_alkalosis");
  });

  it("does not call a normal gas a disorder", () => {
    const result = interpret(gas({ ph: 7.4, paco2: 40, hco3: 24, na: 140, cl: 104, k: 4, be: 0, lactate: 1, pao2: 95, sao2: 98 }));
    expect(result.process).toBe("normal");
    expect(result.anionGap?.elevated).toBe(false);
    expect(result.lactate?.level).toBe("normal");
    expect(result.consistency?.consistent).toBe(true);
    expect(result.alerts).toEqual([]);
  });

  it("computes PaO2/FiO2 from a percent or a fraction and bands it", () => {
    const moderate = interpret(gas({ ph: 7.4, paco2: 40, hco3: 24, pao2: 100, fio2: 0.5 }));
    expect(moderate.oxygen).toMatchObject({ pfRatio: 200, pfBand: "moderate" });

    const room = interpret(gas({ ph: 7.4, paco2: 40, hco3: 24, pao2: 90, fio2: 0.21 }));
    expect(room.oxygen?.pfRatio).toBe(429);
    expect(room.oxygen?.pfBand).toBe("normal");

    const severe = interpret(gas({ ph: 7.4, paco2: 40, hco3: 24, pao2: 80, fio2: 1 }));
    expect(severe.oxygen).toMatchObject({ pfRatio: 80, pfBand: "severe" });
  });

  it("refuses to classify when a core value is missing, but still reports the gap", () => {
    const result = interpret(gas({ paco2: 40, hco3: 24, na: 140, cl: 100 }));
    expect(result.process).toBe("insufficient");
    expect(result.partial).toBe(true);
    expect(result.anionGap?.raw).toBe(16);
    expect(result.headline).toMatch(/insuficientes/i);
  });

  it("flags hypoglycemia, hypokalemia and a discordant base excess", () => {
    const result = interpret(gas({ ph: 7.25, paco2: 26, hco3: 12, be: 5, k: 2.8, glucose: 50 }));
    expect(result.beNote).toMatch(/discorda/);
    expect(result.electrolyteFlags).toContainEqual({ key: "k", value: 2.8, kind: "low" });
    expect(result.glucoseNote).toMatch(/hipoglicemia/);
    expect(result.alerts.some((alert) => alert.includes("discorda"))).toBe(true);
  });

  it("stays consistent when the pH is the rounded Henderson-Hasselbalch value", () => {
    const ph = roundTo(hendersonHasselbalch(18, 34), 2);
    const result = interpret(gas({ ph, paco2: 34, hco3: 18 }));
    expect(result.consistency?.consistent).toBe(true);
    expect(["metabolic_acidosis", "compensated_metabolic_acidosis"]).toContain(result.process);
  });
});
