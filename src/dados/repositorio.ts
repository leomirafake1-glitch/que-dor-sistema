import type { Paciente, Pedido, Profissional, Questionario, Respostas, Resposta, Resultado } from '../dominio/tipos';

export class ErroDados extends Error {
  constructor(message: string, public campo?: string) {
    super(message);
  }
}

export type EstadoPedido = 'ok' | 'expirado' | 'concluido' | 'inexistente';
export type Calcular = (q: Questionario, versao: number, r: Respostas) => Resultado;

export type NovoProfissional = Omit<Profissional, 'id' | 'admin'> & { id?: string; admin?: boolean; senha?: string };
export type NovoPaciente = Omit<Paciente, 'id'> & { id?: string };

export interface FiltroRelatorio {
  inicio: string;
  fim: string;
  questionarioId?: string;
  pacienteId?: string;
  classificacao?: string;
}

/** Contrato que as telas usam. Hoje: RepositorioLocal (navegador). Depois: Supabase. */
export interface Repositorio {
  listarProfissionais(): Promise<Profissional[]>;
  salvarProfissional(p: NovoProfissional): Promise<Profissional>;
  excluirProfissional(id: string): Promise<void>;
  listarPacientes(busca?: string): Promise<Paciente[]>;
  salvarPaciente(p: NovoPaciente): Promise<Paciente>;
  excluirPaciente(id: string): Promise<void>;
  listarQuestionarios(): Promise<Questionario[]>;
  salvarQuestionario(q: Questionario): Promise<Questionario>;
  duplicarQuestionario(id: string): Promise<Questionario>;
  usoDoQuestionario(id: string): Promise<{ respostas: number; pacientes: number; pendentes: number }>;
  excluirQuestionario(id: string): Promise<void>;
  renomearQuestionario(id: string, nome: string): Promise<void>;
  ocultarQuestionario(id: string, oculto: boolean): Promise<void>;
  criarPedido(pacienteId: string, questionarioIds: string[]): Promise<Pedido>;
  pedidoPorToken(token: string): Promise<{ pedido?: Pedido; estado: EstadoPedido }>;
  pacientePorCpf(cpf: string, nascimento: string): Promise<Paciente | null>;
  pendentesDoPaciente(pacienteId: string): Promise<{ token: string; questionarioId: string; versao: number; expiraEm: string }[]>;
  responder(token: string, questionarioId: string, r: Respostas): Promise<Resposta>;
  respostasDoPaciente(pacienteId: string): Promise<Resposta[]>;
  relatorio(f: FiltroRelatorio): Promise<Resposta[]>;
  termo(): Promise<string>;
  salvarTermo(t: string): Promise<void>;
  apagarTudo(): Promise<void>;
}
