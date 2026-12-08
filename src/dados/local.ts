import type { Item, Paciente, Pedido, Profissional, Questionario, Respostas, Resposta } from '../dominio/tipos';
import { naoPontua } from '../dominio/tipos';
import { cpfValido, diaLocal } from '../util/cpf';
import {
  ErroDados, type Calcular, type EstadoPedido, type FiltroRelatorio, type NovoPaciente,
  type NovoProfissional, type Repositorio,
} from './repositorio';

export { ErroDados };
export const CHAVE = 'escalas:v1';
const DIA = 864e5;

export const TERMO_PADRAO =
  'Ao continuar, você concorda que suas respostas sejam guardadas e usadas pela clínica somente para o seu ' +
  'acompanhamento clínico, conforme a Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018). Você pode pedir ' +
  'acesso, correção ou exclusão dos seus dados a qualquer momento.';

export interface Estado {
  profissionais: Profissional[];
  senhas: Record<string, string>;
  pacientes: Paciente[];
  questionarios: Questionario[];
  pedidos: Pedido[];
  respostas: Resposta[];
  termo: string;
  textos: Record<string, TextoOficial>;
  /** Questionários tirados da lista de envio. */
  ocultos: string[];
}

/** Texto oficial colado pela clínica num questionário validado: muda só enunciados, rótulos e instruções. */
export interface TextoOficial {
  instrucoes: string;
  /** Nome dado pela clínica (vai junto com o texto para o paciente ver o mesmo nome). */
  nome?: string;
  /** opcoes: rótulo de cada opção; numa régua (escala), as 2 pontas [mínimo, máximo]. */
  itens: Record<string, { enunciado: string; opcoes?: string[]; cabecalho?: string }>;
}

const vazio = (): Estado => ({
  profissionais: [], senhas: {}, pacientes: [], questionarios: [], pedidos: [], respostas: [], termo: TERMO_PADRAO, textos: {}, ocultos: [],
});

export const novoId = () => crypto.randomUUID();

export function novoToken(): string {
  const b = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_');
}

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const digitos = (s: string) => s.replace(/\D/g, '');

/** Onde o estado é guardado quando não é o localStorage (ex.: Supabase). */
export interface Armazem {
  gravar(s: Estado): Promise<void>;
}

export class RepositorioLocal implements Repositorio {
  protected s: Estado;
  estadoCorrompido = false;

  constructor(private calcular: Calcular, private validados: Questionario[], private armazem?: Armazem) {
    this.s = vazio();
    const bruto = armazem ? null : localStorage.getItem(CHAVE);
    if (bruto) {
      try {
        const lido = { ...vazio(), ...JSON.parse(bruto) } as Estado;
        const listas = [lido.profissionais, lido.pacientes, lido.questionarios, lido.pedidos, lido.respostas];
        const objetos = [lido.senhas, lido.textos];
        if (!listas.every(Array.isArray) || !objetos.every((o) => o && typeof o === 'object' && !Array.isArray(o)) || typeof lido.termo !== 'string')
          throw new Error('formato inesperado');
        this.s = lido;
      } catch {
        this.estadoCorrompido = true;
      }
    }
  }

  /** Troca o estado inteiro (dados vindos do servidor). */
  carregar(s: Partial<Estado>) {
    this.s = { ...vazio(), ...s };
  }

  protected async gravar() {
    if (this.armazem) return this.armazem.gravar(this.s);
    try {
      localStorage.setItem(CHAVE, JSON.stringify(this.s));
    } catch {
      throw new ErroDados('Não foi possível gravar no navegador (espaço cheio?).');
    }
  }

  // ---------- profissionais ----------
  async listarProfissionais() {
    return [...this.s.profissionais];
  }

