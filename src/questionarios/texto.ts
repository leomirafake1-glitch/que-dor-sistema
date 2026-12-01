import type { Item } from '../dominio/tipos';
import type { RepositorioLocal, TextoOficial } from '../dados/local';

export const INSTRUCOES_TESTE = 'TEXTO DE TESTE — substitua pelo texto oficial em Questionários → Texto oficial.';

/**
 * Completa, com texto genérico de teste, tudo o que ainda falta no texto dos validados não licenciados
 * (o que a clínica já colou fica). Serve para testar o fluxo inteiro antes de colar o texto oficial.
 */
export async function preencherTextoDeTeste(repo: RepositorioLocal): Promise<number> {
  const alvos = (await repo.listarQuestionarios()).filter((q) => q.validado && q.situacao !== 'requer_licenca' && q.versoes.length > 0);
  for (const q of alvos) {
    const t = await repo.textoOficial(q.id);
    const itens = { ...t.itens };
    q.versoes[0].itens.forEach((i, k) => {
      const atual = itens[i.id];
      itens[i.id] = {
        enunciado: atual?.enunciado.trim() || `Pergunta ${k + 1}${i.secao ? ` — ${i.secao}` : ''} (texto de teste)`,
        ...(i.opcoes ? { opcoes: i.opcoes.map((o, j) => atual?.opcoes?.[j]?.trim() || `Opção ${j + 1} (vale ${o.valor})`) } : {}),
      };
    });
    await repo.salvarTextoOficial(q.id, { instrucoes: t.instrucoes.trim() || INSTRUCOES_TESTE, itens });
  }
  return alvos.length;
}

const MARCADOR = /^<.*>$/;


/** Tira numeração e códigos que vêm junto ao copiar de PDF: "1.", "12)", "a)", "1- ", "S1", "SP2", "( )", "□", "•". */
export function limparLinha(l: string): string {
  return l
    .replace(/^(\d{1,2}|[a-zA-Z])[.)]\s+/, '')
    .replace(/^\d{1,2}\s*[-–]\s+/, '')
    .replace(/^(SP|[SPAQ])\d{1,2}[.:)]?\s+/, '')
    .replace(/^(\(\s*\)|\[\s*\]|[□☐○◯●•▪])\s*/, '')
    .trim();
}

/** Quantos rótulos o item tem no texto: um por opção, ou as 2 pontas de uma régua. */
export const nRotulos = (i: Item) => i.opcoes?.length ?? (i.tipo === 'escala' ? 2 : 0);

const DIRETIVA = /^@(escala|fim|cabecalho)$/i;

/**
 * Distribui um texto colado de uma vez: para cada item, uma linha com o enunciado seguida de uma linha por opção
 * (numa régua, as 2 pontas). Ignora linhas vazias e comentários (#). Um marcador do modelo ainda não trocado (<...>)
 * ocupa a posição mas mantém o que já havia. O que não couber fica como estava.
 * "@cabecalho" + 1 linha: texto mostrado acima da pergunta seguinte.
 * "@escala" antes de uma pergunta lê os rótulos uma vez só e os repete nas perguntas seguintes com o mesmo
 * número de rótulos, até "@fim" ou outra "@escala" (só o texto: os valores de cada item não mudam).
 */
export function distribuirColagem(itens: Item[], colagem: string, t: TextoOficial) {
  const linhas = colagem.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  const marcadores = linhas.filter((l) => MARCADOR.test(l)).length;
  const valor = (l: string | undefined) => (l === undefined || MARCADOR.test(l) ? '' : limparLinha(l));
  const novos = { ...t.itens };
  let p = 0;
  let usadas = 0;
  let esperadas = 0;
  let escala: string[] | null = null;
  const ler = () => {
    if (p >= linhas.length) return undefined;
    usadas++;
    return linhas[p++];
  };
  for (const i of itens) {
    const n = nRotulos(i);
    let cabecalho: string | undefined;
    while (p < linhas.length && DIRETIVA.test(linhas[p])) {
      const d = linhas[p++].toLowerCase();
      if (d === '@cabecalho') {
        cabecalho = valor(ler());
        esperadas++;
        continue;
      }
      escala = null;
      if (d === '@escala' && n) {
        escala = Array.from({ length: n }, () => valor(ler()));
        esperadas += n;
      }
    }
    const daEscala = !!(escala && n && escala.length === n);
    esperadas += 1 + (daEscala ? 0 : n);
    if (p >= linhas.length) continue;
    const antes = novos[i.id];
    const enunciado = valor(ler()) || antes?.enunciado || '';
    const opcoes = n ? Array.from({ length: n }, (_, j) => (daEscala ? escala![j] : valor(ler())) || antes?.opcoes?.[j] || '') : undefined;
    const cab = cabecalho || antes?.cabecalho;
    novos[i.id] = { ...(cab ? { cabecalho: cab } : {}), enunciado, ...(opcoes ? { opcoes } : {}) };
  }
  const sobraram = linhas.slice(p).filter((l) => !DIRETIVA.test(l)).length;
  return { texto: { ...t, itens: novos }, usadas, esperadas, sobraram, marcadores };
}
