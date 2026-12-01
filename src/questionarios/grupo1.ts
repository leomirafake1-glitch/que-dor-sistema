import type { Item, Respostas, Resultado } from '../dominio/tipos';
import { faixaDe, valorDoItem } from '../dominio/pontuacao';
import { faixaNum, serie, validado } from './base';

const ODI_FAIXAS = [
  { de: 0, ate: 20, rotulo: 'Incapacidade mínima' },
  { de: 21, ate: 40, rotulo: 'Incapacidade moderada' },
  { de: 41, ate: 60, rotulo: 'Incapacidade intensa' },
  { de: 61, ate: 80, rotulo: 'Aleijado' },
  { de: 81, ate: 100, rotulo: 'Inválido' },
];

export const EPC = validado({
  codigo: 'EPC',
  nome: 'Escala de Pensamento Catastrófico sobre a Dor',
  descricao: 'Catastrofização frente à dor. 9 itens de 0 a 5; escore = média dos itens respondidos.',
  referencia: 'Sardá Junior JJ, Nicholas MK, Pereira IA, et al. Validação da Escala de Pensamento Catastrófico sobre a Dor. Acta Fisiátrica. 2008;15(1):31-36.',
  classificacoesPossiveis: ['Positivo', 'Negativo'],
  // Escala 0–5 com rótulos só nas pontas, como no artigo de validação: vira régua na tela do paciente.
  itens: serie('epc', 9, [], { tipo: 'escala', min: 0, max: 5, rotuloMin: 'quase nunca', rotuloMax: 'quase sempre', subescala: 'Catastrofização' }),
  pontuacao: {
    tipo: 'configuravel',
    subescalas: [{ nome: 'Catastrofização', regra: 'media' }],
    total: { regra: 'media', faixas: [{ de: 0, ate: 3.79, rotulo: 'Negativo' }, { de: 3.8, ate: 5, rotulo: 'Positivo' }] },
  },
});

export const DN4 = validado({
  codigo: 'DN4',
  nome: 'Questionário de Dor Neuropática (DN4)',
  descricao: 'Triagem de dor neuropática. 10 itens sim/não (7 de entrevista, 3 de exame); 4 ou mais "sim" sugere dor neuropática.',
  referencia: 'Santos JG, Brito JO, de Andrade DC, et al. Translation to Portuguese and validation of the Douleur Neuropathique 4 questionnaire. J Pain. 2010;11(5):484-490. Direitos: Mapi Research Trust (ePROVIDE).',
  classificacoesPossiveis: ['Dor neuropática', 'Dor nociceptiva'],
  itens: [
    // Como no formulário: 4 questões (1–2 entrevista, 3–4 exame), cada uma com seu cabeçalho.
    ...serie('dn4_', 3, [], { tipo: 'sim_nao', subescala: 'DN4', secao: 'Questão 1' }),
    ...serie('dn4_', 4, [], { tipo: 'sim_nao', subescala: 'DN4', secao: 'Questão 2' }, 4),
    ...serie('dn4_', 2, [], { tipo: 'sim_nao', subescala: 'DN4', secao: 'Questão 3' }, 8),
    ...serie('dn4_', 1, [], { tipo: 'sim_nao', subescala: 'DN4', secao: 'Questão 4' }, 10),
  ],
  pontuacao: {
    tipo: 'configuravel',
    subescalas: [{ nome: 'DN4', regra: 'soma' }],
    total: { regra: 'soma', faixas: [{ de: 0, ate: 3, rotulo: 'Dor nociceptiva' }, { de: 4, ate: 10, rotulo: 'Dor neuropática' }] },
  },
});

export const ODI = validado({
  codigo: 'ODI',
  nome: 'Índice de Incapacidade de Oswestry (ODI)',
  descricao: 'Incapacidade por dor lombar. 10 seções de 0 a 5; resultado em %. Seções em branco saem do cálculo.',
  referencia: 'Vigatto R, Alexandre NMC, Correa Filho HR. Development of a Brazilian Portuguese version of the Oswestry Disability Index. Spine. 2007;32(4):481-486. Licença clínica gratuita: Mapi Research Trust (ePROVIDE).',
  classificacoesPossiveis: ODI_FAIXAS.map((f) => f.rotulo),
  itens: serie('odi', 10, faixaNum(0, 5), { subescala: 'ODI', obrigatorio: false }),
  pontuacao: { tipo: 'personalizada', funcao: 'odi' },
});

export function pontuarOdi(itens: Item[], r: Respostas): Resultado {
  const valores = itens.map((i) => valorDoItem(i, r[i.id])).filter((v): v is number => v !== null);
  if (valores.length === 0) return { subescalas: {}, detalhes: 'Nenhuma seção respondida.' };
  const total = Math.round((valores.reduce((s, v) => s + v, 0) / (5 * valores.length)) * 100);
  const puladas = itens.length - valores.length;
  return {
    total,
    subescalas: { ODI: total },
    classificacao: faixaDe(total, ODI_FAIXAS),
    ...(puladas ? { detalhes: `${puladas} seção(ões) em branco, fora do cálculo.` } : {}),
  };
}

