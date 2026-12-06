import { formatPt, formatRatio, roundTo } from "./format";
import {
  acuteRespiratoryAcidosisBand,
  acuteRespiratoryAlkalosisBand,
  albuminCorrectedAnionGap,
  anionGap as computeAnionGap,
  approximateStandardBaseExcess,
  chronicRespiratoryAcidosisBand,
  chronicRespiratoryAlkalosisBand,
  expectedPhRespiratory,
  hendersonHasselbalch,
  inBand,
  metabolicAlkalosisCo2Band,
  pfBand,
  pfRatio,
  winterBand,
} from "./formulas";
import { DISCLAIMER, REF } from "./reference";
import type {
  AnionGapReport,
  Band,
  Coexisting,
  ConsistencyReport,
  Course,
  DeltaCategory,
  DeltaReport,
  ElectrolyteFlag,
  FormulaLine,
  GasValues,
  Interpretation,
  LactateReport,
  OxygenReport,
  PfBand,
  PhStatus,
  Process,
} from "./types";

interface RespClass {
  course: Course;
  acute: Band;
  chronic: Band;
}

interface Side {
  winter: Band;
  metAlk: ReturnType<typeof metabolicAlkalosisCo2Band>;
  resp: RespClass | null;
}

interface Decision {
  process: Process;
  course: Course | null;
  coexisting: Coexisting[];
}

function statusOf(ph: number): PhStatus {
  if (ph < REF.phLow) return "acidemia";
  if (ph > REF.phHigh) return "alkalemia";
  return "normal";
}

function classifyRespiratory(
  direction: "acidosis" | "alkalosis",
  hco3: number,
  paco2: number,
): RespClass {
  const acute =
    direction === "acidosis"
      ? acuteRespiratoryAcidosisBand(paco2)
      : acuteRespiratoryAlkalosisBand(paco2);
  const chronic =
    direction === "acidosis"
      ? chronicRespiratoryAcidosisBand(paco2)
      : chronicRespiratoryAlkalosisBand(paco2);
  const acuteHit = inBand(hco3, acute);
  const chronicHit = inBand(hco3, chronic);
  let course: Course;
  if (acuteHit && chronicHit) course = "acute_or_chronic";
  else if (acuteHit) course = "acute";
  else if (chronicHit) course = "chronic";
  else if (
    hco3 > Math.min(acute.high, chronic.high) + 0.05 &&
    hco3 < Math.max(acute.low, chronic.low) - 0.05
  ) {
    course = "intermediate";
  } else if (hco3 < Math.min(acute.low, chronic.low)) course = "extra_metabolic_acidosis";
  else course = "extra_metabolic_alkalosis";
  return { course, acute, chronic };
}

function add(list: Coexisting[], item: Coexisting) {
  if (!list.includes(item)) list.push(item);
}

function co2Side(value: number, band: Band): "inside" | "above" | "below" {
  if (value > band.high + 0.05) return "above";
  if (value < band.low - 0.05) return "below";
  return "inside";
}

function respFitsCompensation(course: Course): boolean {
  return course === "acute" || course === "chronic" || course === "intermediate" || course === "acute_or_chronic";
}

function applyRespiratoryCourse(process: Process, resp: RespClass, coexisting: Coexisting[]): { process: Process; course: Course } {
  if (resp.course === "extra_metabolic_acidosis") {
    if (process === "respiratory_acidosis") return { process: "mixed_acidosis", course: resp.course };
    add(coexisting, "metabolic_acidosis");
  } else if (resp.course === "extra_metabolic_alkalosis") {
    add(coexisting, "metabolic_alkalosis");
  }
  return { process, course: resp.course };
}

function decide(ph: number, paco2: number, hco3: number, side: Side): Decision {
  const acidemia = ph < REF.phLow;
  const alkalemia = ph > REF.phHigh;
  const co2Acid = paco2 > REF.co2High;
  const co2Alk = paco2 < REF.co2Low;
  const hcoAcid = hco3 < REF.hco3Low;
  const hcoAlk = hco3 > REF.hco3High;
  const coexisting: Coexisting[] = [];
  const winterSide = co2Side(paco2, side.winter);
  const metSide = co2Side(paco2, side.metAlk);

  if (co2Acid && hcoAcid) {
    return { process: "mixed_acidosis", course: side.resp?.course ?? null, coexisting };
  }
  if (co2Alk && hcoAlk) {
    return { process: "mixed_alkalosis", course: side.resp?.course ?? null, coexisting };
  }

  // Both high: respiratory acidosis with metabolic compensation, or metabolic alkalosis with respiratory compensation.
  if (co2Acid && hcoAlk && side.resp) {
    const respOk = respFitsCompensation(side.resp.course);
    if (acidemia) {
      const applied = applyRespiratoryCourse("respiratory_acidosis", side.resp, coexisting);
      return { process: applied.process, course: applied.course, coexisting };
    }
    if (alkalemia) {
      if (metSide === "above") add(coexisting, "respiratory_acidosis");
      if (metSide === "below") add(coexisting, "respiratory_alkalosis");
      return { process: "metabolic_alkalosis", course: null, coexisting };
    }
    if (respOk && metSide === "inside") return { process: "indeterminate", course: side.resp.course, coexisting };
    if (respOk) return { process: "compensated_respiratory_acidosis", course: side.resp.course, coexisting };
    if (metSide === "inside") return { process: "compensated_metabolic_alkalosis", course: null, coexisting };
    if (side.resp.course === "extra_metabolic_alkalosis") add(coexisting, "metabolic_alkalosis");
    if (metSide === "above") add(coexisting, "respiratory_acidosis");
    if (metSide === "below") add(coexisting, "respiratory_alkalosis");
    return { process: "indeterminate", course: side.resp.course, coexisting };
  }

  // Both low: metabolic acidosis with respiratory compensation, or respiratory alkalosis with metabolic compensation.
  if (co2Alk && hcoAcid && side.resp) {
    if (acidemia) {
      if (winterSide === "above") add(coexisting, "respiratory_acidosis");
      if (winterSide === "below") add(coexisting, "respiratory_alkalosis");
      return { process: "metabolic_acidosis", course: null, coexisting };
    }
    if (alkalemia) {
      const applied = applyRespiratoryCourse("respiratory_alkalosis", side.resp, coexisting);
      return { process: applied.process, course: applied.course, coexisting };
    }
    const respOk = respFitsCompensation(side.resp.course);
    if (winterSide === "inside" && respOk) return { process: "indeterminate", course: side.resp.course, coexisting };
    if (winterSide === "inside") return { process: "compensated_metabolic_acidosis", course: null, coexisting };
    if (respOk) return { process: "compensated_respiratory_alkalosis", course: side.resp.course, coexisting };
    if (winterSide === "below") add(coexisting, "respiratory_alkalosis");
    if (winterSide === "above") add(coexisting, "respiratory_acidosis");
    if (side.resp.course === "extra_metabolic_acidosis") add(coexisting, "metabolic_acidosis");
    if (side.resp.course === "extra_metabolic_alkalosis") add(coexisting, "metabolic_alkalosis");
    return { process: "indeterminate", course: side.resp.course, coexisting };
  }

  if (hcoAcid) {
    if (alkalemia) return { process: "indeterminate", course: null, coexisting };
    if (winterSide === "above") add(coexisting, "respiratory_acidosis");
    if (winterSide === "below") add(coexisting, "respiratory_alkalosis");
    return { process: "metabolic_acidosis", course: null, coexisting };
  }

  if (hcoAlk) {
    if (acidemia) return { process: "indeterminate", course: null, coexisting };
    if (metSide === "above") add(coexisting, "respiratory_acidosis");
    if (metSide === "below") add(coexisting, "respiratory_alkalosis");
    return { process: "metabolic_alkalosis", course: null, coexisting };
  }

  if (co2Acid && side.resp) {
    const applied = applyRespiratoryCourse("respiratory_acidosis", side.resp, coexisting);
    if (!acidemia && !alkalemia && respFitsCompensation(applied.course) && applied.process === "respiratory_acidosis") {
      return { process: "compensated_respiratory_acidosis", course: applied.course, coexisting };
    }
    return { process: applied.process, course: applied.course, coexisting };
  }

  if (co2Alk && side.resp) {
    const applied = applyRespiratoryCourse("respiratory_alkalosis", side.resp, coexisting);
    if (!acidemia && !alkalemia && respFitsCompensation(applied.course) && applied.process === "respiratory_alkalosis") {
      return { process: "compensated_respiratory_alkalosis", course: applied.course, coexisting };
    }
    return { process: applied.process, course: applied.course, coexisting };
  }

  if (acidemia || alkalemia) return { process: "indeterminate", course: null, coexisting };
  return { process: "normal", course: null, coexisting };
}