  async salvarProfissional(p: NovoProfissional): Promise<Profissional> {
    if (!p.nome.trim()) throw new ErroDados('Informe o nome', 'nome');
    if (!cpfValido(p.cpf)) throw new ErroDados('CPF inválido', 'cpf');
    if (!/^\S+@\S+\.\S+$/.test(p.email)) throw new ErroDados('E-mail inválido', 'email');
    const outros = this.s.profissionais.filter((x) => x.id !== p.id);
    if (outros.some((x) => digitos(x.cpf) === digitos(p.cpf))) throw new ErroDados('CPF já cadastrado', 'cpf');
    if (outros.some((x) => norm(x.email) === norm(p.email))) throw new ErroDados('E-mail já cadastrado', 'email');
    const antigo = this.s.profissionais.find((x) => x.id === p.id);
    if (!antigo && !p.senha) throw new ErroDados('Informe uma senha', 'senha');
    if (p.senha !== undefined && p.senha !== '' && p.senha.length < 6)
      throw new ErroDados('A senha precisa ter pelo menos 6 caracteres', 'senha');
    const { senha, ...dados } = p;
    const salvo: Profissional = { ...dados, email: dados.email.trim(), admin: p.admin ?? antigo?.admin ?? false, id: p.id ?? novoId() };
    if (antigo?.admin && !salvo.admin && this.s.profissionais.filter((x) => x.admin).length === 1)
      throw new ErroDados('A clínica precisa ter pelo menos um administrador', 'admin');
    if (senha) this.s.senhas[salvo.id] = await hashSenha(senha);
    this.s.profissionais = antigo ? this.s.profissionais.map((x) => (x.id === salvo.id ? salvo : x)) : [...this.s.profissionais, salvo];
    await this.gravar();
    return salvo;
  }

  async excluirProfissional(id: string) {
    const p = this.s.profissionais.find((x) => x.id === id);
    if (p?.admin && this.s.profissionais.filter((x) => x.admin).length === 1)
      throw new ErroDados('Não é possível excluir o último administrador');
    this.s.profissionais = this.s.profissionais.filter((x) => x.id !== id);
    delete this.s.senhas[id];
    await this.gravar();
  }

  /** Uso exclusivo da AutenticacaoLocal. */
  conferirSenha = async (email: string, senha: string): Promise<Profissional | null> => {
    const p = this.s.profissionais.find((x) => norm(x.email) === norm(email.trim()));
    if (!p || this.s.senhas[p.id] !== (await hashSenha(senha))) return null;
    return p;
  };

  // ---------- pacientes ----------
  async listarPacientes(busca?: string) {
    const lista = [...this.s.pacientes].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    if (!busca || busca.trim().length < 4) return lista;
    const b = norm(busca.trim());
    const bd = digitos(busca);
    return lista.filter((p) => norm(p.nome).includes(b) || norm(p.email).includes(b) || (bd.length >= 4 && digitos(p.cpf).includes(bd)));
  }

  async salvarPaciente(p: NovoPaciente): Promise<Paciente> {
    if (!p.nome.trim()) throw new ErroDados('Informe o nome', 'nome');
    if (!cpfValido(p.cpf)) throw new ErroDados('CPF inválido', 'cpf');
    if (p.email && !/^\S+@\S+\.\S+$/.test(p.email)) throw new ErroDados('E-mail inválido', 'email');
    if (!p.nascimento) throw new ErroDados('Informe a data de nascimento', 'nascimento');
    if (this.s.pacientes.some((x) => x.id !== p.id && digitos(x.cpf) === digitos(p.cpf)))
      throw new ErroDados('CPF já cadastrado', 'cpf');
    const salvo: Paciente = { ...p, nome: p.nome.trim(), id: p.id ?? novoId() };
    const existe = this.s.pacientes.some((x) => x.id === salvo.id);
    this.s.pacientes = existe ? this.s.pacientes.map((x) => (x.id === salvo.id ? salvo : x)) : [...this.s.pacientes, salvo];
    await this.gravar();
    return salvo;
  }

  async excluirPaciente(id: string) {
    this.s.pacientes = this.s.pacientes.filter((x) => x.id !== id);
    this.s.respostas = this.s.respostas.filter((x) => x.pacienteId !== id);
    this.s.pedidos = this.s.pedidos.filter((x) => x.pacienteId !== id);
    await this.gravar();
  }

