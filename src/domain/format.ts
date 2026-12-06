/** Half-up rounding that stays stable for binary fractions like 0.1 × 18. */
export function roundTo(n: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round((n + Number.EPSILON) * factor) / factor;
}

/** Brazilian decimal comma, fixed number of places. */
export function formatPt(n: number, digits?: number): string {
  const places =
    digits ??
    (Math.abs(roundTo(n, 1) - roundTo(n, 0)) < 1e-9 ? 0 : 1);
  return roundTo(n, places).toFixed(places).replace(".", ",");
}

export function formatRatio(n: number): string {
  const rounded = roundTo(n, 2);
  const places = Number.isInteger(rounded) ? 0 : Number.isInteger(roundTo(rounded, 1)) ? 1 : 2;
  return rounded.toFixed(places).replace(".", ",");
}

export function parseLocaleNumber(raw: string): number | null {
  const trimmed = raw.trim().replace(/\s/g, "");
  if (!trimmed || trimmed === "-" || trimmed === "+" || trimmed === "," || trimmed === ".") {
    return null;
  }
  if (!/^[+-]?\d+(?:[.,]\d+)?$/.test(trimmed)) return null;
  const value = Number(trimmed.replace(",", "."));
  return Number.isFinite(value) ? value : null;
}
