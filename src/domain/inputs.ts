import { formatPt, parseLocaleNumber } from "./format";
import { normalizeAlbumin, normalizeFio2 } from "./parse";
import type { FieldKey, GasValues } from "./types";

export interface FieldDef {
  key: FieldKey;
  label: string;
  unit: string;
  group: "Ácido-base" | "Oxigenação" | "Eletrólitos" | "Outros";
  required?: boolean;
  hint?: string;
  digits?: number;
}

export const FIELD_DEFS: FieldDef[] = [
  { key: "ph", label: "pH", unit: "", group: "Ácido-base", required: true, digits: 2 },
  { key: "paco2", label: "PaCO2", unit: "mmHg", group: "Ácido-base", required: true },
  { key: "hco3", label: "HCO3", unit: "mEq/L", group: "Ácido-base", required: true },
  { key: "be", label: "BE", unit: "mEq/L", group: "Ácido-base", hint: "Excesso de base, se constar" },
  { key: "pao2", label: "PaO2", unit: "mmHg", group: "Oxigenação" },
  { key: "sao2", label: "SaO2", unit: "%", group: "Oxigenação" },
  { key: "fio2", label: "FiO2", unit: "%", group: "Oxigenação", hint: "21 em ar ambiente" },
  { key: "na", label: "Na", unit: "mEq/L", group: "Eletrólitos" },
  { key: "k", label: "K", unit: "mEq/L", group: "Eletrólitos" },
  { key: "cl", label: "Cl", unit: "mEq/L", group: "Eletrólitos" },
  { key: "albumin", label: "Albumina", unit: "g/dL", group: "Eletrólitos", hint: "Opcional, corrige o ânion gap" },
  { key: "lactate", label: "Lactato", unit: "mmol/L", group: "Outros" },
  { key: "glucose", label: "Glicose", unit: "mg/dL", group: "Outros" },
];

export type GasInputs = Record<FieldKey, string>;

export function emptyInputs(): GasInputs {
  return {
    ph: "",
    paco2: "",
    pao2: "",
    hco3: "",
    be: "",
    sao2: "",
    lactate: "",
    na: "",
    k: "",
    cl: "",
    glucose: "",
    albumin: "",
    fio2: "",
  };
}

export function formatFieldInput(key: FieldKey, value: number): string {
  if (key === "fio2") {
    const percent = value <= 1 ? value * 100 : value;
    return String(Math.round(percent));
  }
  const digits = key === "ph" ? 2 : undefined;
  return formatPt(value, digits);
}

export function inputsFromValues(values: GasValues): GasInputs {
  const inputs = emptyInputs();
  (Object.keys(inputs) as FieldKey[]).forEach((key) => {
    const value = values[key];
    inputs[key] = value == null ? "" : formatFieldInput(key, value);
  });
  return inputs;
}

export function valuesFromInputs(inputs: GasInputs): { values: GasValues; problems: string[] } {
  const values: GasValues = {
    ph: null,
    paco2: null,
    pao2: null,
    hco3: null,
    be: null,
    sao2: null,
    lactate: null,
    na: null,
    k: null,
    cl: null,
    glucose: null,
    albumin: null,
    fio2: null,
  };
  const problems: string[] = [];
  for (const field of FIELD_DEFS) {
    const raw = inputs[field.key].trim();
    if (!raw) continue;
    const parsed = parseLocaleNumber(raw);
    if (parsed == null) {
      problems.push(`${field.label} não é um número.`);
      continue;
    }
    if (field.key === "fio2") values.fio2 = normalizeFio2(parsed);
    else if (field.key === "albumin") values.albumin = normalizeAlbumin(parsed);
    else values[field.key] = parsed;
  }
  return { values, problems };
}
