import Tesseract from "tesseract.js";

const SIMD_PROBE = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11,
]);

let workerPromise: Promise<Tesseract.Worker> | null = null;
let progressListener: (message: string) => void = () => {};

export function onOcrProgress(listener: (message: string) => void): void {
  progressListener = listener;
}

function asset(path: string): string {
  const base = import.meta.env.BASE_URL;
  const root = base.endsWith("/") ? base : `${base}/`;
  return new URL(path, window.location.origin + root).href;
}

function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    "loading tesseract core": "Preparando o leitor",
    "initializing tesseract": "Iniciando o leitor",
    "loading language traineddata": "Carregando português e inglês",
    "initializing api": "Abrindo o leitor",
    "recognizing text": "Lendo os números",
  };
  return labels[status] ?? "Lendo a imagem neste aparelho";
}

function simdAvailable(): boolean {
  try {
    return WebAssembly.validate(SIMD_PROBE);
  } catch {
    return false;
  }
}

async function boot(coreFile: string): Promise<Tesseract.Worker> {
  const worker = await Tesseract.createWorker("por+eng", Tesseract.OEM.LSTM_ONLY, {
    workerPath: asset("tesseract/worker.min.js"),
    corePath: asset(`tesseract/${coreFile}`),
    langPath: asset("tessdata"),
    gzip: true,
    cacheMethod: "none",
    workerBlobURL: false,
    logger: (message) => {
      const percent = Math.round((message.progress ?? 0) * 100);
      progressListener(`${statusLabel(message.status)}… ${percent}%`);
    },
  });
  await worker.setParameters({
    tessedit_pageseg_mode: Tesseract.PSM.SINGLE_BLOCK,
    preserve_interword_spaces: "1",
  });
  return worker;
}

async function getWorker(): Promise<Tesseract.Worker> {
  if (!workerPromise) {
    const files = simdAvailable()
      ? ["tesseract-core-simd-lstm.wasm.js", "tesseract-core-lstm.wasm.js"]
      : ["tesseract-core-lstm.wasm.js"];
    workerPromise = (async () => {
      let lastError: unknown;
      for (const file of files) {
        try {
          return await boot(file);
        } catch (error) {
          lastError = error;
        }
      }
      throw lastError instanceof Error ? lastError : new Error("Não foi possível iniciar o leitor.");
    })().catch((error: unknown) => {
      workerPromise = null;
      throw error;
    });
  }
  return workerPromise;
}

/** OCR stays on-device. Language files are served by this app; nothing is uploaded. */
export async function recognizeImage(image: Tesseract.ImageLike): Promise<string> {
  const worker = await getWorker();
  const result = await worker.recognize(image, {}, { text: true });
  return result.data.text ?? "";
}

export async function releaseOcr(): Promise<void> {
  progressListener = () => {};
  if (!workerPromise) return;
  const pending = workerPromise;
  workerPromise = null;
  try {
    const worker = await pending;
    await worker.terminate();
  } catch {
    // The worker never started; nothing to free.
  }
}
