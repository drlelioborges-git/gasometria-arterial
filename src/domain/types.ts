/** Arterial blood gas inputs. Null means "not informed". FiO2 is a fraction (0.21–1). Albumin is g/dL. */
export interface GasValues {
  ph: number | null;
  paco2: number | null;
  pao2: number | null;
  hco3: number | null;
  be: number | null;
  sao2: number | null;
  lactate: number | null;
  na: number | null;
  k: number | null;
  cl: number | null;
  glucose: number | null;
  albumin: number | null;
  fio2: number | null;
}

export type FieldKey = keyof GasValues;

export type Process =
  | "insufficient"
  | "normal"
  | "metabolic_acidosis"
  | "metabolic_alkalosis"
  | "respiratory_acidosis"
  | "respiratory_alkalosis"
  | "mixed_acidosis"
  | "mixed_alkalosis"
  | "compensated_respiratory_acidosis"
  | "compensated_respiratory_alkalosis"
  | "compensated_metabolic_acidosis"
  | "compensated_metabolic_alkalosis"
  | "indeterminate";

export type Course =
  | "acute"
  | "chronic"
  | "intermediate"
  | "acute_or_chronic"
  | "extra_metabolic_acidosis"
  | "extra_metabolic_alkalosis";

export type Coexisting =
  | "respiratory_acidosis"
  | "respiratory_alkalosis"
  | "metabolic_acidosis"
  | "metabolic_alkalosis";

export type PhStatus = "acidemia" | "alkalemia" | "normal" | "unknown";

export type DeltaCategory =
  | "nagma"
  | "mixed_nagma_hagma"
  | "hagma"
  | "hagma_plus_alkalosis"
  | "no_hco3_drop";

export type PfBand = "normal" | "reduced" | "mild" | "moderate" | "severe";

export type LactateLevel = "normal" | "elevated" | "high";

export interface FormulaLine {
  name: string;
  expression: string;
  application: string;
}

export interface AnionGapReport {
  raw: number;
  corrected: number | null;
  used: number;
  elevated: boolean;
  albumin: number | null;
}

export interface DeltaReport {
  agUsed: number;
  deltaAg: number;
  deltaHco3: number;
  ratio: number | null;
  category: DeltaCategory;
}

export interface OxygenReport {
  pao2: number | null;
  sao2: number | null;
  fio2: number | null;
  pfRatio: number | null;
  pfBand: PfBand | null;
  hypoxemia: "none" | "mild" | "severe" | null;
}

export interface LactateReport {
  value: number;
  level: LactateLevel;
  excessOver1: number;
}

export interface ConsistencyReport {
  calculatedPh: number;
  difference: number;
  consistent: boolean;
}

export interface ElectrolyteFlag {
  key: "na" | "k" | "cl";
  value: number;
  kind: "low" | "high";
}

export interface Band {
  center: number;
  low: number;
  high: number;
  tolerance: number;
}

export interface Interpretation {
  process: Process;
  course: Course | null;
  coexisting: Coexisting[];
  phStatus: PhStatus;
  headline: string;
  lede: string;
  /** Ordered clinical sentences shown under the headline. */
  bullets: string[];
  compensationTitle: string | null;
  compensationDetail: string | null;
  anionGap: AnionGapReport | null;
  delta: DeltaReport | null;
  oxygen: OxygenReport | null;
  lactate: LactateReport | null;
  electrolyteFlags: ElectrolyteFlag[];
  electrolytesNote: string | null;
  glucoseNote: string | null;
  beNote: string | null;
  consistency: ConsistencyReport | null;
  formulas: FormulaLine[];
  alerts: string[];
  partial: boolean;
  disclaimer: string;
}
