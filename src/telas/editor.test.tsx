import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { Rotas } from '../App';
import { DadosProvider } from '../dados/contexto';
import { RepositorioLocal } from '../dados/local';
import { AutenticacaoLocal } from '../dados/autenticacao';
import { calcular, VALIDADOS, LICENCIADOS, porCodigo } from '../questionarios';
import { PROPRIO_EXEMPLO } from '../dados/exemplo';

const ADMIN = { nome: 'Admin Teste', cpf: '529.982.247-25', email: 'admin@exemplo.com', telefone: '', cep: '', endereco: '', cidade: '', uf: '', conselho: '' };

async function montar(rota: string, antes?: (repo: RepositorioLocal) => Promise<unknown>) {
  const repo = new RepositorioLocal(calcular, [...VALIDADOS, ...LICENCIADOS]);
  const auth = new AutenticacaoLocal(repo);
  await auth.criarAdmin(ADMIN, 'senha123');
  await antes?.(repo);
  render(
    <DadosProvider repo={repo} auth={auth}>
      <MemoryRouter initialEntries={[rota]}><Rotas /></MemoryRouter>
    </DadosProvider>,
  );
  return { repo, auth };
}

type U = ReturnType<typeof userEvent.setup>;

async function criarQuestionario(user: U) {
  await user.type(await screen.findByLabelText(/^nome do questionário/i), 'Dor rápida');
  for (const n of [1, 2]) {
    if (n === 2) await user.click(screen.getByRole('button', { name: /adicionar pergunta/i }));
    const p = screen.getByRole('group', { name: `Pergunta ${n}` });
    await user.type(within(p).getByLabelText(/enunciado/i), `Pergunta ${n}?`);
    const max = within(p).getByLabelText(/^máximo$/i);
    await user.clear(max);
    await user.type(max, '3');
  }
  const total = screen.getByRole('group', { name: 'Subescala Total' });
  for (const [de, ate, rot] of [['0', '2', 'Baixo'], ['3', '6', 'Alto']]) {
    await user.click(within(total).getByRole('button', { name: /adicionar faixa/i }));
    const linhas = within(total).getAllByRole('group', { name: /faixa/i });
    const l = linhas[linhas.length - 1];
    await user.type(within(l).getByLabelText(/^de$/i), de);
    await user.type(within(l).getByLabelText(/^até$/i), ate);
    await user.type(within(l).getByLabelText(/rótulo/i), rot);
  }
  await user.click(screen.getByRole('button', { name: /^salvar$/i }));
}

it('criar questionário próprio o deixa disponível para envio, com pontuação', async () => {
  const user = userEvent.setup();
  const { repo } = await montar('/questionarios/novo');
  await criarQuestionario(user);
  expect(await screen.findByText(/salvo como versão 1/i)).toBeInTheDocument();
  const q = (await repo.listarQuestionarios()).find((x) => x.nome === 'Dor rápida')!;
  expect(q.situacao).toBe('pronto');
  expect(q.classificacoesPossiveis).toEqual(['Baixo', 'Alto']);
  expect(calcular(q, 1, { [q.versoes[0].itens[0].id]: 2, [q.versoes[0].itens[1].id]: 2 }).classificacao).toBe('Alto');
});

it('editar depois de uma resposta salva como versão 2', async () => {
  const user = userEvent.setup();
  const { repo } = await montar('/questionarios/novo');
  await criarQuestionario(user);
  await screen.findByText(/salvo como versão 1/i);
  const q = (await repo.listarQuestionarios()).find((x) => x.nome === 'Dor rápida')!;
  const p = await repo.salvarPaciente({ nome: 'Ana', cpf: '153.509.460-56', email: '', telefone: '', nascimento: '1990-01-01', sexo: 'F', profissionalId: '' });
  const ped = await repo.criarPedido(p.id, [q.id]);
  await repo.responder(ped.token, q.id, { [q.versoes[0].itens[0].id]: 1, [q.versoes[0].itens[1].id]: 1 });
  const p1 = screen.getByRole('group', { name: 'Pergunta 1' });
  await user.type(within(p1).getByLabelText(/enunciado/i), ' (editada)');
  await user.click(screen.getByRole('button', { name: /^salvar$/i }));
  expect(await screen.findByText(/salvo como versão 2/i)).toBeInTheDocument();
});

it('lista mostra validados sem botão editar e licenciados como requer licença', async () => {
  await montar('/questionarios');
  const odi = await screen.findByRole('region', { name: /oswestry/i });
  expect(within(odi).queryByRole('button', { name: /^editar/i })).not.toBeInTheDocument();
  expect(within(odi).getByRole('button', { name: /texto oficial/i })).toBeInTheDocument();
  expect(within(odi).getByRole('button', { name: /duplicar/i })).toBeInTheDocument();
  expect(within(odi).getByText(/registre-se no ePROVIDE/i)).toBeInTheDocument();
  const had = screen.getByRole('region', { name: /HAD/ });
  expect(within(had).getByText(/requer licença/i)).toBeInTheDocument();
  expect(within(had).getByText(/GL Assessment/)).toBeInTheDocument();
});