  // ---------- questionários ----------
  async listarQuestionarios() {
    return this.todos();
  }

  private todos(): Questionario[] {
    const ocultos = new Set(this.s.ocultos ?? []);
    return [...this.validados.map((q) => this.comTexto(q)), ...this.s.questionarios]
      .map((q) => (ocultos.has(q.id) ? { ...q, oculto: true } : q));
  }

  private comTexto(q: Questionario): Questionario {
    const t = this.s.textos[q.id];
    if (t?.nome) q = { ...q, nome: t.nome };
    if (!t || q.situacao === 'requer_licenca') return q;
    const [v] = q.versoes;
    const itens = v.itens.map((i) => {
      const ti = t.itens[i.id];
      if (!ti) return i;
      // Texto colado de PDF/Word traz quebras de linha e espaços sobrando: numa frase, viram um espaço só.
      const umaLinha = (x?: string) => (x ?? '').replace(/\s+/g, ' ').trim();
      return {
        ...i,
        enunciado: umaLinha(ti.enunciado) || i.enunciado,
        ...(umaLinha(ti.cabecalho) ? { cabecalho: umaLinha(ti.cabecalho) } : {}),
        ...(i.opcoes && ti.opcoes ? { opcoes: i.opcoes.map((o, k) => ({ ...o, rotulo: umaLinha(ti.opcoes![k]) || o.rotulo })) } : {}),
        ...(i.tipo === 'escala' && ti.opcoes
          ? { rotuloMin: umaLinha(ti.opcoes[0]) || i.rotuloMin, rotuloMax: umaLinha(ti.opcoes[1]) || i.rotuloMax } : {}),
      };
    });
    // Pronto só com enunciado e todos os rótulos de opção oficiais (senão o paciente veria "Opção 1").
    const completo = v.itens.every((i) => {
      const ti = t.itens[i.id];
      return !!ti?.enunciado.trim() && (!i.opcoes || i.opcoes.every((_, k) => ti.opcoes?.[k]?.trim()));
    });
    return { ...q, situacao: completo ? 'pronto' : 'requer_texto', versoes: [{ ...v, instrucoes: t.instrucoes || v.instrucoes, itens }] };
  }

  private questionario(id: string): Questionario {
    const q = this.todos().find((x) => x.id === id);
    if (!q) throw new ErroDados('Questionário não encontrado');
    return q;
  }

  /** Texto (já validado) dos itens salvo pela clínica; devolve vazio se não houver. */
  async textoOficial(id: string): Promise<TextoOficial> {
    return this.s.textos[id] ?? { instrucoes: '', itens: {} };
  }

  async salvarTextoOficial(id: string, t: TextoOficial): Promise<Questionario> {
    const q = this.validados.find((x) => x.id === id);
    if (!q || q.versoes.length === 0) throw new ErroDados('Só questionários validados recebem texto oficial');
    for (const i of q.versoes[0].itens) {
      const ti = t.itens[i.id];
      if (ti?.opcoes && i.opcoes && ti.opcoes.length !== i.opcoes.length)
        throw new ErroDados(`O item "${i.id}" precisa de ${i.opcoes.length} opções`);
      if (ti?.opcoes && i.tipo === 'escala' && ti.opcoes.length !== 2)
        throw new ErroDados(`O item "${i.id}" é uma régua: informe só as 2 pontas`);
    }
    const nome = t.nome ?? this.s.textos[id]?.nome;
    this.s.textos[id] = nome ? { ...t, nome } : t;
    await this.gravar();
    return this.comTexto(q);
  }

