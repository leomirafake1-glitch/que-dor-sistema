import { RepositorioLocal, ErroDados, CHAVE } from './local';
import { calcularConfiguravel } from '../dominio/pontuacao';
import type { Questionario, Pontuacao } from '../dominio/tipos';

const calc = (q: Questionario, versao: number, r: Record<string, any>) => {
  const v = q.versoes.find((x) => x.numero === versao)!;
  return calcularConfiguravel(v.itens, v.pontuacao as Extract<Pontuacao, { tipo: 'configuravel' }>, r);
};

const qClinica = (): Questionario => ({
  id: '', codigo: 'TESTE', nome: 'Teste', descricao: '', referencia: '', validado: false, situacao: 'pronto',
  classificacoesPossiveis: ['Baixo', 'Alto'],
  versoes: [{
    numero: 1, criadaEm: '', instrucoes: '',
    itens: [{ id: 'a', tipo: 'escala', enunciado: 'A', min: 0, max: 3, obrigatorio: true, subescala: 'T' }],
    pontuacao: { tipo: 'configuravel', subescalas: [{ nome: 'T', regra: 'soma', faixas: [{ de: 0, ate: 1, rotulo: 'Baixo' }, { de: 2, ate: 3, rotulo: 'Alto' }] }] },
  }],
});

const validado: Questionario = { ...qClinica(), id: 'val', codigo: 'VAL', validado: true };

const paciente = { nome: 'Ana Teste', cpf: '529.982.247-25', email: 'ana@exemplo.com', telefone: '(67) 99999-0000',
  nascimento: '1990-01-01', sexo: 'F' as const, profissionalId: 'p1' };

let repo: RepositorioLocal;
beforeEach(() => { repo = new RepositorioLocal(calc, [validado]); });
afterEach(() => vi.useRealTimers());

describe('pacientes', () => {
  it('recusa CPF inválido no campo cpf', async () => {
    await expect(repo.salvarPaciente({ ...paciente, cpf: '111.111.111-11' })).rejects.toMatchObject({ campo: 'cpf', message: 'CPF inválido' });
    expect(await repo.listarPacientes()).toHaveLength(0);
  });
  it('recusa CPF repetido', async () => {
    await repo.salvarPaciente(paciente);
    await expect(repo.salvarPaciente({ ...paciente, nome: 'Outra' })).rejects.toMatchObject({ campo: 'cpf', message: 'CPF já cadastrado' });
  });
  it('permite editar o próprio paciente sem acusar CPF repetido', async () => {
    const p = await repo.salvarPaciente(paciente);
    await repo.salvarPaciente({ ...p, nome: 'Ana Editada' });
    expect((await repo.listarPacientes())[0].nome).toBe('Ana Editada');
  });
  it('busca com menos de 4 caracteres devolve todos', async () => {
    await repo.salvarPaciente(paciente);
    await repo.salvarPaciente({ ...paciente, nome: 'Bruno', cpf: '153.509.460-56', email: 'b@x.com' });
    expect(await repo.listarPacientes('abc')).toHaveLength(2);
    expect(await repo.listarPacientes('brun')).toHaveLength(1);
  });
});

describe('pedidos e respostas', () => {
  it('pedido grava a versão atual e expira em 7 dias', async () => {
    const p = await repo.salvarPaciente(paciente);
    const q = await repo.salvarQuestionario(qClinica());
    const pedido = await repo.criarPedido(p.id, [q.id]);
    expect(pedido.itens[0].versao).toBe(1);
    expect(new Date(pedido.expiraEm).getTime() - new Date(pedido.criadoEm).getTime()).toBe(7 * 864e5);
    expect(pedido.token).toHaveLength(32);
  });

  it('estado do token: ok, expirado, concluido, inexistente', async () => {
    const p = await repo.salvarPaciente(paciente);
    const q = await repo.salvarQuestionario(qClinica());
    const pedido = await repo.criarPedido(p.id, [q.id]);
    expect((await repo.pedidoPorToken(pedido.token)).estado).toBe('ok');
    expect((await repo.pedidoPorToken('nao-existe')).estado).toBe('inexistente');

    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 8 * 864e5);
    expect((await repo.pedidoPorToken(pedido.token)).estado).toBe('expirado');
    await expect(repo.responder(pedido.token, q.id, { a: 1 })).rejects.toBeInstanceOf(ErroDados);
    // resposta enviada antes de vencer e processada depois pela equipe (fila do Supabase)
    const outro = await repo.criarPedido(p.id, [q.id]);
    vi.setSystemTime(Date.now() + 8 * 864e5);
    expect((await repo.responder(outro.token, q.id, { a: 1 }, true)).questionarioId).toBe(q.id);
    vi.useRealTimers();

    const r = await repo.responder(pedido.token, q.id, { a: 3 });
    expect(r.resultado.classificacao).toBe('Alto');
    expect((await repo.pedidoPorToken(pedido.token)).estado).toBe('concluido');
    await expect(repo.responder(pedido.token, q.id, { a: 1 })).rejects.toBeInstanceOf(ErroDados);
  });
});

