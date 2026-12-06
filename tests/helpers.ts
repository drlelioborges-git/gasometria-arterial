import type { GasValues } from "../src/domain/types";

export function gas(partial: Partial<GasValues>): GasValues {
  return {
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
    ...partial,
  };
}

/** Synthetic printout. No patient identifiers. */
export const FIXTURE_TEXT = `pH 7,21
PaCO2 58 mmHg
PaO2 82 mmHg
HCO3 18 mEq/L
BE -6 mEq/L
SaO2 95 %
Lactato 2,4
Na 140 mEq/L
K 4,2 mEq/L
Cl 104 mEq/L
Glicose 126
`;

export const FIXTURE = gas({
  ph: 7.21,
  paco2: 58,
  pao2: 82,
  hco3: 18,
  be: -6,
  sao2: 95,
  lactate: 2.4,
  na: 140,
  k: 4.2,
  cl: 104,
  glucose: 126,
});