function maybeAddHiddenAlkalosis(decision: Decision, delta: DeltaReport | null) {
  if (delta?.category !== "hagma_plus_alkalosis") return;
  if (decision.course === "chronic" || decision.process === "compensated_respiratory_acidosis") return;
  if (
    decision.process === "metabolic_alkalosis" ||
    decision.process === "mixed_alkalosis" ||
    decision.process === "compensated_metabolic_alkalosis"
  ) {
    return;
  }
  add(decision.coexisting, "metabolic_alkalosis");
}

function coursePhrase(course: Course | null, kind: "acidosis" | "alkalosis"): string {
  const base = kind === "acidosis" ? "Acidose respiratória" : "Alcalose respiratória";
  switch (course) {
    case "acute":
      return `${base} aguda`;
    case "chronic":
      return `${base} crônica`;
    case "intermediate":
      return `${base} em compensação intermediária`;
    case "acute_or_chronic":
      return `${base} aguda ou em transição para crônica`;
    default:
      return base;
  }
}

function headline(decision: Decision, agElevated: boolean): string {
  const { process, course, coexisting } = decision;
  const respAcid = coexisting.includes("respiratory_acidosis");
  const respAlk = coexisting.includes("respiratory_alkalosis");
  const metAcid = coexisting.includes("metabolic_acidosis");
  const metAlk = coexisting.includes("metabolic_alkalosis");
  switch (process) {
    case "insufficient":
      return "Dados insuficientes para o distúrbio ácido-básico";
    case "normal":
      return agElevated ? "pH na faixa, com ânion gap elevado" : "Sem distúrbio ácido-básico evidente";
    case "mixed_acidosis":
      return "Acidose mista (respiratória e metabólica)";
    case "mixed_alkalosis":
      return "Alcalose mista (respiratória e metabólica)";
    case "indeterminate":
      return "Distúrbio misto ou indeterminado";
    case "metabolic_acidosis":
      if (respAcid && metAlk) return "Acidose metabólica com mais de um distúrbio associado";
      if (respAcid) return "Acidose metabólica com acidose respiratória associada";
      if (respAlk) return "Acidose metabólica com alcalose respiratória associada";
      if (metAlk) return "Acidose de ânion gap com alcalose metabólica associada";
      return "Acidose metabólica";
    case "metabolic_alkalosis":
      if (respAcid) return "Alcalose metabólica com acidose respiratória associada";
      if (respAlk) return "Alcalose metabólica com alcalose respiratória associada";
      return "Alcalose metabólica";
    case "respiratory_acidosis": {
      const base = coursePhrase(course, "acidosis");
      if (metAlk) return `${base} com alcalose metabólica associada`;
      if (metAcid) return `${base} com acidose metabólica associada`;
      return base;
    }
    case "respiratory_alkalosis": {
      const base = coursePhrase(course, "alkalosis");
      if (metAcid) return `${base} com acidose metabólica associada`;
      if (metAlk) return `${base} com alcalose metabólica associada`;
      return base;
    }
    case "compensated_respiratory_acidosis":
      return "Acidose respiratória compensada (pH na faixa)";
    case "compensated_respiratory_alkalosis":
      return "Alcalose respiratória compensada (pH na faixa)";
    case "compensated_metabolic_acidosis":
      return "Acidose metabólica compensada (pH na faixa)";
    case "compensated_metabolic_alkalosis":
      return "Alcalose metabólica compensada (pH na faixa)";
    default:
      return "Distúrbio misto ou indeterminado";
  }
}

