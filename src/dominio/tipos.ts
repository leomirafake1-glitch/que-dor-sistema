export type TipoItem = 'escolha' | 'escala' | 'sim_nao' | 'texto' | 'mapa_corporal' | 'lista';

/** Texto livre e lista não entram na pontuação. */
export const naoPontua = (tipo: TipoItem) => tipo === 'texto' || tipo === 'lista';

export interface Opcao {
  rotulo: string;
  valor: number;
}

export interface Item {
  id: string;
  tipo: TipoItem;
  enunciado: string;
  opcoes?: Opcao[];
  min?: number;
  max?: number;
  rotuloMin?: string;
  rotuloMax?: string;
  regioes?: string[];
  /** Tipo lista: nome de cada campo da linha (ex.: Nome do tratamento, Quando iniciou?). */
  campos?: string[];
  /** Réguas da mesma pergunta: itens seguidos com o mesmo grupo aparecem juntos, com a frase (cabecalho) do primeiro em cima. */
  grupo?: string;
  obrigatorio: boolean;
  subescala?: string;
  secao?: string;
  /** Texto mostrado acima da pergunta (ex.: "A sua dor tem:" no DN4). */
  cabecalho?: string;
}

export interface Faixa {
  de: number;
  ate: number;
  rotulo: string;
}

export type Regra = 'soma' | 'media' | 'percentual';

export interface PontuacaoConfiguravel {
  tipo: 'configuravel';
  subescalas: { nome: string; regra: Regra; faixas?: Faixa[] }[];
  total?: { regra: Regra; faixas?: Faixa[] };
}

export type Pontuacao = PontuacaoConfiguravel | { tipo: 'personalizada'; funcao: string };

export type ValorResposta = number | string | number[] | string[][] | null;
export type Respostas = Record<string, ValorResposta>;

export interface Resultado {
  total?: number;
  subescalas: Record<string, number>;
  classificacao?: string;
  classificacoes?: Record<string, string>;
  detalhes?: string;
}

export interface Versao {
  numero: number;
  criadaEm: string;
  instrucoes: string;
  itens: Item[];
  pontuacao: Pontuacao;
}

export type Situacao = 'pronto' | 'requer_licenca' | 'requer_texto';

export interface Questionario {
  id: string;
  codigo: string;
  nome: string;
  descricao: string;
  referencia: string;
  validado: boolean;
  situacao: Situacao;
  /** Removido da lista de envio pela clínica (dá para restaurar). */
  oculto?: boolean;
  detentor?: string;
  classificacoesPossiveis: string[];
  versoes: Versao[];
}

export interface Profissional {
  id: string;
  nome: string;
  cpf: string;
  email: string;
  telefone: string;
  cep: string;
  endereco: string;
  cidade: string;
  uf: string;
  conselho: string;
  admin: boolean;
}

export interface Paciente {
  id: string;
  nome: string;
  cpf: string;
  email: string;
  telefone: string;
  nascimento: string;
  sexo: 'M' | 'F';
  profissionalId: string;
}

export interface Pedido {
  id: string;
  token: string;
  pacienteId: string;
  itens: { questionarioId: string; versao: number; respostaId?: string }[];
  criadoEm: string;
  expiraEm: string;
}

export interface Resposta {
  id: string;
  pedidoId: string;
  pacienteId: string;
  questionarioId: string;
  versao: number;
  respostas: Respostas;
  resultado: Resultado;
  respondidoEm: string;
}
