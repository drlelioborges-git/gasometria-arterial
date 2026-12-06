import { countParsed, parseGasometryText } from "../domain/parse";
import type { GasValues } from "../domain/types";
import { recognizeImage } from "./engine";
import { contrastImage } from "./preprocess";

export interface ReadResult {
  text: string;
  values: GasValues;
}

function score(values: GasValues): number {
  const found = countParsed(values);
  const core = values.ph != null && values.paco2 != null && values.hco3 != null ? 3 : 0;
  return found + core;
}

/**
 * Read a local image. A second pass with contrast runs only when the first pass
 * finds few fields. The image is never sent anywhere.
 */
export async function readGasometryImage(file: Blob): Promise<ReadResult> {
  const firstText = await recognizeImage(file);
  const first: ReadResult = { text: firstText, values: parseGasometryText(firstText) };
  if (score(first.values) >= 8) return first;

  try {
    const enhanced = await contrastImage(file);
    const secondText = await recognizeImage(enhanced);
    const second: ReadResult = { text: secondText, values: parseGasometryText(secondText) };
    return score(second.values) > score(first.values) ? second : first;
  } catch {
    return first;
  }
}