function lede(decision: Decision, agElevated: boolean): string {
  const { process, course, coexisting } = decision;
  switch (process) {
    case "mixed_acidosis":
      return "PaCO2 alta e bicarbonato baixo empurram o pH para o mesmo lado. Compensação levaria o outro parâmetro no sentido oposto, então a leitura é acidose mista.";
    case "mixed_alkalosis":
      return "PaCO2 baixa e bicarbonato alto empurram o pH para o mesmo lado. Compensação levaria o outro parâmetro no sentido oposto, então a leitura é alcalose mista.";
    case "metabolic_acidosis":
      if (coexisting.includes("respiratory_acidosis") && coexisting.includes("metabolic_alkalosis")) {
        return "O bicarbonato baixo é o eixo metabólico. A PaCO2 não acompanhou Winter e a razão delta sugere alcalose metabólica coexistindo com a acidose de ânion gap.";
      }
      if (coexisting.includes("respiratory_acidosis")) {
        return "O bicarbonato baixo explica a acidose, mas a PaCO2 está acima do que Winter prevê. Há acidose respiratória associada — ou a compensação ventilatória ainda não aconteceu.";
      }
      if (coexisting.includes("respiratory_alkalosis")) {
        return "O bicarbonato está baixo e a PaCO2 caiu além do que Winter prevê. Há alcalose respiratória associada.";
      }
      if (coexisting.includes("metabolic_alkalosis")) {
        return "Há acidose de ânion gap. A razão delta indica que uma alcalose metabólica segura o bicarbonato mais alto do que a acidose sozinha deixaria.";
      }
      return "O bicarbonato baixo explica o distúrbio, e a PaCO2 está na faixa que Winter prevê para essa queda.";
    case "metabolic_alkalosis":
      if (coexisting.includes("respiratory_acidosis")) {
        return "O bicarbonato alto explica a alcalose, mas a PaCO2 subiu além da faixa esperada. Há acidose respiratória associada.";
      }
      if (coexisting.includes("respiratory_alkalosis")) {
        return "O bicarbonato está alto e a PaCO2 não subiu o quanto se espera na alcalose metabólica. A resposta ventilatória ficou aquém, ou há alcalose respiratória associada.";
      }
      return "O bicarbonato alto explica o distúrbio, e a PaCO2 está na faixa esperada para alcalose metabólica.";
    case "respiratory_acidosis":
      if (course === "acute") return "A PaCO2 alta explica o pH, e o bicarbonato está na faixa da resposta aguda.";
      if (course === "chronic") return "A PaCO2 alta explica o pH, e o bicarbonato está na faixa da resposta renal crônica, que leva dias.";
      if (course === "intermediate") {
        return "A PaCO2 alta explica o pH. O bicarbonato está entre a resposta aguda e a crônica, compatível com quadro em evolução.";
      }
      if (course === "acute_or_chronic") {
        return "A PaCO2 alta explica o pH. O bicarbonato cabe tanto na resposta aguda quanto no início da crônica.";
      }
      if (coexisting.includes("metabolic_alkalosis")) {
        return "A PaCO2 alta é o componente acidótico. O bicarbonato passou do teto da resposta crônica, o que sugere alcalose metabólica associada.";
      }
      return "A PaCO2 alta é o componente que explica o distúrbio.";
    case "respiratory_alkalosis":
      if (course === "acute") return "A PaCO2 baixa explica o pH, e o bicarbonato está na faixa da resposta aguda.";
      if (course === "chronic") return "A PaCO2 baixa explica o pH, e o bicarbonato está na faixa da resposta crônica.";
      if (course === "intermediate") {
        return "A PaCO2 baixa explica o pH. O bicarbonato está entre a resposta aguda e a crônica.";
      }
      if (course === "acute_or_chronic") {
        return "A PaCO2 baixa explica o pH. O bicarbonato cabe na resposta aguda ou no início da crônica.";
      }
      if (coexisting.includes("metabolic_acidosis")) {
        return "A PaCO2 baixa explica a alcalose. O bicarbonato caiu além da resposta crônica, o que sugere acidose metabólica associada.";
      }
      if (coexisting.includes("metabolic_alkalosis")) {
        return "A PaCO2 baixa explica a alcalose. O bicarbonato caiu menos do que a resposta aguda já produziria, o que sugere alcalose metabólica associada ou coleta muito precoce.";
      }
      return "A PaCO2 baixa é o componente que explica o distúrbio.";
    case "compensated_respiratory_acidosis":
      return "O pH ficou na faixa com PaCO2 e bicarbonato altos, na proporção esperada da acidose respiratória prolongada. Compensação simples em geral não vira alcalemia.";
    case "compensated_respiratory_alkalosis":
      return "O pH ficou na faixa com PaCO2 e bicarbonato baixos, na proporção da alcalose respiratória prolongada.";
    case "compensated_metabolic_acidosis":
      return "O pH ficou na faixa com bicarbonato baixo e PaCO2 na faixa de Winter. A compensação chegou perto do normal — em distúrbio simples ela costuma parar por aqui.";
    case "compensated_metabolic_alkalosis":
      return "O pH ficou na faixa com bicarbonato alto e PaCO2 na faixa esperada da alcalose metabólica.";
    case "indeterminate":
      return "Estes números não fecham um distúrbio simples só. Mais de uma leitura é possível, ou nenhuma faixa de compensação aceita o par. Tempo de evolução e a causa clínica separam o que a conta não separa.";
    case "normal":
      return agElevated
        ? "pH, PaCO2 e bicarbonato estão nas faixas, mas o ânion gap está alto. Pode ser o intervalo do próprio laboratório, ou acidose de ânion gap equilibrada por alcalose metabólica."
        : "pH, PaCO2 e bicarbonato estão nas faixas habituais do adulto.";
    default:
      return "Não há pH, PaCO2 e HCO3 suficientes para classificar o distúrbio.";
  }
}

function bandText(band: Band): string {
  return `${formatPt(band.low)} a ${formatPt(band.high)}`;
}

