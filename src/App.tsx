import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { ResultView } from "./components/ResultView";
import { ValuesForm } from "./components/ValuesForm";
import { emptyInputs, inputsFromValues, valuesFromInputs, type GasInputs } from "./domain/inputs";
import { interpret } from "./domain/interpret";
import type { FieldKey, GasValues, Interpretation } from "./domain/types";
import { onOcrProgress, releaseOcr } from "./ocr/engine";
import { readGasometryImage } from "./ocr/read";

type Step = "home" | "reading" | "form" | "result";

function PrivacyNote({ compact = false }: { compact?: boolean }) {
  return (
    <aside className={compact ? "privacy compact" : "privacy"}>
      <strong>Nada sai deste aparelho.</strong>
      <p>
        {compact
          ? "Não há nome de paciente, a foto não é enviada e o resultado não fica salvo."
          : "A foto e os números ficam só na memória desta aba. Não existe campo para nome, prontuário ou qualquer identificador, e o resultado não é gravado. Não fotografe nome, pulseira, QR ou código de barras — recorte a imagem se eles aparecerem."}
      </p>
    </aside>
  );
}

export function App() {
  const [step, setStep] = useState<Step>("home");
  const [inputs, setInputs] = useState<GasInputs>(emptyInputs);
  const [preview, setPreview] = useState<string | null>(null);
  const [ocrText, setOcrText] = useState("");
  const [progress, setProgress] = useState("Lendo a imagem neste aparelho…");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Interpretation | null>(null);
  const [interpreted, setInterpreted] = useState<GasValues | null>(null);
  const request = useRef(0);
  const previewRef = useRef<string | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  previewRef.current = preview;

  useEffect(() => {
    return () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    };
  }, []);

  function replacePreview(next: string | null) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = next;
    setPreview(next);
  }

  function reset() {
    request.current += 1;
    replacePreview(null);
    setInputs(emptyInputs());
    setOcrText("");
    setError(null);
    setResult(null);
    setInterpreted(null);
    setStep("home");
    void releaseOcr();
  }

  async function handleFile(file: File) {
    const id = request.current + 1;
    request.current = id;
    replacePreview(URL.createObjectURL(file));
    setError(null);
    setResult(null);
    setOcrText("");
    setProgress("Lendo a imagem neste aparelho…");
    setStep("reading");
    onOcrProgress((message) => {
      if (request.current === id) setProgress(message);
    });
    try {
      const read = await readGasometryImage(file);
      if (request.current !== id) return;
      setOcrText(read.text.trim());
      setInputs(inputsFromValues(read.values));
      setStep("form");
    } catch {
      if (request.current !== id) return;
      setError("Não consegui ler esta imagem. Digite os valores. JPEG e PNG funcionam melhor.");
      setStep("form");
    }
  }

  function onPick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) void handleFile(file);
  }

  async function loadExample() {
    const base = import.meta.env.BASE_URL;
    const root = base.endsWith("/") ? base : `${base}/`;
    const response = await fetch(new URL("exemplo/teste-gaso.png", window.location.origin + root));
    if (!response.ok) {
      setError("O exemplo sintético não carregou.");
      setStep("form");
      return;
    }
    const blob = await response.blob();
    await handleFile(new File([blob], "exemplo-sintetico.png", { type: "image/png" }));
  }

  function submit() {
    const parsed = valuesFromInputs(inputs);
    if (parsed.problems.length) {
      setError(parsed.problems.join(" "));
      return;
    }
    setError(null);
    setInterpreted(parsed.values);
    setResult(interpret(parsed.values));
    setStep("result");
  }

  return (
    <>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={onPick} />
      <input ref={galleryRef} type="file" accept="image/*" hidden onChange={onPick} />

      {step === "home" ? (
        <main className="home">
          <header className="mast">
            <p className="kicker">Gasometria arterial</p>
            <h1>A conta fica no celular</h1>
            <p>Fotografe o laudo ou digite pH, PaCO2 e HCO3. A interpretação roda aqui, sem servidor.</p>
          </header>
          <PrivacyNote />
          <div className="actions">
            <button type="button" className="primary" onClick={() => cameraRef.current?.click()}>
              Fotografar laudo
            </button>
            <button type="button" className="secondary" onClick={() => galleryRef.current?.click()}>
              Escolher imagem da galeria
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setError(null);
                setOcrText("");
                setStep("form");
              }}
            >
              Digitar valores
            </button>
            <button type="button" className="text-button" data-testid="load-example" onClick={() => void loadExample()}>
              Carregar exemplo sintético
            </button>
          </div>
          <p className="fine center">Enquadre só os números. O exemplo incluso não tem paciente.</p>
        </main>
      ) : null}

      {step === "reading" ? (
        <main className="sheet reading-state" aria-live="polite">
          <PrivacyNote compact />
          <p className="kicker">Passo 1</p>
          <h1>Lendo neste aparelho</h1>
          <p className="lede">{progress}</p>
          <p className="fine">A primeira leitura baixa o idioma junto com o aplicativo e pode levar meio minuto. A foto não é enviada.</p>
          {preview ? <img className="preview-img" src={preview} alt="" /> : null}
        </main>
      ) : null}

      {step === "form" ? (
        <main>
          <PrivacyNote compact />
          <ValuesForm
            inputs={inputs}
            ocrText={ocrText}
            previewUrl={preview}
            error={error}
            onChange={(key: FieldKey, value: string) => {
              setInputs((current) => ({ ...current, [key]: value }));
            }}
            onRoomAir={() => setInputs((current) => ({ ...current, fio2: "21" }))}
            onSubmit={submit}
            onReset={reset}
            onClearPhoto={() => replacePreview(null)}
          />
        </main>
      ) : null}

      {step === "result" && result && interpreted ? (
        <main>
          <PrivacyNote compact />
          <ResultView result={result} values={interpreted} onEdit={() => setStep("form")} onReset={reset} />
        </main>
      ) : null}
    </>
  );
}