  async salvarQuestionario(q: Questionario): Promise<Questionario> {
    if (q.validado || this.validados.some((v) => v.id === q.id)) throw new ErroDados('Questionário validado não pode ser editado');
    if (!q.nome.trim()) throw new ErroDados('Informe o nome', 'nome');
    const ultima = q.versoes[q.versoes.length - 1];
    if (!ultima || ultima.itens.length === 0) throw new ErroDados('Inclua pelo menos uma pergunta', 'itens');
    const antigo = this.s.questionarios.find((x) => x.id === q.id);
    let versoes = q.versoes;
    if (antigo) {
      const atual = antigo.versoes[antigo.versoes.length - 1];
      const temRespostas = this.s.respostas.some((r) => r.questionarioId === q.id && r.versao === atual.numero);
      const nova = { ...ultima, criadaEm: new Date().toISOString() };
      versoes = temRespostas
        ? [...antigo.versoes, { ...nova, numero: atual.numero + 1 }]
        : [...antigo.versoes.slice(0, -1), { ...nova, numero: atual.numero }];
    } else {
      versoes = [{ ...ultima, numero: 1, criadaEm: new Date().toISOString() }];
    }
    const salvo: Questionario = { ...q, id: q.id || novoId(), validado: false, versoes };
    this.s.questionarios = antigo ? this.s.questionarios.map((x) => (x.id === salvo.id ? salvo : x)) : [...this.s.questionarios, salvo];
    await this.gravar();
    return salvo;
  }

  async duplicarQuestionario(id: string) {
    const q = this.questionario(id);
    const ultima = q.versoes[q.versoes.length - 1];
    if (!ultima) throw new ErroDados('Este questionário não tem texto para duplicar');
    return this.salvarQuestionario({
      ...structuredClone(q), id: '', codigo: `${q.codigo}-COPIA`, nome: `${q.nome} (cópia)`,
      validado: false, situacao: 'pronto', versoes: [structuredClone(ultima)],
    });
  }

  /** O que mais seria apagado junto com o questionário: respostas (e de quantos pacientes) e links ainda não respondidos. */
  async usoDoQuestionario(id: string) {
    const respostas = this.s.respostas.filter((r) => r.questionarioId === id);
    return {
      respostas: respostas.length,
      pacientes: new Set(respostas.map((r) => r.pacienteId)).size,
      pendentes: this.s.pedidos.filter((p) => p.itens.some((i) => i.questionarioId === id && !i.respostaId)).length,
    };
  }

  /** Muda o nome mostrado. Nos validados e nos que exigem licença o nome fica guardado junto do texto. */
  async renomearQuestionario(id: string, nome: string) {
    const n = nome.trim();
    if (!n) throw new ErroDados('Informe o nome', 'nome');
    const proprio = this.s.questionarios.find((q) => q.id === id);
    if (proprio) proprio.nome = n;
    else if (this.validados.some((v) => v.id === id)) this.s.textos[id] = { ...(this.s.textos[id] ?? { instrucoes: '', itens: {} }), nome: n };
    else throw new ErroDados('Questionário não encontrado');
    await this.gravar();
  }

  /** Tira (ou devolve) o questionário da lista de envio; respostas e links já enviados continuam valendo. */
  async ocultarQuestionario(id: string, oculto: boolean) {
    if (!this.todos().some((q) => q.id === id)) throw new ErroDados('Questionário não encontrado');
    const resto = (this.s.ocultos ?? []).filter((x) => x !== id);
    this.s.ocultos = oculto ? [...resto, id] : resto;
    await this.gravar();
  }

  /** Exclui um questionário da clínica, as respostas dele e a sua entrada nos links (link que fica vazio é apagado). */
  async excluirQuestionario(id: string) {
    if (this.validados.some((v) => v.id === id)) throw new ErroDados('Questionário validado é do sistema e não pode ser excluído');
    if (!this.s.questionarios.some((q) => q.id === id)) throw new ErroDados('Questionário não encontrado');
    this.s.questionarios = this.s.questionarios.filter((q) => q.id !== id);
    this.s.respostas = this.s.respostas.filter((r) => r.questionarioId !== id);
    this.s.pedidos = this.s.pedidos
      .map((p) => ({ ...p, itens: p.itens.filter((i) => i.questionarioId !== id) }))
      .filter((p) => p.itens.length > 0);
    await this.gravar();
  }