function compensationCopy(
  decision: Decision,
  paco2: number,
  hco3: number,
  side: Side,
): { title: string; detail: string } {
  const winter = `Winter: PaCO2 esperada ${bandText(side.winter)} mmHg (1,5 × ${formatPt(hco3)} + 8 ± 2). Observada: ${formatPt(paco2)} mmHg.`;
  const met = `Alcalose metabólica: PaCO2 esperada ${bandText(side.metAlk)} mmHg. Berend (NEJM 2018) 40 + 0,7 × ΔHCO3 = ${formatPt(side.metAlk.berend)}; regra de 0,6 da ATS = ${formatPt(side.metAlk.ats)}. Cada uma com ±2; a faixa aceita a união. Observada: ${formatPt(paco2)} mmHg.`;
  const resp = side.resp
    ? `Resposta no HCO3: aguda cerca de ${formatPt(side.resp.acute.center)} (${bandText(side.resp.acute)}) mEq/L; crônica cerca de ${formatPt(side.resp.chronic.center)} (${bandText(side.resp.chronic)}) mEq/L. Observado: ${formatPt(hco3)} mEq/L.`
    : "";

  switch (decision.process) {
    case "mixed_acidosis":
      return {
        title: "Não é compensação",
        detail: `${winter} ${resp} Os dois valores observados estão do lado errado para serem só compensação um do outro.`,
      };
    case "mixed_alkalosis":
      return {
        title: "Não é compensação",
        detail: `${met} ${resp} Os dois valores observados estão do lado errado para serem só compensação um do outro.`,
      };
    case "metabolic_acidosis":
    case "compensated_metabolic_acidosis":
      return {
        title: decision.coexisting.includes("respiratory_acidosis")
          ? "Compensação respiratória aquém do esperado"
          : decision.coexisting.includes("respiratory_alkalosis")
            ? "PaCO2 abaixo do esperado"
            : "Compensação respiratória na faixa de Winter",
        detail: winter,
      };
    case "metabolic_alkalosis":
    case "compensated_metabolic_alkalosis":
      return {
        title: decision.coexisting.includes("respiratory_acidosis")
          ? "PaCO2 acima do esperado"
          : decision.coexisting.includes("respiratory_alkalosis")
            ? "Compensação respiratória aquém do esperado"
            : "Compensação respiratória na faixa esperada",
        detail: met,
      };
    case "respiratory_acidosis":
    case "compensated_respiratory_acidosis":
      return {
        title:
          decision.course === "acute"
            ? "Bicarbonato compatível com resposta aguda"
            : decision.course === "chronic"
              ? "Bicarbonato compatível com resposta crônica"
              : decision.course === "intermediate"
                ? "Bicarbonato entre a resposta aguda e a crônica"
                : decision.course === "acute_or_chronic"
                  ? "Bicarbonato compatível com resposta aguda ou início da crônica"
                  : "Bicarbonato fora da resposta esperada",
        detail: resp,
      };
    case "respiratory_alkalosis":
    case "compensated_respiratory_alkalosis":
      return {
        title:
          decision.course === "acute"
            ? "Bicarbonato compatível com resposta aguda"
            : decision.course === "chronic"
              ? "Bicarbonato compatível com resposta crônica"
              : decision.course === "intermediate"
                ? "Bicarbonato entre a resposta aguda e a crônica"
                : decision.course === "acute_or_chronic"
                  ? "Bicarbonato compatível com resposta aguda ou início da crônica"
                  : "Bicarbonato fora da resposta esperada",
        detail: resp,
      };
    default:
      return {
        title: "Faixas de compensação",
        detail: [winter, side.resp ? resp : met].filter(Boolean).join(" "),
      };
  }
}

function buildAnion(values: GasValues): AnionGapReport | null {
  if (values.na == null || values.cl == null || values.hco3 == null) return null;
  const raw = computeAnionGap(values.na, values.cl, values.hco3);
  const corrected = values.albumin == null ? null : albuminCorrectedAnionGap(raw, values.albumin);
  const used = corrected ?? raw;
  return {
    raw,
    corrected,
    used,
    elevated: used > REF.agHigh,
    albumin: values.albumin,
  };
}

function categorizeDelta(deltaAg: number, deltaHco3: number): { ratio: number | null; category: DeltaCategory } {
  if (deltaHco3 <= 0.5) return { ratio: null, category: "no_hco3_drop" };
  const ratio = roundTo(deltaAg / deltaHco3, 2);
  if (ratio < 0.4) return { ratio, category: "nagma" };
  if (ratio < 0.8) return { ratio, category: "mixed_nagma_hagma" };
  if (ratio <= 2) return { ratio, category: "hagma" };
  return { ratio, category: "hagma_plus_alkalosis" };
}

function buildDelta(agUsed: number, hco3: number): DeltaReport {
  const deltaAg = roundTo(agUsed - REF.agDeltaBaseline, 1);
  const deltaHco3 = roundTo(REF.hco3Center - hco3, 1);
  const { ratio, category } = categorizeDelta(deltaAg, deltaHco3);
  return { agUsed, deltaAg, deltaHco3, ratio, category };
}

function anionSentences(ag: AnionGapReport, delta: DeltaReport | null, values: GasValues, chronicResp: boolean): string[] {
  const lines: string[] = [];
  const albuminBit =
    ag.corrected == null
      ? ""
      : ` Corrigido pela albumina ${formatPt(ag.albumin ?? 0)} g/dL: ${formatPt(ag.corrected)} (soma 2,5 × (4 − albumina)).`;
  lines.push(
    `Ânion gap ${formatPt(ag.raw)} mEq/L = Na − (Cl + HCO3) = ${formatPt(values.na ?? 0)} − (${formatPt(values.cl ?? 0)} + ${formatPt(values.hco3 ?? 0)}), sem potássio. Referência habitual 8–12, e ela muda com o analisador.${albuminBit} ${ag.elevated ? "Está elevado pelo valor usado nesta conta." : "Está na faixa habitual pelo valor usado nesta conta."}`,
  );
  if (!ag.elevated && values.hco3 != null && values.hco3 < REF.hco3Low) {
    const clNote =
      values.cl != null && values.cl > REF.clHigh
        ? ` Cl ${formatPt(values.cl)} está alto: acidose hiperclorêmica.`
        : " Sem gap elevado, o padrão metabólico é o de acidose hiperclorêmica se o cloreto acompanhar a queda do bicarbonato.";
    lines.push(`Gap normal com HCO3 baixo.${clNote}`);
  }
  if (!delta) return lines;
  if (delta.category === "no_hco3_drop") {
    lines.push(
      `ΔAG ${formatPt(delta.deltaAg)} com HCO3 que não caiu (ΔHCO3 ${formatPt(delta.deltaHco3)}). Gap alto sem queda de bicarbonato sugere alcalose metabólica coexistindo com acidose de ânion gap, ou intervalo de referência diferente do laboratório.`,
    );
    return lines;
  }
  const ratio = delta.ratio == null ? "" : ` Razão delta ${formatRatio(delta.ratio)} = ΔAG / ΔHCO3 = ${formatPt(delta.deltaAg)} / ${formatPt(delta.deltaHco3)}.`;
  if (delta.category === "hagma") {
    lines.push(
      `${ratio} Entre 0,8 e 2: a queda do bicarbonato acompanha o aumento do gap. No componente metabólico, isso cabe em acidose de ânion gap sem alcalose metabólica oculta e sem acidose hiperclorêmica relevante.`,
    );
  } else if (delta.category === "nagma") {
    lines.push(`${ratio} Abaixo de 0,4: predomina acidose hiperclorêmica; o gap explica pouco da queda do bicarbonato.`);
  } else if (delta.category === "mixed_nagma_hagma") {
    lines.push(`${ratio} Entre 0,4 e 0,8: acidose de ânion gap e acidose hiperclorêmica juntas.`);
  } else if (chronicResp) {
    lines.push(
      `${ratio} Acima de 2. Na acidose respiratória crônica o bicarbonato sobe pela compensação, e a razão fica alta mesmo sem alcalose metabólica. Não use este número sozinho para cravar alcalose metabólica oculta.`,
    );
  } else {
    lines.push(
      `${ratio} Acima de 2: o gap subiu mais do que o bicarbonato caiu. Padrão de acidose de ânion gap com alcalose metabólica associada (o bicarbonato “sumido” foi em parte reposto).`,
    );
  }
  return lines;
}

