import { describe, expect, it } from "vitest";
import { inputsFromValues, valuesFromInputs } from "../src/domain/inputs";
import { parseGasometryText } from "../src/domain/parse";
import { FIXTURE, FIXTURE_TEXT } from "./helpers";

describe("parseGasometryText", () => {
  it("reads the synthetic printout, including Brazilian commas and mEq/L", () => {
    const parsed = parseGasometryText(FIXTURE_TEXT);
    expect(parsed).toEqual(FIXTURE);
  });

  it("accepts dots, unicode minus, and common OCR substitutions", () => {
    const text = `pH 7.21
PaC02 58 mmHg
Pa02 82 mmHg
HC03 18 mEq/L
BE –6 mEq/L
Sa02 95 %
Lactato 2.4
Na 140
K 4.2
CI 104
Glicose 126`;
    expect(parseGasometryText(text)).toEqual(FIXTURE);
  });

  it("does not read PaO2 out of a PaCO2 line", () => {
    const parsed = parseGasometryText("PaCO2 58 mmHg");
    expect(parsed.paco2).toBe(58);
    expect(parsed.pao2).toBeNull();
  });

  it("reads aliases and optional albumin or FiO2", () => {
    const parsed = parseGasometryText("pCO2 41\npO2 90\nbicarbonato 24\nsaturacao 97\nalbumina 3,5\nFiO2 50\nsódio 138\npotássio 4");
    expect(parsed.paco2).toBe(41);
    expect(parsed.pao2).toBe(90);
    expect(parsed.hco3).toBe(24);
    expect(parsed.sao2).toBe(97);
    expect(parsed.albumin).toBe(3.5);
    expect(parsed.fio2).toBeCloseTo(0.5);
    expect(parsed.na).toBe(138);
    expect(parsed.k).toBe(4);
  });

  it("treats albumin above 10 as g/L", () => {
    expect(parseGasometryText("Albumina 35").albumin).toBeCloseTo(3.5);
  });

  it("drops implausible OCR numbers instead of filling the form with them", () => {
    const parsed = parseGasometryText("pH 72\nPaCO2 5800\nNa 14");
    expect(parsed.ph).toBeNull();
    expect(parsed.paco2).toBeNull();
    expect(parsed.na).toBeNull();
  });

  it("keeps a spaced negative base excess", () => {
    expect(parseGasometryText("BE - 6 mEq/L").be).toBe(-6);
  });
});

describe("manual inputs", () => {
  it("round-trips the fixture through the form fields", () => {
    const inputs = inputsFromValues(FIXTURE);
    expect(inputs.ph).toBe("7,21");
    expect(inputs.paco2).toBe("58");
    expect(inputs.lactate).toBe("2,4");
    expect(inputs.be).toBe("-6");
    const { values, problems } = valuesFromInputs(inputs);
    expect(problems).toEqual([]);
    expect(values).toEqual(FIXTURE);
  });

  it("accepts a typed decimal comma and a FiO2 percent", () => {
    const { values, problems } = valuesFromInputs({
      ...inputsFromValues(FIXTURE),
      ph: "7,40",
      fio2: "40",
      albumin: "40",
    });
    expect(problems).toEqual([]);
    expect(values.ph).toBeCloseTo(7.4);
    expect(values.fio2).toBeCloseTo(0.4);
    expect(values.albumin).toBeCloseTo(4);
  });

  it("reports a field that is not a number and ignores blanks", () => {
    const { values, problems } = valuesFromInputs({
      ...inputsFromValues({ ...FIXTURE, ph: null, na: null }),
      ph: "abc",
    });
    expect(problems).toEqual(["pH não é um número."]);
    expect(values.ph).toBeNull();
    expect(values.na).toBeNull();
  });
});
