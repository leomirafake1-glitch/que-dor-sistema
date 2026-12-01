import type { Item, PontuacaoConfiguravel, Respostas, Resultado } from '../dominio/tipos';
import { arred, calcularConfiguravel, valorDoItem } from '../dominio/pontuacao';
import { faixaNum, serie, validado } from './base';
import { REGIOES_FM } from './regioes';

// ---------------- Fibromialgia (ACR 2010) ----------------
export const FIBROMIALGIA = validado({
  codigo: 'FIBROMIALGIA',
  nome: 'Critérios de Fibromialgia (ACR 2010): IDG e Escala de Gravidade dos Sintomas',
  descricao: 'Índice de Dor Generalizada (19 regiões no mapa corporal) + Escala de Gravidade dos Sintomas (0–12) + duração de 3 meses.',
  referencia: 'Wolfe F, Clauw DJ, Fitzcharles MA, et al. The American College of Rheumatology preliminary diagnostic criteria for fibromyalgia and measurement of symptom severity. Arthritis Care Res (Hoboken). 2010;62(6):600-610.',
  classificacoesPossiveis: ['Positivo', 'Negativo'],
  itens: [
    { id: 'fm_mapa', tipo: 'mapa_corporal', regioes: REGIOES_FM, obrigatorio: false, secao: 'Dor generalizada' },
    { id: 'fm_fadiga', valores: faixaNum(0, 3), secao: 'Gravidade dos sintomas' },
    { id: 'fm_sono', valores: faixaNum(0, 3), secao: 'Gravidade dos sintomas' },
    { id: 'fm_cognitivo', valores: faixaNum(0, 3), secao: 'Gravidade dos sintomas' },
    { id: 'fm_somaticos', valores: faixaNum(0, 3), secao: 'Gravidade dos sintomas' },
    { id: 'fm_3meses', tipo: 'sim_nao', secao: 'Duração' },
  ],
  pontuacao: { tipo: 'personalizada', funcao: 'fibromialgia' },
});

export function pontuarFibromialgia(itens: Item[], r: Respostas): Resultado {
  const v = (id: string) => {
    const i = itens.find((x) => x.id === id)!;
    return valorDoItem(i, r[id]) ?? 0;
  };
  const idg = v('fm_mapa');
  const egs = v('fm_fadiga') + v('fm_sono') + v('fm_cognitivo') + v('fm_somaticos');
  const criterio = (idg >= 7 && egs >= 5) || (idg >= 3 && idg <= 6 && egs >= 9);
  const positivo = criterio && v('fm_3meses') === 1;
  return {
    subescalas: { IDG: idg, EGS: egs },
    classificacao: positivo ? 'Positivo' : 'Negativo',
    detalhes: `IDG ${idg}/19 · EGS ${egs}/12 · sintomas há 3 meses ou mais: ${v('fm_3meses') === 1 ? 'sim' : 'não'}.`,
  };
}

// ---------------- AOFAS tornozelo e retropé ----------------
export const AOFAS = validado({
  codigo: 'AOFAS',
  nome: 'Escala AOFAS para Tornozelo e Retropé',
  descricao: 'Dor (40), função (50) e alinhamento (10); total 0–100.',
  referencia: 'Rodrigues RC, Masiero D, Mizusaki JM, et al. Tradução, adaptação cultural e validação do "American Orthopaedic Foot and Ankle Society (AOFAS) Ankle-Hindfoot Scale". Acta Ortop Bras. 2008;16(2):107-111.',
  classificacoesPossiveis: [],
  itens: [
    { id: 'aofas_dor', valores: [40, 30, 20, 0], subescala: 'Dor', secao: 'Dor' },
    { id: 'aofas_f1', valores: [10, 7, 4, 0], subescala: 'Funcao', secao: 'Função' },
    { id: 'aofas_f2', valores: [5, 4, 2, 0], subescala: 'Funcao', secao: 'Função' },
    { id: 'aofas_f3', valores: [5, 3, 0], subescala: 'Funcao', secao: 'Função' },
    { id: 'aofas_f4', valores: [8, 4, 0], subescala: 'Funcao', secao: 'Função' },
    { id: 'aofas_f5', valores: [8, 4, 0], subescala: 'Funcao', secao: 'Função' },
    { id: 'aofas_f6', valores: [6, 3, 0], subescala: 'Funcao', secao: 'Função' },
    { id: 'aofas_f7', valores: [8, 0], subescala: 'Funcao', secao: 'Função' },
    { id: 'aofas_alinhamento', valores: [10, 5, 0], subescala: 'Alinhamento', secao: 'Alinhamento' },
  ],
  pontuacao: { tipo: 'personalizada', funcao: 'aofas' },
});