function buildOxygen(values: GasValues): OxygenReport | null {
  if (values.pao2 == null && values.sao2 == null && values.fio2 == null) return null;
  const fraction = values.fio2;
  const pf = values.pao2 != null && fraction != null && fraction > 0 ? pfRatio(values.pao2, fraction) : null;
  let hypoxemia: OxygenReport["hypoxemia"] = null;
  if (values.pao2 != null && (fraction == null || fraction <= 0.3)) {
    if (values.pao2 < REF.pao2Severe) hypoxemia = "severe";
    else if (values.pao2 < REF.pao2Low) hypoxemia = "mild";
    else hypoxemia = "none";
  }
  return {
    pao2: values.pao2,
    sao2: values.sao2,
    fio2: fraction,
    pfRatio: pf,
    pfBand: pf == null ? null : pfBand(pf),
    hypoxemia,
  };
}

function pfLabel(band: PfBand): string {
  switch (band) {
    case "normal":
      return "400 ou mais, faixa habitual";
    case "reduced":
      return "301 a 399, reduzida e ainda acima da faixa leve de Berlin";
    case "mild":
      return "201 a 300, faixa leve da definição de Berlin";
    case "moderate":
      return "101 a 200, faixa moderada da definição de Berlin";
    case "severe":
      return "100 ou menos, faixa grave da definição de Berlin";
  }
}

function oxygenSentence(oxygen: OxygenReport): string {
  const parts: string[] = [];
  if (oxygen.hypoxemia === "severe") parts.push(`PaO2 ${formatPt(oxygen.pao2 ?? 0)} mmHg: hipoxemia importante (abaixo de 60).`);
  else if (oxygen.hypoxemia === "mild") parts.push(`PaO2 ${formatPt(oxygen.pao2 ?? 0)} mmHg: hipoxemia (abaixo de 80).`);
  else if (oxygen.hypoxemia === "none") {
    const borderline = (oxygen.pao2 ?? 100) < 90 ? " Está no limite inferior do habitual em adulto jovem — a PaO2 cai com a idade." : "";
    parts.push(`PaO2 ${formatPt(oxygen.pao2 ?? 0)} mmHg: sem hipoxemia pelo corte de 80 mmHg.${borderline}`);
  } else if (oxygen.pao2 != null) {
    parts.push(`PaO2 ${formatPt(oxygen.pao2)} mmHg com FiO2 acima de 30%: leia a oxigenação pela relação P/F, não pelo valor cru.`);
  }
  if (oxygen.sao2 != null) {
    if (oxygen.sao2 < 90) parts.push(`SaO2 ${formatPt(oxygen.sao2)}%: dessaturação importante.`);
    else if (oxygen.sao2 < REF.sao2Low) parts.push(`SaO2 ${formatPt(oxygen.sao2)}%: abaixo de 95%.`);
    else parts.push(`SaO2 ${formatPt(oxygen.sao2)}%: no limite ou dentro de 95–100%.`);
  }
  if (oxygen.pfRatio != null && oxygen.pfBand) {
    const fio2Pct = Math.round((oxygen.fio2 ?? 0) * 100);
    parts.push(
      `PaO2/FiO2 = ${formatPt(oxygen.pfRatio, 0)} (PaO2 ${formatPt(oxygen.pao2 ?? 0)} ÷ FiO2 ${fio2Pct}%). ${pfLabel(oxygen.pfBand)}. A definição de Berlin também exige suporte ventilatório e quadro clínico — a relação sozinha não fecha SDRA.`,
    );
  } else if (oxygen.pao2 != null) {
    parts.push("Sem FiO2 não calculo PaO2/FiO2. 21% é ar ambiente.");
  }
  return parts.join(" ");
}

function buildLactate(value: number): LactateReport {
  const level = value >= REF.lactateHigh ? "high" : value >= REF.lactateElevated ? "elevated" : "normal";
  return { value, level, excessOver1: roundTo(Math.max(0, value - 1), 1) };
}

function lactateSentence(lactate: LactateReport, delta: DeltaReport | null): string {
  if (lactate.level === "normal") {
    return `Lactato ${formatPt(lactate.value)} mmol/L, abaixo de 2.`;
  }
  const severity =
    lactate.level === "high"
      ? "elevado de forma importante (corte clássico de gravidade: 4 mmol/L ou mais)"
      : "elevado (limiar usual 2 mmol/L; 4 ou mais é o corte clássico de maior gravidade)";
  const gap =
    delta && delta.deltaAg > 0
      ? ` O excesso sobre cerca de 1 mmol/L é ${formatPt(lactate.excessOver1)}, frente a um ΔAG de ${formatPt(delta.deltaAg)}. Se o gap for bem maior, outros ânions não medidos podem coexistir. Isso não fecha a causa.`
      : " Correlacione com perfusão, drogas e a clínica. O número não fecha a causa.";
  return `Lactato ${formatPt(lactate.value)} mmol/L: ${severity}.${gap}`;
}

