import { readFileSync } from "node:fs";
import { createWorker, PSM } from "tesseract.js";
import { describe, expect, it } from "vitest";
import { parseGasometryText } from "../src/domain/parse";
import { FIXTURE } from "./helpers";

describe("OCR do exemplo sintético", () => {
  it("lê os onze campos do laudo sem identificadores", async () => {
    const worker = await createWorker("por+eng", 1, {
      langPath: "public/tessdata",
      gzip: true,
      cacheMethod: "none",
    });
    try {
      await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
      const image = readFileSync("fixtures/teste-gaso.png");
      const { data } = await worker.recognize(image, {}, { text: true });
      const parsed = parseGasometryText(data.text);
      expect(parsed, data.text).toEqual(FIXTURE);
    } finally {
      await worker.terminate();
    }
  });
});