export const PSEQ = validado({
  codigo: 'PSEQ',
  nome: 'Questionário de Autoeficácia para Dor (PSEQ)',
  descricao: 'Confiança para realizar atividades apesar da dor. 10 itens de 0 a 6; total 0–60.',
  referencia: 'Sardá Junior JJ, Nicholas MK, Pimenta CAM, Asghari A. Pain-related self-efficacy beliefs in a Brazilian chronic pain patient sample: a psychometric analysis. Stress Health. 2007;23(3):185-190. Original: Nicholas MK. Eur J Pain. 2007;11(2):153-163.',
  classificacoesPossiveis: ['Baixa autoeficácia', 'Autoeficácia adequada'],
  // Régua 0–6 com rótulos só nas pontas, como no formulário (as pontas oficiais podem ser coladas no texto).
  itens: serie('pseq', 10, [], { tipo: 'escala', min: 0, max: 6, rotuloMin: 'nada confiante', rotuloMax: 'totalmente confiante', subescala: 'PSEQ' }),
  pontuacao: {
    tipo: 'configuravel',
    subescalas: [{ nome: 'PSEQ', regra: 'soma' }],
    total: { regra: 'soma', faixas: [{ de: 0, ate: 39, rotulo: 'Baixa autoeficácia' }, { de: 40, ate: 60, rotulo: 'Autoeficácia adequada' }] },
  },
});

/** Subescala psicossocial: itens 5 a 9 (medo, preocupação, catastrofização, humor, incômodo). */
const SBST_PSICO = [5, 6, 7, 8, 9];
export const SBST = validado({
  codigo: 'SBST',
  nome: 'STarT Back Screening Tool – Brasil (SBST-Brasil)',
  descricao: 'Risco de mau prognóstico na dor lombar. 9 itens; total 0–9 e subescala psicossocial 0–5.',
  referencia: 'Pilz B, Vasconcelos RA, Marcondes FB, et al. The Brazilian version of STarT Back Screening Tool – translation, cross-cultural adaptation and reliability. Braz J Phys Ther. 2014;18(5):453-461. © Keele University.',
  classificacoesPossiveis: ['Baixo risco', 'Médio risco', 'Alto risco'],
  itens: [
    // Escolha 0/1 (e não sim/não) para a clínica colar os rótulos oficiais ("Discordo"/"Concordo").
    ...Array.from({ length: 8 }, (_, k) => ({
      id: `sbst${k + 1}`, valores: [0, 1], subescala: SBST_PSICO.includes(k + 1) ? 'Psicossocial' : 'Físico',
    })),
    { id: 'sbst9', valores: [0, 0, 0, 1, 1], subescala: 'Psicossocial' },
  ],
  pontuacao: { tipo: 'personalizada', funcao: 'sbst' },
});

export function pontuarSbst(itens: Item[], r: Respostas): Resultado {
  const v = (i: Item) => valorDoItem(i, r[i.id]) ?? 0;
  const total = itens.reduce((s, i) => s + v(i), 0);
  const psico = itens.filter((i) => i.subescala === 'Psicossocial').reduce((s, i) => s + v(i), 0);
  const classificacao = total <= 3 ? 'Baixo risco' : psico >= 4 ? 'Alto risco' : 'Médio risco';
  return { total, subescalas: { Total: total, Psicossocial: psico }, classificacao };
}

export const SPADI = validado({
  codigo: 'SPADI',
  nome: 'Índice de Dor e Incapacidade no Ombro (SPADI-Brasil)',
  descricao: 'Dor (5 itens) e incapacidade (8 itens) no ombro, de 0 a 10; resultados em %.',
  referencia: 'Martins J, Napoles BV, Hoffman CB, Oliveira AS. Versão brasileira do Shoulder Pain and Disability Index: tradução, adaptação cultural e confiabilidade. Rev Bras Fisioter. 2010;14(6):527-536.',
  classificacoesPossiveis: [],
  itens: [
    // Escala numérica 0–10 com rótulos só nas pontas (diferentes em cada seção).
    ...serie('spadi_d', 5, [], { tipo: 'escala', min: 0, max: 10, rotuloMin: 'sem dor', rotuloMax: 'pior dor', subescala: 'Dor', secao: 'Dor' }),
    ...serie('spadi_i', 8, [], { tipo: 'escala', min: 0, max: 10, rotuloMin: 'sem dificuldade', rotuloMax: 'máxima dificuldade', subescala: 'Incapacidade', secao: 'Incapacidade' }),
  ],
  pontuacao: {
    tipo: 'configuravel',
    subescalas: [{ nome: 'Dor', regra: 'percentual' }, { nome: 'Incapacidade', regra: 'percentual' }],
    total: { regra: 'percentual' },
  },
});
