import type { Item, Opcao, Pontuacao, Questionario } from '../dominio/tipos';

/** Opções com rótulo provisório: o texto oficial é colado pela clínica (direitos autorais do instrumento). */
export const opcoes = (valores: number[]): Opcao[] => valores.map((valor, k) => ({ rotulo: `Opção ${k + 1}`, valor }));

export const faixaNum = (de: number, ate: number): number[] => Array.from({ length: ate - de + 1 }, (_, k) => de + k);

interface ItemSpec {
  id: string;
  tipo?: Item['tipo'];
  valores?: number[];
  subescala?: string;
  obrigatorio?: boolean;
  secao?: string;
  regioes?: string[];
  enunciado?: string;
  min?: number;
  max?: number;
  rotuloMin?: string;
  rotuloMax?: string;
}

export function item(s: ItemSpec, n: number): Item {
  const tipo = s.tipo ?? 'escolha';
  return {
    id: s.id,
    tipo,
    enunciado: s.enunciado ?? `Item ${n}`,
    obrigatorio: s.obrigatorio ?? true,
    ...(s.subescala ? { subescala: s.subescala } : {}),
    ...(s.secao ? { secao: s.secao } : {}),
    ...(tipo === 'escolha' ? { opcoes: opcoes(s.valores ?? [0, 1]) } : {}),
    ...(tipo === 'mapa_corporal' ? { regioes: s.regioes } : {}),
    ...(tipo === 'escala' ? { min: s.min ?? 0, max: s.max ?? 10, rotuloMin: s.rotuloMin, rotuloMax: s.rotuloMax } : {}),
  };
}

/** n itens iguais: prefixo1..prefixoN. */
export const serie = (prefixo: string, n: number, valores: number[], extra: Partial<ItemSpec> = {}, inicio = 1): ItemSpec[] =>
  Array.from({ length: n }, (_, k) => ({ id: `${prefixo}${inicio + k}`, valores, ...extra }));

interface Def {
  codigo: string;
  nome: string;
  descricao: string;
  referencia: string;
  classificacoesPossiveis: string[];
  itens: ItemSpec[];
  pontuacao: Pontuacao;
  instrucoes?: string;
}

export function validado(d: Def): Questionario {
  return {
    id: `val-${d.codigo.toLowerCase()}`,
    codigo: d.codigo,
    nome: d.nome,
    descricao: d.descricao,
    referencia: d.referencia,
    validado: true,
    situacao: 'requer_texto',
    classificacoesPossiveis: d.classificacoesPossiveis,
    versoes: [{
      numero: 1,
      criadaEm: '2026-11-27T00:00:00.000Z',
      instrucoes: d.instrucoes ?? '',
      itens: d.itens.map((s, k) => item(s, k + 1)),
      pontuacao: d.pontuacao,
    }],
  };
}
