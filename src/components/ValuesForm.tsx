import { FIELD_DEFS, type GasInputs } from "../domain/inputs";
import type { FieldKey } from "../domain/types";

interface ValuesFormProps {
  inputs: GasInputs;
  ocrText: string;
  previewUrl: string | null;
  error: string | null;
  onChange: (key: FieldKey, value: string) => void;
  onRoomAir: () => void;
  onSubmit: () => void;
  onReset: () => void;
  onClearPhoto: () => void;
}

export function ValuesForm({
  inputs,
  ocrText,
  previewUrl,
  error,
  onChange,
  onRoomAir,
  onSubmit,
  onReset,
  onClearPhoto,
}: ValuesFormProps) {
  const filled = FIELD_DEFS.filter((field) => inputs[field.key].trim()).length;
  const groups = ["Ácido-base", "Oxigenação", "Eletrólitos", "Outros"] as const;

  return (
    <form
      className="sheet"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <p className="kicker">Passo 2</p>
      <h1>Conferir valores</h1>
      <p className="lede">
        {ocrText
          ? `A leitura preencheu ${filled} campo${filled === 1 ? "" : "s"}. Corrija vírgula, sinal e letra trocada antes de interpretar.`
          : "Digite o que está no laudo. Vírgula ou ponto servem para decimal."}
      </p>

      {error ? (
        <p className="alert" role="alert">
          {error}
        </p>
      ) : null}

      {previewUrl ? (
        <figure className="preview">
          <img src={previewUrl} alt="Recorte local da gasometria, visível só neste aparelho" />
          <figcaption>
            <button type="button" className="text-button" onClick={onClearPhoto}>
              Apagar foto da memória
            </button>
          </figcaption>
        </figure>
      ) : null}

      {ocrText ? (
        <details className="ocr-text">
          <summary>Texto lido na imagem</summary>
          <pre>{ocrText}</pre>
        </details>
      ) : null}

      {groups.map((group) => (
        <fieldset key={group}>
          <legend>{group}</legend>
          <div className="grid">
            {FIELD_DEFS.filter((field) => field.group === group).map((field) => (
              <label key={field.key} className="field">
                <span>
                  {field.label}
                  {field.required ? <abbr title="necessário para classificar o distúrbio"> *</abbr> : null}
                  {field.unit ? <small> {field.unit}</small> : null}
                </span>
                <input
                  name={`gas-${field.key}`}
                  inputMode="decimal"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="done"
                  aria-label={field.label}
                  value={inputs[field.key]}
                  onChange={(event) => onChange(field.key, event.target.value)}
                />
                {field.hint ? <small className="hint">{field.hint}</small> : null}
              </label>
            ))}
          </div>
          {group === "Oxigenação" ? (
            <button type="button" className="choice" onClick={onRoomAir}>
              FiO2 de ar ambiente (21%)
            </button>
          ) : null}
        </fieldset>
      ))}

      <p className="fine">Os três primeiros campos classificam o distúrbio. O resto refine ânion gap, oxigenação e lactato.</p>

      <div className="dock">
        <div className="dock-inner">
          <button type="submit" className="primary">
            Interpretar
          </button>
          <button type="button" className="text-button" onClick={onReset}>
            Nova análise
          </button>
        </div>
      </div>
    </form>
  );
}
