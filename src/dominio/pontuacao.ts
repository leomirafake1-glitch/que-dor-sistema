import type { Faixa, Item, PontuacaoConfiguravel, Regra, Respostas, Resultado } from './tipos';

import { naoPontua } from './tipos';
export function faixaDe(valor: number, faixas: Faixa[] = []): string | undefined {
  return faixas.find((f) => f.de <= valor && valor <= f.ate)?.rotulo;
}

export const arred = (n: number, casas = 1) => Math.round(n * 10 ** casas) / 10 ** casas;

/** Maior valor possível de um item (para o percentual). */
export function maximoDoItem(item: Item): number {
  if (item.tipo === 'sim_nao') return 1;
  if (item.tipo === 'escala') return item.max ?? 10;
  if (item.tipo === 'escolha') return Math.max(...(item.opcoes ?? [{ valor: 0 }]).map((o) => o.valor));
  if (item.tipo === 'mapa_corporal') return item.regioes?.length ?? 0;
  return 0;
}

/** Valor numérico da resposta, ou null se em branco / não pontuável. */
export function valorDoItem(item: Item, v: Respostas[string]): number | null {
  if (naoPontua(item.tipo) || v === null || v === undefined) return null;
  if (Array.isArray(v)) return v.length;
  return typeof v === 'number' ? v : null;
}

function aplicar(regra: Regra, pares: { valor: number; max: number }[]): number {
  if (pares.length === 0) return 0;
  const soma = pares.reduce((s, p) => s + p.valor, 0);
  if (regra === 'soma') return arred(soma, 2);
  if (regra === 'media') return arred(soma / pares.length, 2);
  const max = pares.reduce((s, p) => s + p.max, 0);
  return max === 0 ? 0 : arred((soma / max) * 100);
}

export function calcularConfiguravel(itens: Item[], p: PontuacaoConfiguravel, r: Respostas): Resultado {
  const pares = (filtro: (i: Item) => boolean) =>
    itens.filter(filtro).flatMap((i) => {
      const valor = valorDoItem(i, r[i.id]);
      return valor === null ? [] : [{ valor, max: maximoDoItem(i) }];
    });

  const resultado: Resultado = { subescalas: {}, classificacoes: {} };
  for (const s of p.subescalas) {
    const v = aplicar(s.regra, pares((i) => i.subescala === s.nome));
    resultado.subescalas[s.nome] = v;
    const c = faixaDe(v, s.faixas);
    if (c) resultado.classificacoes![s.nome] = c;
  }
  if (p.total) {
    const nomes = new Set(p.subescalas.map((s) => s.nome));
    resultado.total = aplicar(p.total.regra, pares((i) => !!i.subescala && nomes.has(i.subescala)));
    resultado.classificacao = faixaDe(resultado.total, p.total.faixas);
  } else if (p.subescalas.length === 1) {
    resultado.classificacao = resultado.classificacoes![p.subescalas[0].nome];
  }
  return resultado;
}