  // ---------- pedidos e respostas ----------
  async criarPedido(pacienteId: string, questionarioIds: string[]): Promise<Pedido> {
    if (questionarioIds.length === 0) throw new ErroDados('Escolha pelo menos um questionário');
    const agora = new Date();
    const pedido: Pedido = {
      id: novoId(), token: novoToken(), pacienteId,
      itens: questionarioIds.map((id) => {
        const q = this.questionario(id);
        if (q.situacao !== 'pronto') throw new ErroDados(`${q.nome} não está disponível`);
        return { questionarioId: id, versao: q.versoes[q.versoes.length - 1].numero };
      }),
      criadoEm: agora.toISOString(),
      expiraEm: new Date(agora.getTime() + 7 * DIA).toISOString(),
    };
    this.s.pedidos.push(pedido);
    await this.gravar();
    return pedido;
  }

  async pedidoPorToken(token: string): Promise<{ pedido?: Pedido; estado: EstadoPedido }> {
    const pedido = this.s.pedidos.find((p) => p.token === token);
    if (!pedido) return { estado: 'inexistente' };
    if (pedido.itens.every((i) => i.respostaId)) return { pedido, estado: 'concluido' };
    if (Date.now() > new Date(pedido.expiraEm).getTime()) return { pedido, estado: 'expirado' };
    return { pedido, estado: 'ok' };
  }

  /** aceitarVencido: resposta enviada pelo paciente antes de vencer, que a equipe só processa depois. */
  async responder(token: string, questionarioId: string, r: Respostas, aceitarVencido = false): Promise<Resposta> {
    const { pedido, estado } = await this.pedidoPorToken(token);
    if (!pedido || (estado !== 'ok' && !(estado === 'expirado' && aceitarVencido))) throw new ErroDados('Este link não aceita mais respostas.');
    const item = pedido.itens.find((i) => i.questionarioId === questionarioId);
    if (!item || item.respostaId) throw new ErroDados('Questionário não pertence a este link ou já foi respondido.');
    const q = this.questionario(questionarioId);
    const versao = q.versoes.find((v) => v.numero === item.versao);
    if (!versao) throw new ErroDados('A versão deste questionário não existe mais.');
    const limpas = validarRespostas(versao.itens, r);
    const resposta: Resposta = {
      id: novoId(), pedidoId: pedido.id, pacienteId: pedido.pacienteId, questionarioId, versao: item.versao,
      respostas: limpas, resultado: this.calcular(q, item.versao, limpas), respondidoEm: new Date().toISOString(),
    };
    item.respostaId = resposta.id;
    this.s.respostas.push(resposta);
    await this.gravar();
    return resposta;
  }

  /** Entrada do paciente: CPF (com ou sem pontuação) + data de nascimento ('aaaa-mm-dd'); os dois precisam bater. */
  async pacientePorCpf(cpf: string, nascimento: string): Promise<Paciente | null> {
    const d = digitos(cpf);
    if (d.length !== 11 || !nascimento) return null;
    return this.s.pacientes.find((p) => digitos(p.cpf) === d && p.nascimento === nascimento) ?? null;
  }

  /**
   * Questionários liberados e ainda não respondidos do paciente, em links válidos (não vencidos).
   * O mesmo questionário em mais de um link aparece uma vez, pelo link mais novo.
   */
  async pendentesDoPaciente(pacienteId: string) {
    const agora = Date.now();
    const porQuestionario = new Map<string, { token: string; questionarioId: string; versao: number; expiraEm: string }>();
    for (const p of this.s.pedidos) {
      if (p.pacienteId !== pacienteId || agora > new Date(p.expiraEm).getTime()) continue;
      for (const i of p.itens) {
        if (!i.respostaId) porQuestionario.set(i.questionarioId, { token: p.token, questionarioId: i.questionarioId, versao: i.versao, expiraEm: p.expiraEm });
      }
    }
    return [...porQuestionario.values()];
  }

