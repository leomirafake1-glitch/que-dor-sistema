import type { Campo } from './plano';
import { limparLinha } from './texto';

/** Linhas que só servem de enfeite no formulário: colunas Sim/Não, réguas "0 1 2 3 4 5", número de página, caixinhas. */
const RUIDO = [
  /^((sim|não|nao)\s*)+$/i,
  /^(\d{1,2}\s*){3,}$/,
  /^\d{1,3}$/,
  /^[\s□☐○◯●•▪()[\]_.\-–|]*$/,
];

/**
 * Texto bruto (de .docx, .pdf ou colado) → linhas sem ruído, na ordem. A numeração e os códigos ("1.", "S1")
 * ficam, porque marcam onde cada pergunta começa; saem só quando o texto vai para o campo.
 * Tabulação (troca de coluna no PDF) é mantida.
 */
export function limparLinhas(texto: string): string[] {
  return texto
    .split(/\r?\n/)
    .map((l) => l.split('\t').map((c) => c.replace(/\s+/g, ' ').trim()).filter(Boolean))
    // Página em duas colunas (artigo): se uma coluna do meio começa uma pergunta ("3. …", "S2 …"), cada coluna vira uma linha.
    .flatMap((cels) => (cels.slice(1).some((c) => INICIO_PERGUNTA.test(c)) ? cels : [cels.join('\t')]))
    .filter((l) => l && !RUIDO.some((r) => r.test(l)));
}

const INICIO_PERGUNTA = /^(\d{1,2}\s*[.)\-–]\s|(SP|[SPAQ])\d{1,2}\b)/;

/** Células de uma linha (separadas por tabulação), já limpas de numeração e caixinhas. */
const celulas = (l: string) => l.split('\t').map((c) => limparLinha(c)).filter((c) => c && !RUIDO.some((r) => r.test(c)));
/** Texto de uma linha para ir a um campo. */
export const textoDaLinha = (l: string | undefined) => (l === undefined ? '' : celulas(l).join(' '));

const SECAO = /^(quest[ãa]o|se[çc][ãa]o|parte)\s*\d+/i;
const CABECALHO = /^(quest[ãa]o|se[çc][ãa]o|parte)\s*\d|:\s*$/i;
const CODIGO = /^(SP|[SPAQ])\d{1,2}\b/;
const numero = (n: number) => new RegExp(`^${n}\\s*[.)\\-–]\\s`);
const igual = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }) === 0;
const palavras = (l: string) => textoDaLinha(l).split(/\s+/).filter(Boolean).length;

/** Onde começa cada uma das n perguntas: pelos códigos (S1, P2, A17…) ou pela última sequência completa 1., 2., … n. */
function inicioDasPerguntas(linhas: string[], inicio: number, n: number): number[] | null {
  const codigos = linhas.flatMap((l, k) => (k >= inicio && CODIGO.test(l) ? [k] : []));
  if (codigos.length === n) return codigos;
  for (let s = linhas.length - 1; s >= inicio; s--) {
    if (!numero(1).test(linhas[s])) continue;
    const pos = [s];
    for (let k = s + 1, num = 2; k < linhas.length && num <= n; k++) if (numero(num).test(linhas[k])) { pos.push(k); num++; }
    if (pos.length === n) return pos;
  }
  return null;
}

/**
 * Primeira tentativa de encaixe, para a clínica conferir. Pontos de referência, do mais seguro ao menos:
 * 1. perguntas marcadas por código (S1, P2…) ou numeração 1..N: cada pergunta pula para a sua linha; o que há
 *    entre uma e outra (títulos, instruções, respostas repetidas, rodapé) não atrapalha;
 * 2. linhas "Questão N"/"Seção N", uma por cabeçalho (DN4) ou por pergunta com respostas próprias (ODI);
 * 3. sem referência: na ordem, pulando as respostas comuns repetidas depois de cada pergunta.
 * Respostas lado a lado (colunas do PDF) viram as opções quando o número de colunas bate.
 * Cabeçalho, com perguntas marcadas: o parágrafo antes da pergunta, depois do título da seção.
 * Pontas de régua ficam vazias (o app já tem um texto padrão).
 */