describe('questionários', () => {
  it('lista validados de código e os da clínica', async () => {
    await repo.salvarQuestionario(qClinica());
    const todos = await repo.listarQuestionarios();
    expect(todos.map((q) => q.codigo)).toEqual(['VAL', 'TESTE']);
  });

  it('editar com resposta na v1 cria a v2 e a resposta antiga mantém v1', async () => {
    const p = await repo.salvarPaciente(paciente);
    const q = await repo.salvarQuestionario(qClinica());
    const pedido = await repo.criarPedido(p.id, [q.id]);
    await repo.responder(pedido.token, q.id, { a: 1 });
    const editado = await repo.salvarQuestionario({ ...q, nome: 'Teste editado' });
    expect(editado.versoes).toHaveLength(2);
    expect((await repo.respostasDoPaciente(p.id))[0].versao).toBe(1);
  });

  it('editar sem respostas não cria versão nova', async () => {
    const q = await repo.salvarQuestionario(qClinica());
    expect((await repo.salvarQuestionario({ ...q, nome: 'X' })).versoes).toHaveLength(1);
  });

  it('validado não pode ser editado', async () => {
    await expect(repo.salvarQuestionario(validado)).rejects.toThrow('Questionário validado não pode ser editado');
  });

  it('duplicar validado cria cópia editável da clínica', async () => {
    const copia = await repo.duplicarQuestionario('val');
    expect(copia.validado).toBe(false);
    expect(copia.nome).toBe('Teste (cópia)');
    expect(copia.versoes).toHaveLength(1);
  });
});

describe('relatório', () => {
  it('filtra por período, questionário, paciente e classificação', async () => {
    const p = await repo.salvarPaciente(paciente);
    const q = await repo.salvarQuestionario(qClinica());
    const p1 = await repo.criarPedido(p.id, [q.id]);
    await repo.responder(p1.token, q.id, { a: 3 });
    const p2 = await repo.criarPedido(p.id, [q.id]);
    await repo.responder(p2.token, q.id, { a: 0 });
    const hoje = new Date().toLocaleDateString('sv-SE');
    expect(await repo.relatorio({ inicio: hoje, fim: hoje })).toHaveLength(2);
    expect(await repo.relatorio({ inicio: hoje, fim: hoje, questionarioId: q.id, classificacao: 'Alto' })).toHaveLength(1);
    expect(await repo.relatorio({ inicio: '2000-01-01', fim: '2000-01-02' })).toHaveLength(0);
    expect(await repo.relatorio({ inicio: hoje, fim: hoje, pacienteId: 'outro' })).toHaveLength(0);
  });
});

describe('armazenamento', () => {
  it('não quebra com dados corrompidos', () => {
    localStorage.setItem(CHAVE, '{quebrado');
    const r = new RepositorioLocal(calc, []);
    expect(r.estadoCorrompido).toBe(true);
  });
  it('persiste entre instâncias e apagarTudo limpa', async () => {
    await repo.salvarPaciente(paciente);
    expect(await new RepositorioLocal(calc, []).listarPacientes()).toHaveLength(1);
    await repo.apagarTudo();
    expect(await new RepositorioLocal(calc, []).listarPacientes()).toHaveLength(0);
  });
  it('termo tem texto padrão e pode ser alterado', async () => {
    expect(await repo.termo()).toMatch(/LGPD/);
    await repo.salvarTermo('Novo termo');
    expect(await repo.termo()).toBe('Novo termo');
  });
});

