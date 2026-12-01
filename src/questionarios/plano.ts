import type { Questionario } from '../dominio/tipos';
import type { TextoOficial } from '../dados/local';

/**
 * Itens (1-based, inclusive) que usam as mesmas respostas, conferidos nas fontes (2026-11-28):
 * o texto das respostas entra uma vez só e vale para todos os itens do grupo.
 */
export const GRUPOS: Record<string, [number, number][]> = {
  EPC: [[1, 9]],
  PSEQ: [[1, 10]],
  SBST: [[1, 8]],
  SPADI: [[1, 5], [6, 13]],
  RAND36: [[3, 12], [13, 16], [17, 19], [23, 31], [33, 36]],
  // KOOS: S1–S3 frequência, S4–S5 frequência invertida, S6–S7 e P2–P9, AVD, Esporte: intensidade. P1, Q1–Q4 têm escalas próprias.
  KOOS: [[1, 3], [4, 5], [6, 7], [9, 16], [17, 33], [34, 38]],
  // HOOS: S1–S3 frequência, S4–S5 intensidade, P2–P10, AVD, Esporte: intensidade. P1, Q1–Q4 têm escalas próprias.
  HOOS: [[1, 3], [4, 5], [7, 15], [16, 32], [33, 36]],
};

/** Cabeçalhos que o formulário tem no meio de uma seção (além do início de cada seção). */
export const CABECALHOS_EXTRAS: Record<string, number[]> = { KOOS: [9], HOOS: [7] };

/** Um campo de texto a preencher, na ordem em que costuma aparecer no formulário. */
export type Campo =
  | { tipo: 'cabecalho'; item: string; rotulo: string }
  | { tipo: 'escala'; itens: string[]; j: number; regua: boolean; rotulo: string }
  | { tipo: 'enunciado'; item: string; grupo?: string[]; rotulo: string }
  | { tipo: 'rotulo'; item: string; j: number; rotulo: string };

export function montarPlano(q: Questionario): Campo[] {
  const itens = q.versoes[0].itens;
  const grupos = GRUPOS[q.codigo] ?? [];
  const campos: Campo[] = [];
  itens.forEach((i, k) => {
    const n = k + 1;
    const g = grupos.find(([a, b]) => n >= a && n <= b);
    const doGrupo = g ? itens.slice(g[0] - 1, g[1]).map((x) => x.id) : undefined;
    if ((i.secao && i.secao !== itens[k - 1]?.secao) || CABECALHOS_EXTRAS[q.codigo]?.includes(n))
      campos.push({ tipo: 'cabecalho', item: i.id, rotulo: `Cabeçalho antes do item ${n}${i.secao ? ` (${i.secao})` : ''}` });
    const regua = i.tipo === 'escala';
    const nRot = i.opcoes?.length ?? (regua ? 2 : 0);
    if (g && n === g[0] && nRot) {
      for (let j = 0; j < nRot; j++) {
        campos.push({
          tipo: 'escala', itens: doGrupo!, j, regua,
          rotulo: regua
            ? `Itens ${g[0]}–${g[1]} · ponta ${j ? `${i.max} (máximo)` : `${i.min} (mínimo)`} da régua`
            : `Itens ${g[0]}–${g[1]} · resposta comum ${j + 1}${i.opcoes ? ` (vale ${i.opcoes[j].valor})` : ''}`,
        });
      }
    }
    campos.push({ tipo: 'enunciado', item: i.id, ...(doGrupo ? { grupo: doGrupo } : {}), rotulo: `Item ${n} · pergunta` });
    if (!g) {
      for (let j = 0; j < nRot; j++) {
        campos.push({
          tipo: 'rotulo', item: i.id, j,
          rotulo: regua ? `Item ${n} · ponta ${j ? 'máxima' : 'mínima'} da régua` : `Item ${n} · resposta ${j + 1} (vale ${i.opcoes![j].valor})`,
        });
      }
    }
  });
  return campos;
}

/** Monta o texto oficial a partir dos valores de cada campo. Campo vazio mantém o que já havia em `base`. */
export function paraTexto(q: Questionario, campos: Campo[], valores: string[], base: TextoOficial): TextoOficial {
  const itens = { ...base.itens };
  const n = (id: string) => {
    const i = q.versoes[0].itens.find((x) => x.id === id)!;
    return i.opcoes?.length ?? (i.tipo === 'escala' ? 2 : 0);
  };
  const doItem = (id: string) => {
    const atual = itens[id] ?? { enunciado: '' };
    const k = n(id);
    itens[id] = { ...atual, ...(k ? { opcoes: atual.opcoes ? [...atual.opcoes] : Array(k).fill('') } : {}) };
    return itens[id];
  };
  campos.forEach((c, k) => {
    const v = valores[k]?.trim();
    if (!v) return;
    if (c.tipo === 'cabecalho') doItem(c.item).cabecalho = v;
    else if (c.tipo === 'enunciado') doItem(c.item).enunciado = v;
    else if (c.tipo === 'rotulo') doItem(c.item).opcoes![c.j] = v;
    else c.itens.forEach((id) => { doItem(id).opcoes![c.j] = v; });
  });
  // Itens tocados sem nenhuma opção preenchida não ganham uma lista vazia.
  for (const [id, t] of Object.entries(itens)) {
    if (t.opcoes && t.opcoes.every((o) => !o) && !base.itens[id]?.opcoes) delete t.opcoes;
  }
  return { ...base, itens };
}