function electrolyteFlags(values: GasValues): ElectrolyteFlag[] {
  const flags: ElectrolyteFlag[] = [];
  if (values.na != null && values.na < REF.naLow) flags.push({ key: "na", value: values.na, kind: "low" });
  if (values.na != null && values.na > REF.naHigh) flags.push({ key: "na", value: values.na, kind: "high" });
  if (values.k != null && values.k < REF.kLow) flags.push({ key: "k", value: values.k, kind: "low" });
  if (values.k != null && values.k > REF.kHigh) flags.push({ key: "k", value: values.k, kind: "high" });
  if (values.cl != null && values.cl < REF.clLow) flags.push({ key: "cl", value: values.cl, kind: "low" });
  if (values.cl != null && values.cl > REF.clHigh) flags.push({ key: "cl", value: values.cl, kind: "high" });
  return flags;
}

export function electrolyteSentence(flag: ElectrolyteFlag): string {
  const name = flag.key === "na" ? "Na" : flag.key === "k" ? "K" : "Cl";
  const label = {
    na: { low: "hiponatremia", high: "hipernatremia" },
    k: { low: "hipocalemia", high: "hipercalemia" },
    cl: { low: "hipocloremia", high: "hipercloremia" },
  }[flag.key][flag.kind];
  return `${name} ${formatPt(flag.value)} mEq/L: ${label}.`;
}

function electrolytesNote(values: GasValues, flags: ElectrolyteFlag[]): string | null {
  if (values.na == null && values.k == null && values.cl == null) return null;
  if (flags.length === 0 && values.na != null && values.k != null && values.cl != null) {
    return `Na ${formatPt(values.na)}, K ${formatPt(values.k)} e Cl ${formatPt(values.cl)} mEq/L, dentro das faixas habituais de adulto.`;
  }
  return null;
}

function glucoseNote(glucose: number | null): string | null {
  if (glucose == null) return null;
  const shown = formatPt(glucose, 0);
  if (glucose < REF.glucoseLow) return `Glicose ${shown} mg/dL: hipoglicemia.`;
  if (glucose >= REF.glucoseHigh) return `Glicose ${shown} mg/dL: hiperglicemia.`;
  if (glucose >= 100) {
    return `Glicose ${shown} mg/dL, acima de 99. Sem saber se é jejum ou medida casual, isso não classifica diabetes.`;
  }
  return `Glicose ${shown} mg/dL.`;
}

function beAssessment(be: number | null, hco3: number | null): { note: string | null; discordant: boolean } {
  if (be == null) return { note: null, discordant: false };
  const beAcid = be <= REF.beLow;
  const beAlk = be >= REF.beHigh;
  const hcoAcid = hco3 != null && hco3 < REF.hco3Low;
  const hcoAlk = hco3 != null && hco3 > REF.hco3High;
  const discordant = (beAcid && hcoAlk) || (beAlk && hcoAcid);
  if (discordant) {
    return {
      discordant: true,
      note: `BE ${formatPt(be)} mEq/L discorda da direção do HCO3. Conferir se os dois são da mesma amostra.`,
    };
  }
  if (beAcid) {
    return {
      discordant: false,
      note: `BE ${formatPt(be)} mEq/L concorda com componente metabólico de acidose (déficit de base).`,
    };
  }
  if (beAlk) {
    return {
      discordant: false,
      note: `BE ${formatPt(be)} mEq/L concorda com componente metabólico de alcalose (excesso de base).`,
    };
  }
  return { discordant: false, note: `BE ${formatPt(be)} mEq/L, dentro de ±2.` };
}

function buildConsistency(values: GasValues): ConsistencyReport | null {
  if (values.ph == null || values.paco2 == null || values.hco3 == null) return null;
  if (values.paco2 <= 0 || values.hco3 <= 0) return null;
  const calculatedPh = roundTo(hendersonHasselbalch(values.hco3, values.paco2), 2);
  const difference = roundTo(Math.abs(values.ph - calculatedPh), 2);
  return {
    calculatedPh,
    difference,
    consistent: difference <= REF.phConsistencyTolerance,
  };
}

function consistencySentence(report: ConsistencyReport, informed: number): string {
  const base = `Equação de Henderson-Hasselbalch: pH calculado ${formatPt(report.calculatedPh, 2)} a partir deste HCO3 e desta PaCO2 (pK 6,1 e α 0,0301). Informado: ${formatPt(informed, 2)}. Diferença ${formatPt(report.difference, 2)}.`;
  if (report.consistent) return `${base} Os três números fecham entre si.`;
  return `${base} Não fecham. Pode ser erro de leitura, amostras diferentes ou laudo transcrito errado. A leitura abaixo usa o que está no formulário.`;
}

function pushFormula(formulas: FormulaLine[], line: FormulaLine) {
  formulas.push(line);
}

function metabolicFormulas(formulas: FormulaLine[], hco3: number, paco2: number, side: Side, kind: "acid" | "alk" | "both") {
  if (kind === "acid" || kind === "both") {
    pushFormula(formulas, {
      name: "Fórmula de Winter",
      expression: "PaCO2 esperada = 1,5 × HCO3 + 8 ± 2",
      application: `1,5 × ${formatPt(hco3)} + 8 = ${formatPt(side.winter.center)} → ${bandText(side.winter)} mmHg. Observada: ${formatPt(paco2)}.`,
    });
  }
  if (kind === "alk" || kind === "both") {
    pushFormula(formulas, {
      name: "Compensação da alcalose metabólica",
      expression: "PaCO2 ≈ 40 + 0,7 × (HCO3 − 24) ± 2, conferida também com 0,6 × ΔHCO3",
      application: `Berend ${formatPt(side.metAlk.berend)} mmHg; ATS ${formatPt(side.metAlk.ats)} mmHg. Faixa aceita: ${bandText(side.metAlk)}. Observada: ${formatPt(paco2)}.`,
    });
  }
}

