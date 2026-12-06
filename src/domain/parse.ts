import { parseLocaleNumber } from "./format";
import type { FieldKey, GasValues } from "./types";

const EMPTY: GasValues = {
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

interface Spec {
  key: FieldKey;
  label: RegExp;
  accept: (value: number) => boolean;
  transform?: (value: number) => number;
}

function between(min: number, max: number) {
  return (value: number) => value >= min && value <= max;
}

/**
 * Label patterns are ordered so PaCO2 is tried before PaO2.
 * The number is taken from the text immediately after the label, so the
 * digit inside "HCO3" or "PaO2" is never used as the value.
 */
const SPECS: Spec[] = [
  { key: "paco2", label: /Pa\s*C\s*[O0]\s*2|P\s*C\s*[O0]\s*2/gi, accept: between(5, 200) },
  { key: "fio2", label: /Fi\s*[O0]\s*2/gi, accept: between(0.15, 1), transform: normalizeFio2 },
  { key: "pao2", label: /Pa\s*[O0]\s*2|P\s*[O0]\s*2/gi, accept: between(15, 700) },
  { key: "hco3", label: /HC[O0]\s*3|bicarbonato/gi, accept: between(1, 80) },
  { key: "sao2", label: /Sa\s*[O0]\s*2|Sat\s*[O0]\s*2|saturacao/gi, accept: between(40, 100) },
  { key: "ph", label: /\bpH\b/gi, accept: between(6.5, 8) },
  { key: "be", label: /\bBE\b|excesso de base|base excess/gi, accept: between(-40, 40) },
  { key: "lactate", label: /lactato|lactate/gi, accept: between(0, 40) },
  { key: "glucose", label: /glicose|glucose|glicemia/gi, accept: between(10, 2000) },
  { key: "albumin", label: /albumina|albumin/gi, accept: between(0.5, 7), transform: normalizeAlbumin },
  { key: "na", label: /\bNa\b|sodio/gi, accept: between(80, 200) },
  { key: "k", label: /\bK\b|potassio/gi, accept: between(0.5, 15) },
  { key: "cl", label: /\bCl\b|\bCI\b|cloro|cloreto/gi, accept: between(50, 160) },
];

/** 21, 50 or 100 means percent. 0.21–1 means a fraction. */
export function normalizeFio2(value: number): number {
  if (value > 1 && value <= 100) return value / 100;
  return value;
}

/** Values above 10 are read as g/L (35 → 3.5 g/dL), which is how some Brazilian labs report albumin. */
export function normalizeAlbumin(value: number): number {
  if (value > 10) return value / 10;
  return value;
}

export function normalizeGasText(text: string): string {
  return text
    .replace(/\r/g, "")
    .replace(/[\u2010\u2011\u2012\u2013\u2014\u2212\uFE63\uFF0D]/g, "-")
    .replace(/[₂²]/g, "2")
    .replace(/[₃³]/g, "3")
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

function firstAccepted(text: string, spec: Spec): number | null {
  const expression = new RegExp(spec.label.source, spec.label.flags);
  let match: RegExpExecArray | null;
  while ((match = expression.exec(text))) {
    const slice = text.slice(match.index + match[0].length, match.index + match[0].length + 28);
    const found = slice.match(/^\s*[:=]?\s*([+-]?)\s*(\d{1,4}(?:[.,]\d{1,3})?)/);
    if (!found) continue;
    const parsed = parseLocaleNumber(`${found[1]}${found[2]}`);
    if (parsed == null) continue;
    const value = spec.transform ? spec.transform(parsed) : parsed;
    if (spec.accept(value)) return value;
  }
  return null;
}

/** Pull gasometry numbers out of OCR text. Implausible reads are left empty for the physician to fill. */
export function parseGasometryText(text: string): GasValues {
  const normalized = normalizeGasText(text);
  const values: GasValues = { ...EMPTY };
  for (const spec of SPECS) {
    values[spec.key] = firstAccepted(normalized, spec);
  }
  return values;
}

export function countParsed(values: GasValues): number {
  return Object.values(values).filter((value) => value != null).length;
}

export function emptyValues(): GasValues {
  return { ...EMPTY };
}