it('alterna entre cartões e barras e lembra a escolha', async () => {
  const user = userEvent.setup();
  localStorage.removeItem('quedor:visao-questionarios');
  await montar('/questionarios');
  await screen.findByRole('region', { name: /oswestry/i });
  expect(screen.queryByRole('list', { name: 'Validados' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Ver em barras' }));
  const lista = screen.getByRole('list', { name: 'Validados' });
  const odi = within(lista).getByRole('listitem', { name: /oswestry/i });
  expect(within(odi).getByRole('button', { name: /texto oficial/i })).toBeInTheDocument();
  expect(within(odi).getByText(/falta o texto oficial|pronto/i)).toBeInTheDocument();
  expect(localStorage.getItem('quedor:visao-questionarios')).toBe('barras');
  await user.click(screen.getByRole('button', { name: 'Ver em cartões' }));
  expect(screen.queryByRole('list', { name: 'Validados' })).not.toBeInTheDocument();
});

it('texto oficial completo deixa o validado pronto', async () => {
  const user = userEvent.setup();
  const { repo } = await montar(`/questionarios/${porCodigo('DN4').id}/texto`);
  const campos = await screen.findAllByLabelText(/^enunciado/i);
  expect(campos).toHaveLength(10);
  for (const [k, c] of campos.entries()) { await user.click(c); await user.paste(`Sintoma ${k + 1}`); }
  await user.click(screen.getByRole('button', { name: /salvar texto/i }));
  expect(await screen.findByText(/pronto para envio/i)).toBeInTheDocument();
  expect((await repo.listarQuestionarios()).find((q) => q.codigo === 'DN4')!.situacao).toBe('pronto');
});

it('não deixa excluir o último administrador', async () => {
  const user = userEvent.setup();
  await montar('/equipe');
  await user.click(await screen.findByRole('button', { name: /excluir admin teste/i }));
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /^excluir$/i }));
  expect(await screen.findByText(/não é possível excluir/i)).toBeInTheDocument();
});

it('cadastra profissional na equipe', async () => {
  const user = userEvent.setup();
  const { repo } = await montar('/equipe');
  await user.click(await screen.findByRole('button', { name: /cadastrar novo profissional/i }));
  await user.type(screen.getByLabelText(/^nome/i), 'Carla Souza');
  await user.type(screen.getByLabelText(/cpf/i), '15350946056');
  await user.type(screen.getByLabelText(/e-mail/i), 'carla@exemplo.com');
  await user.type(screen.getByLabelText(/conselho/i), 'CREFITO 12345');
  await user.type(screen.getByLabelText(/^senha/i), 'segredo1');
  await user.click(screen.getByRole('button', { name: /^salvar$/i }));
  await waitFor(async () => expect((await repo.listarProfissionais()).map((p) => p.nome)).toContain('Carla Souza'));
  expect(await screen.findByRole('cell', { name: 'Carla Souza' })).toBeInTheDocument();
});

it('configurações altera o termo de consentimento', async () => {
  const user = userEvent.setup();
  const { repo } = await montar('/configuracoes');
  const termo = await screen.findByLabelText(/termo de consentimento/i);
  await user.clear(termo);
  await user.type(termo, 'Meu termo');
  await user.click(screen.getByRole('button', { name: /salvar termo/i }));
  await waitFor(async () => expect(await repo.termo()).toBe('Meu termo'));
});

it('excluir questionário da clínica: confirma mostrando o que vai junto e some da lista', async () => {
  const user = userEvent.setup();
  let id = '';
  const { repo } = await montar('/questionarios', async (r) => {
    const q = await r.salvarQuestionario({ ...structuredClone(PROPRIO_EXEMPLO), nome: 'Meu teste' });
    id = q.id;
    const p = await r.salvarPaciente({ nome: 'Ana Teste', cpf: '529.982.247-25', email: '', telefone: '', nascimento: '1990-01-01', sexo: 'F', profissionalId: '' });
    await r.criarPedido(p.id, [q.id]);
  });
  const cartao = await screen.findByRole('region', { name: 'Meu teste' });
  expect(within(screen.getByRole('region', { name: /oswestry/i })).queryByRole('button', { name: /excluir/i })).not.toBeInTheDocument();
  await user.click(within(cartao).getByRole('button', { name: /excluir/i }));
  const dialogo = await screen.findByRole('dialog');
  expect(within(dialogo).getByText(/1 link ainda não respondido/i)).toBeInTheDocument();
  await user.click(within(dialogo).getByRole('button', { name: /excluir/i }));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Meu teste' })).not.toBeInTheDocument());
  expect((await repo.listarQuestionarios()).some((q) => q.id === id)).toBe(false);
});
