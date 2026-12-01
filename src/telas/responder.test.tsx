import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { Rotas } from '../App';
import { DadosProvider } from '../dados/contexto';
import { RepositorioLocal } from '../dados/local';
import { AutenticacaoLocal } from '../dados/autenticacao';
import { calcular, VALIDADOS, LICENCIADOS } from '../questionarios';
import MapaCorporal from '../componentes/MapaCorporal';
import { REGIOES_FM } from '../questionarios/regioes';
import type { Questionario } from '../dominio/tipos';

const proprio = (): Questionario => ({
  id: '', codigo: 'DOR', nome: 'Dor hoje', descricao: '', referencia: '', validado: false, situacao: 'pronto',
  classificacoesPossiveis: ['Baixo', 'Alto'],
  versoes: [{
    numero: 1, criadaEm: '', instrucoes: 'Responda pensando na última semana.',
    itens: [
      { id: 'a', tipo: 'escolha', enunciado: 'Quanta dor?', obrigatorio: true, subescala: 'T',
        opcoes: [{ rotulo: 'Pouca', valor: 0 }, { rotulo: 'Muita', valor: 3 }] },
      { id: 'b', tipo: 'sim_nao', enunciado: 'Dor à noite?', obrigatorio: true, subescala: 'T' },
      { id: 'c', tipo: 'texto', enunciado: 'Comentários', obrigatorio: false },
    ],
    pontuacao: { tipo: 'configuravel', subescalas: [{ nome: 'T', regra: 'soma', faixas: [{ de: 0, ate: 1, rotulo: 'Baixo' }, { de: 2, ate: 9, rotulo: 'Alto' }] }] },
  }],
});

async function montar() {
  const repo = new RepositorioLocal(calcular, [...VALIDADOS, ...LICENCIADOS]);
  const auth = new AutenticacaoLocal(repo);
  const p = await repo.salvarPaciente({ nome: 'Ana Teste', cpf: '529.982.247-25', email: '', telefone: '', nascimento: '1990-01-01', sexo: 'F', profissionalId: '' });
  const q = await repo.salvarQuestionario(proprio());
  const pedido = await repo.criarPedido(p.id, [q.id]);
  return { repo, auth, p, q, pedido };
}

const abrir = (repo: RepositorioLocal, auth: AutenticacaoLocal, rota: string) =>
  render(
    <DadosProvider repo={repo} auth={auth}>
      <MemoryRouter initialEntries={[rota]}><Rotas /></MemoryRouter>
    </DadosProvider>,
  );

it('link inexistente mostra mensagem', async () => {
  const { repo, auth } = await montar();
  abrir(repo, auth, '/responder/xyz');
  expect(await screen.findByText('Link inválido.')).toBeInTheDocument();
});

it('link expirado mostra mensagem e não deixa responder', async () => {
  const { repo, auth, pedido } = await montar();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.now() + 8 * 864e5);
  abrir(repo, auth, `/responder/${pedido.token}`);
  expect(await screen.findByText(/este link expirou/i)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /continuar/i })).not.toBeInTheDocument();
  vi.useRealTimers();
});

it('sem aceitar o termo a lista não aparece', async () => {
  const user = userEvent.setup();
  const { repo, auth, pedido } = await montar();
  abrir(repo, auth, `/responder/${pedido.token}`);
  expect(await screen.findByText(/LGPD/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /continuar/i })).toBeDisabled();
  await user.click(screen.getByLabelText(/li e aceito/i));
  await user.click(screen.getByRole('button', { name: /continuar/i }));
  expect(await screen.findByRole('button', { name: /responder dor hoje/i })).toBeInTheDocument();
});

async function abrirQuestionario(user: ReturnType<typeof userEvent.setup>, token: string, repo: RepositorioLocal, auth: AutenticacaoLocal, nome: RegExp) {
  abrir(repo, auth, `/responder/${token}`);
  await user.click(await screen.findByLabelText(/li e aceito/i));
  await user.click(screen.getByRole('button', { name: /continuar/i }));
  await user.click(await screen.findByRole('button', { name: nome }));
}