function respiratoryFormulas(formulas: FormulaLine[], paco2: number, hco3: number, resp: RespClass, direction: "acidosis" | "alkalosis") {
  const acuteRule =
    direction === "acidosis"
      ? "HCO3 esperado ≈ 24 + 1 × (PaCO2 − 40) / 10 ± 2"
      : "HCO3 esperado ≈ 24 − 2 × (40 − PaCO2) / 10 ± 2";
  const chronicRule =
    direction === "acidosis"
      ? "HCO3 esperado ≈ 24 + 4 × (PaCO2 − 40) / 10 ± 3"
      : "HCO3 esperado ≈ 24 − 5 × (40 − PaCO2) / 10 ± 2";
  pushFormula(formulas, {
    name: "Resposta metabólica aguda",
    expression: acuteRule,
    application: `Faixa ${bandText(resp.acute)} mEq/L. pH pela regra prática (0,008 × ΔPaCO2): ${formatPt(expectedPhRespiratory(paco2, "acute", direction), 2)}. HCO3 observado: ${formatPt(hco3)}.`,
  });
  pushFormula(formulas, {
    name: "Resposta metabólica crônica",
    expression: chronicRule,
    application: `Faixa ${bandText(resp.chronic)} mEq/L. pH pela regra prática (0,003 × ΔPaCO2): ${formatPt(expectedPhRespiratory(paco2, "chronic", direction), 2)}. A regra do pH é didática e pode divergir um pouco da Henderson-Hasselbalch.`,
  });
}

function emptyInterpretation(partial: Partial<Interpretation> & Pick<Interpretation, "headline" | "lede" | "alerts">): Interpretation {
  return {
    process: "insufficient",
    course: null,
    coexisting: [],
    phStatus: "unknown",
    bullets: [],
    compensationTitle: null,
    compensationDetail: null,
    anionGap: null,
    delta: null,
    oxygen: null,
    lactate: null,
    electrolyteFlags: [],
    electrolytesNote: null,
    glucoseNote: null,
    beNote: null,
    consistency: null,
    formulas: [],
    partial: true,
    disclaimer: DISCLAIMER,
    ...partial,
  };
}

function sharedPanels(values: GasValues) {
  const anion = buildAnion(values);
  const delta = anion && values.hco3 != null && anion.elevated ? buildDelta(anion.used, values.hco3) : null;
  const oxygen = buildOxygen(values);
  const lactate = values.lactate == null ? null : buildLactate(values.lactate);
  const flags = electrolyteFlags(values);
  const be = beAssessment(values.be, values.hco3);
  const consistency = buildConsistency(values);
  const glucose = glucoseNote(values.glucose);
  const electrolytes = electrolytesNote(values, flags);
  return { anion, delta, oxygen, lactate, flags, be, consistency, glucose, electrolytes };
}

function panelBullets(
  values: GasValues,
  panels: ReturnType<typeof sharedPanels>,
  chronicResp: boolean,
): string[] {
  const bullets: string[] = [];
  if (panels.be.note) bullets.push(panels.be.note);
  if (panels.anion) bullets.push(...anionSentences(panels.anion, panels.delta, values, chronicResp));
  else if (values.hco3 != null) bullets.push("Sem Na e Cl não calculo o ânion gap.");
  if (panels.lactate) bullets.push(lactateSentence(panels.lactate, panels.delta));
  if (panels.electrolytes) bullets.push(panels.electrolytes);
  else panels.flags.forEach((flag) => bullets.push(electrolyteSentence(flag)));
  if (panels.glucose) bullets.push(panels.glucose);
  if (panels.oxygen) bullets.push(oxygenSentence(panels.oxygen));
  if (panels.consistency && values.ph != null) bullets.push(consistencySentence(panels.consistency, values.ph));
  return bullets;
}

function panelFormulas(values: GasValues, panels: ReturnType<typeof sharedPanels>): FormulaLine[] {
  const formulas: FormulaLine[] = [];
  if (panels.consistency && values.hco3 != null && values.paco2 != null && values.ph != null) {
    formulas.push({
      name: "Henderson-Hasselbalch",
      expression: "pH = 6,1 + log10( HCO3 / (0,0301 × PaCO2) )",
      application: consistencySentence(panels.consistency, values.ph),
    });
  }
  if (panels.anion && values.na != null && values.cl != null && values.hco3 != null) {
    formulas.push({
      name: "Ânion gap",
      expression: "AG = Na − (Cl + HCO3)",
      application: `${formatPt(values.na)} − (${formatPt(values.cl)} + ${formatPt(values.hco3)}) = ${formatPt(panels.anion.raw)}.${panels.anion.corrected == null ? "" : ` Corrigido: ${formatPt(panels.anion.corrected)}.`} Sem potássio. Gap usado na decisão: ${formatPt(panels.anion.used)}.`,
    });
  }
  if (panels.delta && panels.delta.ratio != null) {
    formulas.push({
      name: "Razão delta",
      expression: "ΔAG / ΔHCO3 = (AG − 12) / (24 − HCO3)",
      application: `(${formatPt(panels.delta.agUsed)} − 12) / (24 − ${formatPt(values.hco3 ?? 0)}) = ${formatRatio(panels.delta.ratio)}.`,
    });
  }
  if (panels.oxygen?.pfRatio != null && values.pao2 != null && values.fio2 != null) {
    formulas.push({
      name: "Relação PaO2/FiO2",
      expression: "P/F = PaO2 / FiO2 (FiO2 em fração)",
      application: `${formatPt(values.pao2)} / ${formatPt(values.fio2, 2)} = ${formatPt(panels.oxygen.pfRatio, 0)}.`,
    });
  }
  if (values.be != null && values.hco3 != null && values.ph != null) {
    const sbe = approximateStandardBaseExcess(values.hco3, values.ph);
    formulas.push({
      name: "Excesso de base padrão, estimativa",
      expression: "SBE ≈ 0,93 × [(HCO3 − 24,4) + 14,8 × (pH − 7,40)]",
      application: `Estimativa ${formatPt(sbe)} mEq/L com hemoglobina padrão. BE informado: ${formatPt(values.be)}. O gasômetro usa a equação completa e pode diferir.`,
    });
  }
  return formulas;
}

