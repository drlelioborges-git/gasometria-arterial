/**
 * Adult reference points used by the interpreter.
 * Compensation bands follow the sources named in formulas.ts.
 * They are population estimates, not patient-specific targets.
 */
export const REF = {
  phLow: 7.35,
  phHigh: 7.45,
  phCenter: 7.4,
  co2Low: 35,
  co2High: 45,
  co2Center: 40,
  hco3Low: 22,
  hco3High: 26,
  hco3Center: 24,
  beLow: -2,
  beHigh: 2,
  pao2Low: 80,
  pao2Severe: 60,
  sao2Low: 95,
  sao2Concern: 92,
  naLow: 135,
  naHigh: 145,
  kLow: 3.5,
  kHigh: 5,
  clLow: 98,
  clHigh: 106,
  agLow: 8,
  agHigh: 12,
  /** Normal anion gap subtracted in the delta ratio (LITFL / teaching value). */
  agDeltaBaseline: 12,
  albuminNormal: 4,
  albuminFactor: 2.5,
  lactateElevated: 2,
  lactateHigh: 4,
  glucoseLow: 70,
  glucoseHigh: 180,
  /** |measured pH − Henderson-Hasselbalch| above this is flagged. */
  phConsistencyTolerance: 0.03,
  /** Solubility of CO2, mmol/L per mmHg. */
  co2Solubility: 0.0301,
  pk: 6.1,
} as const;

export const DISCLAIMER =
  "Apoio à decisão, não é diagnóstico nem conduta. Não substitui o julgamento clínico, o contexto do paciente nem a conferência do laudo original. As faixas de compensação são estimativas de estudos populacionais e pressupõem um distúrbio simples, quase em equilíbrio. Amostra venosa, erro de leitura, dois distúrbios ao mesmo tempo e o tempo de evolução mudam a interpretação.";
