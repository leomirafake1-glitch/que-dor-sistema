import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { DadosProvider } from '../dados/contexto';
import { RepositorioLocal } from '../dados/local';
import { AutenticacaoLocal } from '../dados/autenticacao';
import { calcular, VALIDADOS, LICENCIADOS, porCodigo } from '../questionarios';
import PacienteResultados from './PacienteResultados';

async function preparar() {
  const repo = new RepositorioLocal(calcular, [...VALIDADOS, ...LICENCIADOS]);
  const auth = new AutenticacaoLocal(repo);
  for (const c of ['ODI', 'DN4']) {
    const q = porCodigo(c);
    await repo.salvarTextoOficial(q.id, { instrucoes: '', itens: Object.fromEntries(q.versoes[0].itens.map((i, k) => [i.id, { enunciado: `${c} pergunta ${k + 1}`, ...(i.opcoes ? { opcoes: i.opcoes.map((_, j) => `resposta ${j}`) } : {}) }])) });
  }
  const p = await repo.salvarPaciente({ nome: 'Ana Teste', cpf: '529.982.247-25', email: '', telefone: '', nascimento: '1990-01-01', sexo: 'F', profissionalId: '' });
  const odi = porCodigo('ODI');
  const todos = (v: number) => Object.fromEntries(odi.versoes[0].itens.map((i) => [i.id, v]));
  const p1 = await repo.criarPedido(p.id, [odi.id]);
  await repo.responder(p1.token, odi.id, todos(1)); // 20% mínima
  const p2 = await repo.criarPedido(p.id, [odi.id, porCodigo('DN4').id]);
  await repo.responder(p2.token, odi.id, todos(3)); // 60% intensa
  await repo.responder(p2.token, porCodigo('DN4').id, Object.fromEntries(porCodigo('DN4').versoes[0].itens.map((i, k) => [i.id, k < 5 ? 1 : 0])));
  render(
    <DadosProvider repo={repo} auth={auth}>
      <MemoryRouter><PacienteResultados paciente={p} /></MemoryRouter>
    </DadosProvider>,
  );
}

it('resumo mostra um cartão por questionário com a classificação mais recente e evolução', async () => {
  await preparar();
  const cartao = await screen.findByRole('region', { name: /oswestry/i });
  expect(within(cartao).getByText('Incapacidade intensa')).toBeInTheDocument();
  expect(within(cartao).queryByText('Incapacidade mínima')).not.toBeInTheDocument();
  expect(within(cartao).getByText(/evolução/i)).toBeInTheDocument();
  const dn4 = screen.getByRole('region', { name: /dn4/i });
  expect(within(dn4).getByText('Dor neuropática')).toBeInTheDocument();
  expect(within(dn4).queryByText(/evolução/i)).not.toBeInTheDocument();
});

it('aba do questionário lista as respostas e abre o detalhe com versão e enunciados', async () => {
  const user = userEvent.setup();
  await preparar();
  await user.click(await screen.findByRole('tab', { name: 'ODI' }));
  const linhas = screen.getAllByRole('button', { name: /abrir resposta/i });
  expect(linhas).toHaveLength(2);
  await user.click(linhas[0]);
  expect(await screen.findByText(/versão 1/i)).toBeInTheDocument();
  expect(screen.getByText('ODI pergunta 1')).toBeInTheDocument();
});

it('aba Todos tem um título por questionário respondido e botão imprimir', async () => {
  const user = userEvent.setup();
  await preparar();
  await user.click(await screen.findByRole('tab', { name: 'Todos' }));
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(
    expect.arrayContaining([expect.stringMatching(/oswestry/i), expect.stringMatching(/dn4/i)]),
  );
  expect(screen.getByRole('button', { name: /imprimir/i })).toBeInTheDocument();
});

it('paciente sem respostas mostra aviso', async () => {
  const repo = new RepositorioLocal(calcular, VALIDADOS);
  const auth = new AutenticacaoLocal(repo);
  const p = await repo.salvarPaciente({ nome: 'Bia', cpf: '529.982.247-25', email: '', telefone: '', nascimento: '1990-01-01', sexo: 'F', profissionalId: '' });
  render(<DadosProvider repo={repo} auth={auth}><MemoryRouter><PacienteResultados paciente={p} /></MemoryRouter></DadosProvider>);
  expect(await screen.findByText(/ainda não respondeu/i)).toBeInTheDocument();
});