export function distribuirAuto(campos: Campo[], linhas: string[], inicio = 0): string[] {
  const valores = campos.map(() => '');
  const feitos = new Set<number>();
  const nPerguntas = campos.filter((c) => c.tipo === 'enunciado').length;
  const perguntas = inicioDasPerguntas(linhas, inicio, nPerguntas);
  const secoes = linhas.flatMap((l, k) => (k >= inicio && SECAO.test(l) ? [k] : []));
  const nCabecalhos = campos.filter((c) => c.tipo === 'cabecalho').length;
  const nProprios = campos.filter((c) => c.tipo === 'enunciado' && !c.grupo).length;
  const secaoNoCabecalho = secoes.length > 0 && secoes.length === nCabecalhos;
  const secaoNaPergunta = !perguntas && !secaoNoCabecalho && secoes.length > 0 && secoes.length === nProprios;
  let p = inicio;
  let e = 0;
  let s = 0;
  let pular: string[] = [];
  const pendentes: number[] = [];
  const ler = () => (p < linhas.length ? textoDaLinha(linhas[p++]) : '');
  const colunas = (n: number) => {
    if (p < linhas.length && linhas[p].includes('\t')) {
      const c = celulas(linhas[p]);
      if (c.length === n) { p++; return c; }
    }
    return null;
  };

  campos.forEach((c, k) => {
    if (feitos.has(k)) return;
    if (c.tipo === 'cabecalho') {
      if (secaoNoCabecalho) { p = secoes[s++]; valores[k] = ler(); return; }
      if (perguntas) {
        const alvo = perguntas[e];
        if (alvo === undefined) return;
        const trecho = linhas.slice(p, alvo).filter((l) => !l.includes('\t'));
        const titulo = trecho.map((l) => palavras(l) <= 3).lastIndexOf(true);
        valores[k] = trecho.slice(titulo + 1).map(textoDaLinha).filter(Boolean).join(' ');
        p = alvo;
        return;
      }
      if (p < linhas.length && CABECALHO.test(linhas[p])) valores[k] = ler();
      return;
    }
    if (c.tipo === 'escala') {
      if (c.j === 0) pular = [];
      if (!c.regua) pendentes.push(k);
      return;
    }
    if (c.tipo === 'rotulo') {
      valores[k] = ler();
      return;
    }
    // pergunta
    if (perguntas) p = perguntas[e];
    else if (secaoNaPergunta && !c.grupo) p = secoes[s++];
    else while (p < linhas.length && pular.some((x) => igual(x, textoDaLinha(linhas[p])))) p++;
    e++;
    if (p === undefined || p >= linhas.length) return;
    valores[k] = ler();
    let m = 0;
    while (campos[k + 1 + m]?.tipo === 'rotulo' && (campos[k + 1 + m] as { item: string }).item === c.item) m++;
    const proprias = m ? colunas(m) : null;
    proprias?.forEach((v, j) => { valores[k + 1 + j] = v; feitos.add(k + 1 + j); });
    if (pendentes.length) {
      const comuns = colunas(pendentes.length);
      for (const [j, x] of pendentes.splice(0).entries()) valores[x] = comuns ? comuns[j] : ler();
      pular = campos.flatMap((x, y) => (x.tipo === 'escala' && valores[y] ? [valores[y]] : []));
    }
  });
  return valores;
}

/** No PDF, frase longa vem quebrada em linhas: une a linha seguinte quando ela começa em minúscula e a atual não fecha a frase. */
export function juntarQuebras(linhas: string[]): string[] {
  const saida: string[] = [];
  for (const l of linhas) {
    const ultima = saida[saida.length - 1];
    if (ultima && /^\p{Ll}/u.test(l) && !/[.?!:;]$/.test(ultima)) saida[saida.length - 1] = `${ultima} ${l}`;
    else saida.push(l);
  }
  return saida;
}

/** Pedaços de texto de cada página do PDF (com posição) → linhas, de cima para baixo e da esquerda para a direita. */
export function linhasDoPdf(paginas: { str: string; x: number; y: number; w?: number }[][]): string[] {
  const linhas: string[] = [];
  for (const pedacos of paginas) {
    const grupos: { y: number; itens: { str: string; x: number; w?: number }[] }[] = [];
    for (const p of pedacos) {
      if (!p.str.trim()) continue;
      const g = grupos.find((x) => Math.abs(x.y - p.y) < 2.5);
      if (g) g.itens.push(p);
      else grupos.push({ y: p.y, itens: [p] });
    }
    grupos.sort((a, b) => b.y - a.y);
    for (const g of grupos) {
      const itens = g.itens.sort((a, b) => a.x - b.x);
      // Um vão grande entre dois pedaços é troca de coluna (ex.: respostas lado a lado): vira tabulação.
      linhas.push(itens.map((i, k) => {
        const ant = itens[k - 1];
        const vao = ant?.w !== undefined ? i.x - (ant.x + ant.w) : 0;
        return (k === 0 ? '' : vao > 12 ? '\t' : ' ') + i.str.trim();
      }).join(''));
    }
  }
  return linhas;
}

/** Quantas colunas tem a tabela colada (a maior quantidade de colunas que aparece em pelo menos 3 linhas), ou 0. */
export function colunasDaTabela(linhas: string[]): number {
  const cont = new Map<number, number>();
  for (const l of linhas) {
    const n = l.split('\t').length;
    if (n > 1) cont.set(n, (cont.get(n) ?? 0) + 1);
  }
  return Math.max(0, ...[...cont].filter(([, q]) => q >= 3).map(([n]) => n));
}

/**
 * Tabela colada (ex.: nº | inglês | português): fica só a coluna k (0 = primeira) das linhas que a têm.
 * Se a 1ª coluna é só o número do item, ele é mantido ("3. …") para servir de referência no encaixe.
 */
export function soColuna(linhas: string[], k: number): string[] {
  return linhas.map((l) => {
    const cels = l.split('\t');
    if (cels.length <= k) return l;
    return (k > 0 && /^\d{1,2}$/.test(cels[0]) ? `${cels[0]}. ` : '') + cels[k];
  });
}