describe('validação no registro da resposta', () => {
  const preparar = async (q = qClinica()) => {
    const p = await repo.salvarPaciente(paciente);
    const salvo = await repo.salvarQuestionario(q);
    return { salvo, pedido: await repo.criarPedido(p.id, [salvo.id]) };
  };
  it('recusa item obrigatório em branco', async () => {
    const { salvo, pedido } = await preparar();
    await expect(repo.responder(pedido.token, salvo.id, {})).rejects.toThrow(/obrigatória/i);
  });
  it('recusa valor fora da escala', async () => {
    const { salvo, pedido } = await preparar();
    await expect(repo.responder(pedido.token, salvo.id, { a: 7 })).rejects.toThrow(/inválid/i);
  });
  it('recusa resposta sem nenhuma pergunta pontuável respondida', async () => {
    const q = qClinica();
    q.versoes[0].itens[0].obrigatorio = false;
    const { salvo, pedido } = await preparar(q);
    await expect(repo.responder(pedido.token, salvo.id, {})).rejects.toThrow(/pelo menos uma/i);
  });
});

it('JSON com formato inesperado também é tratado como corrompido', () => {
  localStorage.setItem(CHAVE, '{"pacientes":3}');
  expect(new RepositorioLocal(calc, []).estadoCorrompido).toBe(true);
});

describe('excluir questionário', () => {
  it('conta o uso e, ao excluir, leva junto as respostas e tira dos links (link vazio some)', async () => {
    const p = await repo.salvarPaciente(paciente);
    const q = await repo.salvarQuestionario(qClinica());
    const outro = await repo.salvarQuestionario({ ...qClinica(), codigo: 'OUTRO', nome: 'Outro' });
    const respondido = await repo.criarPedido(p.id, [q.id]);
    await repo.responder(respondido.token, q.id, { a: 1 });
    const misto = await repo.criarPedido(p.id, [q.id, outro.id]);
    const so = await repo.criarPedido(p.id, [q.id]);
    expect(await repo.usoDoQuestionario(q.id)).toEqual({ respostas: 1, pacientes: 1, pendentes: 2 });

    await repo.excluirQuestionario(q.id);
    expect((await repo.listarQuestionarios()).map((x) => x.codigo)).toEqual(['VAL', 'OUTRO']);
    expect(await repo.respostasDoPaciente(p.id)).toEqual([]);
    expect((await repo.pedidoPorToken(misto.token)).pedido?.itens.map((i) => i.questionarioId)).toEqual([outro.id]);
    expect((await repo.pedidoPorToken(so.token)).estado).toBe('inexistente');
    expect((await repo.pedidoPorToken(respondido.token)).estado).toBe('inexistente');
  });

  it('validado não pode ser excluído', async () => {
    await expect(repo.excluirQuestionario('val')).rejects.toThrow(/validado/);
  });
});

describe('painel do paciente (entrada por CPF)', () => {
  it('entra com CPF (com ou sem pontuação) + data de nascimento; qualquer um errado dá null', async () => {
    const p = await repo.salvarPaciente(paciente);
    expect((await repo.pacientePorCpf('52998224725', '1990-01-01'))?.id).toBe(p.id);
    expect((await repo.pacientePorCpf(' 529.982.247-25 ', '1990-01-01'))?.id).toBe(p.id);
    expect(await repo.pacientePorCpf('529.982.247-25', '1990-01-02')).toBeNull();
    expect(await repo.pacientePorCpf('529.982.247-25', '')).toBeNull();
    expect(await repo.pacientePorCpf('111.444.777-35', '1990-01-01')).toBeNull();
    expect(await repo.pacientePorCpf('123', '1990-01-01')).toBeNull();
  });

  it('pendências: só links válidos, sem os já respondidos, sem repetir o mesmo questionário', async () => {
    const p = await repo.salvarPaciente(paciente);
    const q = await repo.salvarQuestionario(qClinica());
    const outro = await repo.salvarQuestionario({ ...qClinica(), codigo: 'OUTRO', nome: 'Outro' });
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() - 10 * 864e5);
    await repo.criarPedido(p.id, [outro.id]); // vencido
    vi.useRealTimers();
    const antigo = await repo.criarPedido(p.id, [q.id]);
    const novo = await repo.criarPedido(p.id, [q.id, outro.id]);
    const respondido = await repo.criarPedido(p.id, [q.id]);
    await repo.responder(respondido.token, q.id, { a: 1 });

    const pend = await repo.pendentesDoPaciente(p.id);
    expect(pend.map((x) => x.questionarioId).sort()).toEqual([q.id, outro.id].sort());
    expect(pend.every((x) => [antigo.token, novo.token].includes(x.token))).toBe(true);
    expect(pend.find((x) => x.questionarioId === outro.id)?.token).toBe(novo.token);
  });
});
