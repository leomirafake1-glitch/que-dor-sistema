import type { Item, PontuacaoConfiguravel, Questionario, Respostas, Resultado } from '../dominio/tipos';
import { calcularConfiguravel } from '../dominio/pontuacao';
import { DN4, EPC, ODI, PSEQ, SBST, SPADI, pontuarOdi, pontuarSbst } from './grupo1';
import { AOFAS, FIBROMIALGIA, HOOS, KOOS, RAND36, pontuarAofas, pontuarFibromialgia, pontuarKoos } from './grupo2';
import { LICENCIADOS } from './licenciados';

export { LICENCIADOS };

/** Todos os instrumentos montados (pontuação e importação de texto continuam valendo para todos). */
export const CATALOGO: Questionario[] = [EPC, DN4, ODI, PSEQ, SBST, SPADI, FIBROMIALGIA, AOFAS, RAND36, KOOS, HOOS];

/** Os que a clínica oferece. SPADI, AOFAS, KOOS e HOOS ficaram fora por escolha da clínica. */
export const VALIDADOS: Questionario[] = [EPC, DN4, ODI, PSEQ, SBST, FIBROMIALGIA, RAND36];

export const REGISTRO_PONTUACAO: Record<string, (itens: Item[], r: Respostas) => Resultado> = {
  odi: pontuarOdi,
  sbst: pontuarSbst,
  fibromialgia: pontuarFibromialgia,
  aofas: pontuarAofas,
  koos: pontuarKoos,
};

export function porCodigo(codigo: string): Questionario {
  const q = [...CATALOGO, ...LICENCIADOS].find((x) => x.codigo === codigo);
  if (!q) throw new Error(`Questionário ${codigo} não existe`);
  return q;
}

export function calcular(q: Questionario, versao: number, r: Respostas): Resultado {
  const v = q.versoes.find((x) => x.numero === versao);
  if (!v) throw new Error(`Versão ${versao} de ${q.nome} não existe`);
  if (v.pontuacao.tipo === 'configuravel') return calcularConfiguravel(v.itens, v.pontuacao as PontuacaoConfiguravel, r);
  const f = REGISTRO_PONTUACAO[v.pontuacao.funcao];
  if (!f) throw new Error(`Pontuação ${v.pontuacao.funcao} não registrada`);
  return f(v.itens, r);
}
