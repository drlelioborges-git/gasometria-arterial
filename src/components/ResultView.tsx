import { formatPt, formatRatio } from "../domain/format";
import { FIELD_DEFS } from "../domain/inputs";
import { REF } from "../domain/reference";
import type { FieldKey, GasValues, Interpretation, PhStatus } from "../domain/types";

interface ResultViewProps {
  result: Interpretation;
  values: GasValues;
  onEdit: () => void;
  onReset: () => void;
}

const STATUS_LABEL: Record<PhStatus, string> = {
  acidemia: "Acidemia",
  alkalemia: "Alcalemia",
  normal: "pH na faixa",
  unknown: "pH não classificado",
};

function showValue(key: FieldKey, value: number): string {
  if (key === "fio2") return `${Math.round(value <= 1 ? value * 100 : value)}%`;
  if (key === "ph") return formatPt(value, 2);
  return formatPt(value);
}

function sideLabel(value: number, low: number, high: number): string {
  if (value < low) return "baixo";
  if (value > high) return "alto";
  return "na faixa";
}

export function ResultView({ result, values, onEdit, onReset }: ResultViewProps) {
  const tone = result.phStatus === "unknown" ? "normal" : result.phStatus;
  return (
    <article className="sheet result">
      <p className="kicker">Leitura</p>
      {result.phStatus !== "unknown" ? <p className={`badge tone-${tone}`}>{STATUS_LABEL[result.phStatus]}</p> : null}
      <h1 data-testid="result-headline">{result.headline}</h1>
      <p className="lede">{result.lede}</p>
      <p className="support-line">Apoio à decisão. Confira o laudo e o quadro clínico.</p>

      <div className="chips">
        <div className={`chip tone-${tone}`}>
          <span>pH</span>
          <strong>{values.ph == null ? "—" : formatPt(values.ph, 2)}</strong>
          <small>{result.phStatus === "unknown" ? "" : STATUS_LABEL[result.phStatus]}</small>
        </div>
        <div className="chip">
          <span>PaCO2</span>
          <strong>{values.paco2 == null ? "—" : formatPt(values.paco2)}</strong>
          <small>{values.paco2 == null ? "" : `${sideLabel(values.paco2, REF.co2Low, REF.co2High)} · mmHg`}</small>
        </div>
        <div className="chip">
          <span>HCO3</span>
          <strong>{values.hco3 == null ? "—" : formatPt(values.hco3)}</strong>
          <small>{values.hco3 == null ? "" : `${sideLabel(values.hco3, REF.hco3Low, REF.hco3High)} · mEq/L`}</small>
        </div>
      </div>

      {result.alerts.map((alert) => (
        <p className="alert" role="alert" key={alert}>
          {alert}
        </p>
      ))}

      {result.compensationTitle ? (
        <section className="card emphasis">
          <h2>{result.compensationTitle}</h2>
          <p>{result.compensationDetail}</p>
        </section>
      ) : null}

      <section className="card">
        <h2>Números usados</h2>
        <dl className="used">
          {FIELD_DEFS.filter((field) => values[field.key] != null).map((field) => (
            <div key={field.key}>
              <dt>
                {field.label}
                {field.unit ? ` (${field.unit})` : ""}
              </dt>
              <dd>{showValue(field.key, values[field.key] as number)}</dd>
            </div>
          ))}
        </dl>
      </section>

      {result.anionGap ? (
        <section className="card">
          <h2>Ânion gap</h2>
          <p className="stat">
            <strong>{formatPt(result.anionGap.used)}</strong>
            <span>{result.anionGap.elevated ? "elevado para a referência 8–12" : "dentro de 8–12"}</span>
          </p>
          {result.anionGap.corrected != null ? (
            <p className="fine">
              Sem correção: {formatPt(result.anionGap.raw)}. Com albumina: {formatPt(result.anionGap.corrected)}.
            </p>
          ) : null}
          {result.delta ? (
            <p className="fine">
              {result.delta.ratio == null
                ? `ΔAG ${formatPt(result.delta.deltaAg)}, sem queda relevante de HCO3.`
                : `Razão delta ${formatRatio(result.delta.ratio)} (ΔAG ${formatPt(result.delta.deltaAg)} / ΔHCO3 ${formatPt(result.delta.deltaHco3)}).`}
            </p>
          ) : null}
        </section>
      ) : null}

      {result.bullets.length ? (
        <section>
          <h2>Por que esta leitura</h2>
          <ul className="reading">
            {result.bullets.map((bullet) => (
              <li key={bullet}>{bullet}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {result.formulas.length ? (
        <section className="card">
          <h2>Fórmulas usadas</h2>
          <ol className="formulas">
            {result.formulas.map((formula) => (
              <li key={formula.name}>
                <strong>{formula.name}</strong>
                <code>{formula.expression}</code>
                <p>{formula.application}</p>
              </li>
            ))}
          </ol>
          <p className="fine">
            Winter para acidose metabólica. Alcalose metabólica: Berend, NEJM 2018 (0,7 × ΔHCO3) e a regra 0,6 da ATS.
            Resposta aguda e crônica da PaCO2: cerca de 1 e 4 mEq/L de HCO3 a cada 10 mmHg na acidose; 2 e 5 na alcalose.
            Ânion gap sem potássio. Albumina: Figge 1998. Razão delta pelos cortes 0,4 / 0,8 / 2.
          </p>
        </section>
      ) : null}

      <p className="disclaimer">{result.disclaimer}</p>

      <div className="dock">
        <div className="dock-inner">
          <button type="button" className="primary" onClick={onEdit}>
            Corrigir valores
          </button>
          <button type="button" className="text-button" onClick={onReset}>
            Nova análise
          </button>
        </div>
      </div>
    </article>
  );
}