function panelAlerts(values: GasValues, panels: ReturnType<typeof sharedPanels>, missing: string[]): string[] {
  const alerts: string[] = [];
  if (missing.length) alerts.push(`Faltam ${missing.join(", ")} para classificar o distúrbio ácido-básico.`);
  if (panels.consistency && !panels.consistency.consistent && values.ph != null) {
    alerts.push(consistencySentence(panels.consistency, values.ph));
  }
  if (panels.be.discordant && panels.be.note) alerts.push(panels.be.note);
  if (values.be != null && values.hco3 != null && values.ph != null) {
    const sbe = approximateStandardBaseExcess(values.hco3, values.ph);
    if (Math.abs(sbe - values.be) > 6) {
      alerts.push(
        `BE informado ${formatPt(values.be)} e a estimativa de SBE ${formatPt(sbe)} divergem bastante. Conferir se o BE é desta amostra.`,
      );
    }
  }
  if (panels.lactate?.level === "high") alerts.push(lactateSentence(panels.lactate, panels.delta));
  if (values.glucose != null && (values.glucose < REF.glucoseLow || values.glucose >= REF.glucoseHigh)) {
    const note = glucoseNote(values.glucose);
    if (note) alerts.push(note);
  }
  if (panels.oxygen?.hypoxemia === "severe") alerts.push(oxygenSentence(panels.oxygen));
  if (values.ph != null && (values.ph < 6.9 || values.ph > 7.7) && values.ph >= 6.5 && values.ph <= 8) {
    alerts.push("pH extremo. Confira o laudo antes de usar esta leitura.");
  }
  return alerts;
}

/**
 * Interpret an arterial blood gas.
 * Compensation rules: Winter (metabolic acidosis); Berend NEJM 2018 and the ATS 0.6 rule
 * (metabolic alkalosis); acute/chronic bicarbonate responses as used by Berend and the ATS table.
 * Anion gap omits potassium. Albumin correction is Figge 1998. Delta-ratio bands are the
 * teaching cutoffs (<0.4, 0.4–0.8, 0.8–2, >2).
 */
export function interpret(values: GasValues): Interpretation {
  const missing: string[] = [];
  if (values.ph == null) missing.push("pH");
  if (values.paco2 == null) missing.push("PaCO2");
  if (values.hco3 == null) missing.push("HCO3");
  const panels = sharedPanels(values);
  const formulas = panelFormulas(values, panels);
  const nonsense =
    (values.ph != null && (values.ph < 6.5 || values.ph > 8)) ||
    (values.paco2 != null && values.paco2 <= 0) ||
    (values.hco3 != null && values.hco3 <= 0);

  if (missing.length || nonsense || values.ph == null || values.paco2 == null || values.hco3 == null) {
    const alerts = panelAlerts(values, panels, missing);
    if (nonsense) alerts.unshift("Há um valor incompatível com uma gasometria (pH, PaCO2 ou HCO3). Corrija antes de interpretar.");
    return emptyInterpretation({
      headline: "Dados insuficientes para o distúrbio ácido-básico",
      lede: nonsense
        ? "Um dos três valores centrais está fora do que uma gasometria arterial mostra. Nada de classificar em cima disso."
        : `Informe ${missing.join(", ")}. Sem os três juntos eu não chuto o distúrbio. O que deu para calcular com o resto está abaixo.`,
      alerts,
      phStatus: values.ph == null || values.ph < 6.5 || values.ph > 8 ? "unknown" : statusOf(values.ph),
      bullets: panelBullets(values, panels, false),
      anionGap: panels.anion,
      delta: panels.delta,
      oxygen: panels.oxygen,
      lactate: panels.lactate,
      electrolyteFlags: panels.flags,
      electrolytesNote: panels.electrolytes,
      glucoseNote: panels.glucose,
      beNote: panels.be.note,
      consistency: panels.consistency,
      formulas,
    });
  }

  const side: Side = {
    winter: winterBand(values.hco3),
    metAlk: metabolicAlkalosisCo2Band(values.hco3),
    resp:
      values.paco2 > REF.co2High
        ? classifyRespiratory("acidosis", values.hco3, values.paco2)
        : values.paco2 < REF.co2Low
          ? classifyRespiratory("alkalosis", values.hco3, values.paco2)
          : null,
  };
  const decision = decide(values.ph, values.paco2, values.hco3, side);
  maybeAddHiddenAlkalosis(decision, panels.delta);

  const chronicResp =
    decision.course === "chronic" || decision.process === "compensated_respiratory_acidosis";
  const copy = compensationCopy(decision, values.paco2, values.hco3, side);
  const direction = values.paco2 > REF.co2High ? "acidosis" : values.paco2 < REF.co2Low ? "alkalosis" : null;
  const showMetabolicAcid =
    decision.process === "mixed_acidosis" ||
    decision.process === "metabolic_acidosis" ||
    decision.process === "compensated_metabolic_acidosis";
  const showMetabolicAlk =
    decision.process === "mixed_alkalosis" ||
    decision.process === "metabolic_alkalosis" ||
    decision.process === "compensated_metabolic_alkalosis";
  if (decision.process === "indeterminate") metabolicFormulas(formulas, values.hco3, values.paco2, side, "both");
  else if (showMetabolicAcid) metabolicFormulas(formulas, values.hco3, values.paco2, side, "acid");
  else if (showMetabolicAlk) metabolicFormulas(formulas, values.hco3, values.paco2, side, "alk");

  const showRespiratory =
    decision.process === "respiratory_acidosis" ||
    decision.process === "respiratory_alkalosis" ||
    decision.process === "compensated_respiratory_acidosis" ||
    decision.process === "compensated_respiratory_alkalosis" ||
    decision.process === "mixed_acidosis" ||
    decision.process === "mixed_alkalosis" ||
    decision.process === "indeterminate";
  if (showRespiratory && side.resp && direction) {
    respiratoryFormulas(formulas, values.paco2, values.hco3, side.resp, direction);
  }

  if (side.winter.center < 12 && (decision.process === "metabolic_acidosis" || decision.process === "mixed_acidosis")) {
    copy.detail += " A compensação respiratória raramente leva a PaCO2 abaixo de 10–12 mmHg.";
  }

  return {
    process: decision.process,
    course: decision.course,
    coexisting: decision.coexisting,
    phStatus: statusOf(values.ph),
    headline: headline(decision, panels.anion?.elevated ?? false),
    lede: lede(decision, panels.anion?.elevated ?? false),
    bullets: panelBullets(values, panels, chronicResp),
    compensationTitle: copy.title,
    compensationDetail: copy.detail,
    anionGap: panels.anion,
    delta: panels.delta,
    oxygen: panels.oxygen,
    lactate: panels.lactate,
    electrolyteFlags: panels.flags,
    electrolytesNote: panels.electrolytes,
    glucoseNote: panels.glucose,
    beNote: panels.be.note,
    consistency: panels.consistency,
    formulas,
    alerts: panelAlerts(values, panels, []),
    partial: false,
    disclaimer: DISCLAIMER,
  };
}
