import { roundTo } from "./format";
import { REF } from "./reference";
import type { Band, PfBand } from "./types";

/**
 * Henderson–Hasselbalch for plasma, with pK 6.1 and α 0.0301 mmol/L/mmHg:
 * pH = 6.1 + log10( HCO3 / (0.0301 × PaCO2) ).
 */
export function hendersonHasselbalch(hco3: number, paco2: number): number {
  return REF.pk + Math.log10(hco3 / (REF.co2Solubility * paco2));
}

function makeBand(center: number, tolerance: number): Band {
  const rounded = roundTo(center, 1);
  return {
    center: rounded,
    low: roundTo(rounded - tolerance, 1),
    high: roundTo(rounded + tolerance, 1),
    tolerance,
  };
}

/** Winter's formula. Expected PaCO2 = 1.5 × HCO3 + 8 ± 2. */
export function winterBand(hco3: number): Band {
  return makeBand(1.5 * hco3 + 8, 2);
}

/**
 * Expected PaCO2 in metabolic alkalosis.
 * Union of Berend, NEJM 2018 (0.7 × ΔHCO3 ± 2) and the ATS rule (0.6 × ΔHCO3),
 * each with ± 2 mmHg, so a value inside either source counts as adequate.
 */
export function metabolicAlkalosisCo2Band(hco3: number): Band & { berend: number; ats: number } {
  const delta = hco3 - REF.hco3Center;
  const berend = 40 + 0.7 * delta;
  const ats = 40 + 0.6 * delta;
  const low = roundTo(Math.min(berend, ats) - 2, 1);
  const high = roundTo(Math.max(berend, ats) + 2, 1);
  return {
    center: roundTo((berend + ats) / 2, 1),
    low,
    high,
    tolerance: 2,
    berend: roundTo(berend, 1),
    ats: roundTo(ats, 1),
  };
}

/** Acute respiratory acidosis: HCO3 rises ~1 mEq/L per 10 mmHg of PaCO2. ±2. */
export function acuteRespiratoryAcidosisBand(paco2: number): Band {
  return makeBand(REF.hco3Center + 0.1 * (paco2 - REF.co2Center), 2);
}

/**
 * Chronic respiratory acidosis: HCO3 rises ~4 mEq/L per 10 mmHg (Berend 2018).
 * ±3 covers the published span of about 3–5 mEq/L per 10 mmHg.
 */
export function chronicRespiratoryAcidosisBand(paco2: number): Band {
  return makeBand(REF.hco3Center + 0.4 * (paco2 - REF.co2Center), 3);
}

/** Acute respiratory alkalosis: HCO3 falls ~2 mEq/L per 10 mmHg. ±2. */
export function acuteRespiratoryAlkalosisBand(paco2: number): Band {
  return makeBand(REF.hco3Center - 0.2 * (REF.co2Center - paco2), 2);
}

/** Chronic respiratory alkalosis: HCO3 falls ~5 mEq/L per 10 mmHg. ±2. */
export function chronicRespiratoryAlkalosisBand(paco2: number): Band {
  return makeBand(REF.hco3Center - 0.5 * (REF.co2Center - paco2), 2);
}

/** Rule-of-thumb pH change. Shown as a check, not as the classifier. */
export function expectedPhRespiratory(
  paco2: number,
  time: "acute" | "chronic",
  direction: "acidosis" | "alkalosis",
): number {
  const delta = Math.abs(paco2 - REF.co2Center);
  const perMm = time === "acute" ? 0.008 : 0.003;
  const shift = perMm * delta;
  const ph = direction === "acidosis" ? REF.phCenter - shift : REF.phCenter + shift;
  return roundTo(ph, 2);
}

/**
 * Standard base excess approximation (extracellular, Van Slyke / Siggaard-Andersen):
 * SBE ≈ 0.93 × [(HCO3 − 24.4) + 14.8 × (pH − 7.40)].
 */
export function approximateStandardBaseExcess(hco3: number, ph: number): number {
  return roundTo(0.93 * (hco3 - 24.4 + 14.8 * (ph - REF.phCenter)), 1);
}

/** AG = Na − (Cl + HCO3), potassium not included. */
export function anionGap(na: number, cl: number, hco3: number): number {
  return roundTo(na - (cl + hco3), 1);
}

/** Figge 1998: add 2.5 mEq/L for each 1 g/dL of albumin below 4.0 (subtract if higher). */
export function albuminCorrectedAnionGap(ag: number, albuminGdl: number): number {
  return roundTo(ag + REF.albuminFactor * (REF.albuminNormal - albuminGdl), 1);
}

export function pfRatio(pao2: number, fio2Fraction: number): number {
  return roundTo(pao2 / fio2Fraction, 0);
}

/** Bands of the Berlin definition, plus a normal / mildly reduced split above 300. Not a diagnosis of ARDS. */
export function pfBand(pf: number): PfBand {
  if (pf >= 400) return "normal";
  if (pf > 300) return "reduced";
  if (pf > 200) return "mild";
  if (pf > 100) return "moderate";
  return "severe";
}

export function inBand(value: number, band: Band): boolean {
  return value >= band.low - 0.05 && value <= band.high + 0.05;
}