const AOFAS_REGRA: PontuacaoConfiguravel = {
  tipo: 'configuravel',
  subescalas: [{ nome: 'Dor', regra: 'soma' }, { nome: 'Funcao', regra: 'soma' }, { nome: 'Alinhamento', regra: 'soma' }],
  total: { regra: 'soma' },
};

export function pontuarAofas(itens: Item[], r: Respostas): Resultado {
  const { classificacoes: _, ...res } = calcularConfiguravel(itens, AOFAS_REGRA, r);
  return { ...res, detalhes: 'Itens de mobilidade, estabilidade e alinhamento costumam ser avaliados pelo profissional no exame.' };
}

// ---------------- RAND-36 ----------------
const DEC5 = [100, 75, 50, 25, 0];
const CRE5 = [0, 25, 50, 75, 100];
const DEC6 = [100, 80, 60, 40, 20, 0];
const CRE6 = [0, 20, 40, 60, 80, 100];
const CF = 'Capacidade funcional', LF = 'Limitação física', LE = 'Limitação emocional', VT = 'Vitalidade',
  SM = 'Saúde mental', AS = 'Aspectos sociais', DR = 'Dor', SG = 'Saúde geral';

/** Valores das opções já recodificados (0–100) conforme o manual de pontuação do RAND-36. */
const RAND: [number, number[], string?][] = [
  [1, DEC5, SG], [2, DEC5],
  ...faixaNum(3, 12).map((n) => [n, [0, 50, 100], CF] as [number, number[], string]),
  ...faixaNum(13, 16).map((n) => [n, [0, 100], LF] as [number, number[], string]),
  ...faixaNum(17, 19).map((n) => [n, [0, 100], LE] as [number, number[], string]),
  [20, DEC5, AS], [21, DEC6, DR], [22, DEC5, DR], [23, DEC6, VT], [24, CRE6, SM], [25, CRE6, SM],
  [26, DEC6, SM], [27, DEC6, VT], [28, CRE6, SM], [29, CRE6, VT], [30, DEC6, SM], [31, CRE6, VT],
  [32, CRE5, AS], [33, CRE5, SG], [34, DEC5, SG], [35, CRE5, SG], [36, DEC5, SG],
];

export const RAND36 = validado({
  codigo: 'RAND36',
  nome: 'RAND-36 (Qualidade de Vida)',
  descricao: '36 itens, 8 domínios de 0 a 100 (maior = melhor). As mesmas perguntas do SF-36 v1, de uso livre.',
  referencia: 'Hays RD, Sherbourne CD, Mazel RM. The RAND 36-Item Health Survey 1.0. Health Econ. 1993;2(3):217-227. RAND Health Care: uso livre.',
  classificacoesPossiveis: [],
  itens: RAND.map(([n, valores, subescala]) => ({ id: `rand${n}`, valores, ...(subescala ? { subescala } : {}) })),
  pontuacao: {
    tipo: 'configuravel',
    subescalas: [CF, LF, LE, VT, SM, AS, DR, SG].map((nome) => ({ nome, regra: 'media' as const })),
  },
});