it('mostra introdução, uma pergunta por tela, e só finaliza no fim', async () => {
  const user = userEvent.setup();
  const { repo, auth, pedido, p } = await montar();
  await abrirQuestionario(user, pedido.token, repo, auth, /responder dor hoje/i);
  // introdução
  expect(screen.getByRole('heading', { name: 'Dor hoje' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /começar/i }));
  // tela 1: só a pergunta a
  expect(screen.getByText('Responda pensando na última semana.')).toBeInTheDocument();
  expect(screen.getByText(/Dor à noite/)).not.toBeVisible();
  const proximo = () => screen.getByRole('button', { name: /próximo/i });
  expect(proximo()).toBeDisabled();
  await user.click(screen.getByLabelText('Muita'));
  await user.click(proximo());
  // tela 2: b; anterior volta e mantém a resposta
  expect(screen.getByText(/Dor à noite/)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /anterior/i }));
  expect(screen.getByLabelText('Muita')).toBeChecked();
  await user.click(proximo());
  expect(proximo()).toBeDisabled();
  await user.click(screen.getByLabelText('Sim'));
  await user.click(proximo());
  // tela 3: texto opcional, última → Finalizar
  expect(screen.queryByRole('button', { name: /próximo/i })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /finalizar/i }));
  expect(await screen.findByText(/obrigado/i)).toBeInTheDocument();
  const [resp] = await repo.respostasDoPaciente(p.id);
  expect(resp.resultado.classificacao).toBe('Alto');
  expect(resp.respostas).toEqual({ a: 3, b: 1 });
});

it('agrupa itens da mesma seção na mesma tela e usa régua para escala', async () => {
  const user = userEvent.setup();
  const repo = new RepositorioLocal(calcular, [...VALIDADOS, ...LICENCIADOS]);
  const auth = new AutenticacaoLocal(repo);
  const p = await repo.salvarPaciente({ nome: 'Bia Teste', cpf: '529.982.247-25', email: '', telefone: '', nascimento: '1990-01-01', sexo: 'F', profissionalId: '' });
  const base = proprio();
  base.nome = 'Agrupado';
  base.versoes[0].itens = [
    { id: 'x', tipo: 'sim_nao', enunciado: 'Formiga?', obrigatorio: true, subescala: 'T', secao: 'Sensações' },
    { id: 'y', tipo: 'sim_nao', enunciado: 'Queimação?', obrigatorio: true, subescala: 'T', secao: 'Sensações' },
    { id: 'z', tipo: 'escala', enunciado: 'Intensidade', min: 0, max: 10, rotuloMin: 'sem dor', rotuloMax: 'pior dor', obrigatorio: true, subescala: 'T' },
  ];
  const q = await repo.salvarQuestionario(base);
  const pedido = await repo.criarPedido(p.id, [q.id]);
  await abrirQuestionario(user, pedido.token, repo, auth, /responder agrupado/i);
  await user.click(screen.getByRole('button', { name: /começar/i }));
  expect(screen.getByText(/Formiga/)).toBeInTheDocument();
  expect(screen.getByText(/Queimação/)).toBeInTheDocument();
  expect(screen.getByText('Sensações')).toBeInTheDocument();
  const [sim1, sim2] = screen.getAllByLabelText('Sim');
  await user.click(sim1);
  expect(screen.getByRole('button', { name: /próximo/i })).toBeDisabled();
  await user.click(sim2);
  await user.click(screen.getByRole('button', { name: /próximo/i }));
  const finalizar = screen.getByRole('button', { name: /finalizar/i });
  expect(finalizar).toBeDisabled(); // régua ainda não tocada
  fireEvent.change(screen.getByRole('slider'), { target: { value: '7' } });
  expect(finalizar).toBeEnabled();
  await user.click(finalizar);
  expect(await screen.findByText(/obrigado/i)).toBeInTheDocument();
  const [resp] = await repo.respostasDoPaciente(p.id);
  expect(resp.respostas).toEqual({ x: 1, y: 1, z: 7 });
});