  async respostasDoPaciente(pacienteId: string) {
    return this.s.respostas.filter((r) => r.pacienteId === pacienteId).sort((a, b) => a.respondidoEm.localeCompare(b.respondidoEm));
  }

  async relatorio(f: FiltroRelatorio) {
    return this.s.respostas
      .filter((r) => {
        const dia = diaLocal(r.respondidoEm);
        if (dia < f.inicio || dia > f.fim) return false;
        if (f.questionarioId && r.questionarioId !== f.questionarioId) return false;
        if (f.pacienteId && r.pacienteId !== f.pacienteId) return false;
        if (f.classificacao) {
          const cs = [r.resultado.classificacao, ...Object.values(r.resultado.classificacoes ?? {})];
          if (!cs.includes(f.classificacao)) return false;
        }
        return true;
      })
      .sort((a, b) => b.respondidoEm.localeCompare(a.respondidoEm));
  }

  // ---------- termo e limpeza ----------
  async termo() {
    return this.s.termo;
  }

  async salvarTermo(t: string) {
    this.s.termo = t.trim() || TERMO_PADRAO;
    await this.gravar();
  }

  async apagarTudo() {
    localStorage.removeItem(CHAVE);
    this.s = vazio();
    this.estadoCorrompido = false;
  }

  /** Usado pelos dados de exemplo para gravar pedidos e respostas com datas passadas. */
  async anexarHistorico(pedidos: Pedido[], respostas: Resposta[]) {
    this.s.pedidos.push(...pedidos);
    this.s.respostas.push(...respostas);
    await this.gravar();
  }
}

/** Confere obrigatórias e faixas de valores; descarta chaves que não são itens. O paciente do link não é confiável. */
export function validarRespostas(itens: Item[], r: Respostas): Respostas {
  const limpas: Respostas = {};
  let pontuaveis = 0;
  itens.forEach((i, k) => {
    let v = r[i.id];
    // Lista: só as linhas com algo escrito; nenhuma linha = em branco.
    if (i.tipo === 'lista' && Array.isArray(v)) {
      const n = i.campos?.length ?? 0;
      if (v.length > 50 || !v.every((l) => Array.isArray(l) && l.length === n && l.every((x) => typeof x === 'string' && x.length <= 500))) {
        throw new ErroDados(`Resposta inválida na pergunta ${k + 1}.`);
      }
      const linhas = (v as string[][]).filter((l) => l.some((x) => x.trim()));
      v = linhas.length ? linhas : null;
    }
    const vazio = v === undefined || v === null || (typeof v === 'string' && !v.trim());
    if (vazio) {
      if (i.obrigatorio) throw new ErroDados(`Pergunta obrigatória sem resposta (${k + 1}).`);
      return;
    }
    const ok =
      i.tipo === 'texto' ? typeof v === 'string'
      : i.tipo === 'lista' ? Array.isArray(v)
      : i.tipo === 'sim_nao' ? v === 0 || v === 1
      : i.tipo === 'escala' ? Number.isInteger(v) && (v as number) >= (i.min ?? 0) && (v as number) <= (i.max ?? 10)
      : i.tipo === 'escolha' ? typeof v === 'number' && (i.opcoes ?? []).some((o) => o.valor === v)
      : Array.isArray(v) && new Set(v as unknown[]).size === v.length && (v as unknown[]).every((x) => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x < (i.regioes?.length ?? 0));
    if (!ok) throw new ErroDados(`Resposta inválida na pergunta ${k + 1}.`);
    limpas[i.id] = v;
    if (!naoPontua(i.tipo)) pontuaveis++;
  });
  if (pontuaveis === 0 && itens.some((i) => !naoPontua(i.tipo))) throw new ErroDados('Responda pelo menos uma pergunta.');
  return limpas;
}

export async function hashSenha(senha: string): Promise<string> {
  // shortcut: SHA-256 sem sal só evita texto puro no navegador; não é segurança real. O Supabase Auth substitui.
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`escalas:${senha}`));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}
