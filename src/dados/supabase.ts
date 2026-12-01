import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Paciente, Pedido, Profissional, Questionario, Respostas } from '../dominio/tipos';
import type { Autenticacao } from './autenticacao';
import { ErroDados, RepositorioLocal, type Armazem, type Estado } from './local';
import type { Calcular, EstadoPedido } from './repositorio';

/** Domínio dos logins de teste: "leonardo" vira leonardo@quedor.app. */
const DOMINIO = 'quedor.app';

/**
 * Mesma lógica do RepositorioLocal, com o estado guardado no Supabase (esquema em supabase/esquema.sql).
 * Equipe logada: lê e grava o documento inteiro. Paciente (sem login): recebe só os dados dele pelas funções
 * paciente_entrar / pedido_por_token, e as respostas vão para a fila "entradas".
 */
export class RepositorioSupabase extends RepositorioLocal {
  equipe = false;
  /** Quando o documento foi gravado pela última vez no servidor (como foi lido); evita apagar a mudança de outra pessoa. */
  private carimbo = '';

  constructor(private sb: SupabaseClient, calcular: Calcular, validados: Questionario[]) {
    const armazem: Armazem = { gravar: async () => {} };
    super(calcular, validados, armazem);
    armazem.gravar = (s) => this.enviar(s);
  }

  // shortcut: o documento inteiro é regravado a cada mudança; se outra pessoa salvou antes, pede para recarregar. Com muita gente editando junto, migrar para tabelas.
  private async enviar(s: Estado) {
    if (!this.equipe) return; // o paciente nunca grava o documento
    const agora = new Date().toISOString();
    const { data, error } = await this.sb.from('estado').update({ dados: s, atualizado_em: agora })
      .eq('id', 1).eq('atualizado_em', this.carimbo).select('id');
    if (error) throw new ErroDados(`Não foi possível salvar no servidor: ${error.message}`);
    if (!data?.length) throw new ErroDados('Não foi possível salvar: outra pessoa da equipe alterou os dados agora há pouco. Recarregue a página (F5) e faça de novo.');
    this.carimbo = agora;
  }

  /** Depois do login: baixa os dados da clínica e processa as respostas que os pacientes enviaram. */
  async abrirEquipe() {
    const { data, error } = await this.sb.from('estado').select('dados, atualizado_em').eq('id', 1).single();
    if (error || !data) throw new ErroDados('Não foi possível carregar os dados da clínica.');
    this.carregar(data.dados as Estado);
    this.carimbo = data.atualizado_em;
    this.equipe = true;
    await this.processarFila();
  }

  fecharEquipe() {
    this.equipe = false;
    this.carregar({});
  }

  /** Respostas dos pacientes: confere e pontua aqui (código confiável) e só então guarda no documento. */
  async processarFila() {
    const { data, error } = await this.sb.from('entradas').select('id, token, questionario_id, respostas').order('criado_em');
    if (error) throw new ErroDados('Não foi possível ler as respostas enviadas pelos pacientes.');
    for (const e of data ?? []) {
      try {
        await super.responder(e.token, e.questionario_id, e.respostas as Respostas, true);
      } catch (err) {
        if (!(err instanceof ErroDados) || err.message.startsWith('Não foi possível salvar')) throw err; // falha de rede: tenta de novo depois
        // resposta inválida (ex.: questionário excluído): descarta
      }
      await this.sb.from('entradas').delete().eq('id', e.id);
    }
  }

  private async rpc(nome: string, args: Record<string, unknown>) {
    const { data, error } = await this.sb.rpc(nome, args);
    if (error) throw new ErroDados(error.message);
    return data as Partial<Estado> | null;
  }

  async pacientePorCpf(cpf: string, nascimento: string): Promise<Paciente | null> {
    if (!this.equipe) {
      const d = await this.rpc('paciente_entrar', { p_cpf: cpf, p_nascimento: nascimento });
      if (!d) return null;
      this.carregar(d);
    }
    return super.pacientePorCpf(cpf, nascimento);
  }

  async pedidoPorToken(token: string): Promise<{ pedido?: Pedido; estado: EstadoPedido }> {
    if (!this.equipe) {
      const d = await this.rpc('pedido_por_token', { p_token: token });
      if (!d) return { estado: 'inexistente' };
      this.carregar(d);
    }
    return super.pedidoPorToken(token);
  }

  async responder(token: string, questionarioId: string, r: Respostas, aceitarVencido = false) {
    if (this.equipe) return super.responder(token, questionarioId, r, aceitarVencido);
    // Paciente: valida aqui para mostrar o erro na hora; o servidor confere o link e a equipe confere de novo.
    const resposta = await super.responder(token, questionarioId, r);
    const { error } = await this.sb.rpc('paciente_responder', { p_token: token, p_questionario: questionarioId, p_respostas: resposta.respostas });
    if (error) {
      await this.pedidoPorToken(token).catch(() => undefined);
      throw new ErroDados(error.message);
    }
    return resposta;
  }

  async apagarTudo() {
    // Mantém a equipe: sem ela ninguém conseguiria entrar de novo.
    this.carregar({ profissionais: this.s.profissionais });
    await this.gravar();
  }
}

export class AutenticacaoSupabase implements Autenticacao {
  private usuario: Profissional | null = null;
  private restaurando?: Promise<void>;

  constructor(private sb: SupabaseClient, private repo: RepositorioSupabase) {}

  /** Não há primeiro acesso: a equipe é criada no Supabase. Aproveita para restaurar a sessão salva. */
  async precisaPrimeiroAcesso() {
    this.restaurando ??= (async () => {
      const { data } = await this.sb.auth.getSession();
      const email = data.session?.user.email;
      if (email) await this.abrir(email).catch(() => this.sair());
    })();
    await this.restaurando;
    return false;
  }

  async criarAdmin(): Promise<Profissional> {
    throw new ErroDados('A equipe é criada no Supabase.');
  }

  async entrar(login: string, senha: string) {
    const l = login.trim().toLowerCase();
    const email = l.includes('@') ? l : `${l}@${DOMINIO}`;
    const { error } = await this.sb.auth.signInWithPassword({ email, password: senha });
    if (error) throw new ErroDados('Usuário ou senha incorretos');
    try {
      await this.abrir(email);
    } catch (e) {
      this.sair();
      throw e;
    }
    return this.usuario!;
  }

  private async abrir(email: string) {
    await this.repo.abrirEquipe();
    const p = (await this.repo.listarProfissionais()).find((x) => x.email.trim().toLowerCase() === email.toLowerCase());
    if (!p) throw new ErroDados('Este login não está cadastrado na equipe da clínica.');
    this.usuario = p;
  }

  sair() {
    this.usuario = null;
    this.repo.fecharEquipe();
    void this.sb.auth.signOut();
  }

  atual() {
    return this.usuario;
  }

  async recarregar() {
    if (!this.usuario) return;
    const p = (await this.repo.listarProfissionais()).find((x) => x.id === this.usuario!.id);
    if (p) this.usuario = p; else this.sair();
  }
}

/** Usa o Supabase quando o build tem as variáveis (site publicado); senão, o app guarda tudo no navegador. */
export function criarComSupabase(calcular: Calcular, validados: Questionario[]) {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const chave = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!url || !chave) return null;
  const sb = createClient(url, chave);
  const repo = new RepositorioSupabase(sb, calcular, validados);
  return { repo, auth: new AutenticacaoSupabase(sb, repo) };
}