it('área do paciente redireciona a partir do link colado', async () => {
  const user = userEvent.setup();
  const { repo, auth, pedido } = await montar();
  abrir(repo, auth, '/area-paciente');
  await user.type(await screen.findByLabelText(/link ou código/i), `http://qualquer/responder/${pedido.token}`);
  await user.click(screen.getByRole('button', { name: /abrir/i }));
  expect(await screen.findByLabelText(/li e aceito/i)).toBeInTheDocument();
});

describe('MapaCorporal', () => {
  it('clicar em 2 regiões envia os 2 índices; clicar de novo desmarca', () => {
    const onChange = vi.fn();
    const { rerender } = render(<MapaCorporal regioes={REGIOES_FM} valor={[]} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ombro direito' }));
    expect(onChange).toHaveBeenLastCalledWith([3]);
    rerender(<MapaCorporal regioes={REGIOES_FM} valor={[3]} onChange={onChange} />);
    expect(screen.getByRole('button', { name: 'Ombro direito' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Pescoço' }));
    expect(onChange).toHaveBeenLastCalledWith([3, 14]);
    fireEvent.click(screen.getByRole('button', { name: 'Ombro direito' }));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });
  it('responde ao teclado (Enter e Espaço)', () => {
    const onChange = vi.fn();
    render(<MapaCorporal regioes={REGIOES_FM} valor={[]} onChange={onChange} />);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Tórax' }), { key: 'Enter' });
    expect(onChange).toHaveBeenLastCalledWith([15]);
  });
  it('todas as 19 regiões são clicáveis', () => {
    render(<MapaCorporal regioes={REGIOES_FM} valor={[]} onChange={() => {}} />);
    for (const r of REGIOES_FM) expect(screen.getByRole('button', { name: r })).toBeInTheDocument();
  });
});

describe('painel do paciente (CPF + data de nascimento)', () => {
  beforeEach(() => sessionStorage.clear());
  async function entrar(user: ReturnType<typeof userEvent.setup>, cpf: string, nascimento: string) {
    await user.type(await screen.findByLabelText(/^cpf/i), cpf);
    await user.type(screen.getByLabelText(/data de nascimento/i), nascimento);
    await user.click(screen.getByLabelText(/li e aceito/i));
    await user.click(screen.getByRole('button', { name: /^entrar/i }));
  }

  it('entra, vê os questionários liberados, responde e volta ao painel', async () => {
    const user = userEvent.setup();
    const { repo, auth, p } = await montar();
    abrir(repo, auth, '/area-paciente');
    await entrar(user, '52998224725', '01011990');
    expect(await screen.findByText(/olá, ana!/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /responder dor hoje/i }));
    await user.click(screen.getByRole('button', { name: /começar/i }));
    await user.click(screen.getByLabelText('Muita'));
    await user.click(screen.getByRole('button', { name: /próximo/i }));
    await user.click(screen.getByLabelText('Sim'));
    await user.click(screen.getByRole('button', { name: /próximo/i }));
    await user.click(screen.getByRole('button', { name: /finalizar/i }));
    expect(await screen.findByText(/respostas enviadas/i)).toBeInTheDocument();
    expect(screen.getByText(/nenhum questionário pendente/i)).toBeInTheDocument();
    expect(await repo.respostasDoPaciente(p.id)).toHaveLength(1);
  });

  it('data de nascimento errada não entra', async () => {
    const user = userEvent.setup();
    const { repo, auth } = await montar();
    abrir(repo, auth, '/area-paciente');
    await entrar(user, '529.982.247-25', '02011990');
    expect(await screen.findByText(/cpf ou data de nascimento não conferem/i)).toBeInTheDocument();
    expect(screen.queryByText(/olá/i)).not.toBeInTheDocument();
  });

  it('sem aceitar o termo, Entrar fica desabilitado', async () => {
    const user = userEvent.setup();
    const { repo, auth } = await montar();
    abrir(repo, auth, '/area-paciente');
    await user.type(await screen.findByLabelText(/^cpf/i), '52998224725');
    await user.type(screen.getByLabelText(/data de nascimento/i), '01011990');
    expect(screen.getByLabelText(/data de nascimento/i)).toHaveValue('01/01/1990');
    expect(screen.getByRole('button', { name: /^entrar/i })).toBeDisabled();
  });
});