// ---------------- KOOS e HOOS ----------------
/** Ordem do formulário: [seção na tela, subescala, letra do código, quantos, primeiro número]. Rigidez pontua em Sintomas. */
type Bloco = [string, string, string, number, number];
const SUB_KOOS: Bloco[] = [
  ['Sintomas', 'Sintomas', 's', 5, 1], ['Rigidez', 'Sintomas', 's', 2, 6], ['Dor', 'Dor', 'p', 9, 1],
  ['AVD', 'AVD', 'a', 17, 1], ['Esporte/Lazer', 'Esporte/Lazer', 'sp', 5, 1], ['Qualidade de vida', 'Qualidade de vida', 'q', 4, 1],
];
const SUB_HOOS: Bloco[] = [
  ['Sintomas', 'Sintomas', 's', 3, 1], ['Rigidez', 'Sintomas', 's', 2, 4], ['Dor', 'Dor', 'p', 10, 1],
  ['AVD', 'AVD', 'a', 17, 1], ['Esporte/Lazer', 'Esporte/Lazer', 'sp', 4, 1], ['Qualidade de vida', 'Qualidade de vida', 'q', 4, 1],
];
const itensKoos = (pref: string, blocos: Bloco[]) =>
  blocos.flatMap(([secao, subescala, letra, n, inicio]) => serie(`${pref}_${letra}`, n, faixaNum(0, 4), { subescala, secao }, inicio));

export const KOOS = validado({
  codigo: 'KOOS',
  nome: 'KOOS – Knee injury and Osteoarthritis Outcome Score (joelho)',
  descricao: '42 itens em 5 subescalas, de 0 a 100 (100 = sem problemas). Inclui as subescalas do WOMAC.',
  referencia: 'Roos EM, Roos HP, Lohmander LS, Ekdahl C, Beynnon BD. Knee Injury and Osteoarthritis Outcome Score (KOOS). J Orthop Sports Phys Ther. 1998;28(2):88-96. Use a tradução pt-BR oficial e as regras de uso em www.koos.nu.',
  classificacoesPossiveis: [],
  itens: itensKoos('koos', SUB_KOOS),
  pontuacao: { tipo: 'personalizada', funcao: 'koos' },
});

export const HOOS = validado({
  codigo: 'HOOS',
  nome: 'HOOS – Hip disability and Osteoarthritis Outcome Score (quadril)',
  descricao: '40 itens em 5 subescalas, de 0 a 100 (100 = sem problemas). Inclui as subescalas do WOMAC.',
  referencia: 'Nilsdotter AK, Lohmander LS, Klässbo M, Roos EM. Hip disability and osteoarthritis outcome score (HOOS). BMC Musculoskelet Disord. 2003;4:10. Use a tradução pt-BR oficial e as regras de uso em www.koos.nu.',
  classificacoesPossiveis: [],
  itens: itensKoos('hoos', SUB_HOOS),
  pontuacao: { tipo: 'personalizada', funcao: 'koos' },
});

/** Serve para KOOS e HOOS: 100 − (média × 25) por subescala, exigindo metade dos itens respondidos. */
export function pontuarKoos(itens: Item[], r: Respostas): Resultado {
  const subescalas: Record<string, number> = {};
  const faltando: string[] = [];
  for (const nome of [...new Set(itens.map((i) => i.subescala!))]) {
    const doGrupo = itens.filter((i) => i.subescala === nome);
    const vals = doGrupo.map((i) => valorDoItem(i, r[i.id])).filter((v): v is number => v !== null);
    if (vals.length < doGrupo.length / 2) {
      faltando.push(nome);
      continue;
    }
    subescalas[nome] = arred(100 - (vals.reduce((s, v) => s + v, 0) / vals.length) * 25);
  }
  return { subescalas, ...(faltando.length ? { detalhes: `Não calculado (menos da metade respondida): ${faltando.join(', ')}.` } : {}) };
}
