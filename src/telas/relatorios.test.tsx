import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { Rotas } from '../App';
import { DadosProvider } from '../dados/contexto';
import { RepositorioLocal } from '../dados/local';
import { AutenticacaoLocal } from '../dados/autenticacao';
import { calcular, VALIDADOS, LICENCIADOS, porCodigo } from '../questionarios';

const ADMIN = { nome: 'Admin Teste', cpf: '529.982.247-25', email: 'admin@exemplo.com', telefone: '', cep: '', endereco: '', cidade: '', uf: '', conselho: '' };

async function montar() {
  const repo = new RepositorioLocal(calcular, [...VALIDADOS, ...LICENCIADOS]);
  const auth = new AutenticacaoLocal(repo);
  await auth.criarAdmin(ADMIN, 'senha123');
  const odi = porCodigo('ODI');
  await repo.salvarTextoOficial(odi.id, { instrucoes: '', itens: Object.fromEntries(odi.versoes[0].itens.map((i) => [i.id, { enunciado: i.id, opcoes: i.opcoes!.map((_, j) => `resposta ${j}`) }])) });
  const todos = (v: number) => Object.fromEntries(odi.versoes[0].itens.map((i) => [i.id, v]));
  const ana = await repo.salvarPaciente({ nome: 'Ana Teste', cpf: '529.982.247-25', email: '', telefone: '', nascimento: '1990-01-01', sexo: 'F', profissionalId: '' });
  const bruno = await repo.salvarPaciente({ nome: 'Bruno Lima', cpf: '153.509.460-56', email: '', telefone: '', nascimento: '1980-01-01', sexo: 'M', profissionalId: '' });
  const a = await repo.criarPedido(ana.id, [odi.id]);
  await repo.responder(a.token, odi.id, todos(3)); // intensa
  const b = await repo.criarPedido(bruno.id, [odi.id]);
  await repo.responder(b.token, odi.id, todos(1)); // mínima
  render(
    <DadosProvider repo={repo} auth={auth}>
      <MemoryRouter initialEntries={['/relatorios']}><Rotas /></MemoryRouter>
    </DadosProvider>,
  );
}

const escolher = async (user: ReturnType<typeof userEvent.setup>, rotulo: RegExp, opcao: string) => {
  await user.click(await screen.findByRole('combobox', { name: rotulo }));
  await user.click(within(await screen.findByRole('listbox')).getByRole('option', { name: opcao }));
};

it('resultado fica desabilitado sem questionário escolhido', async () => {
  await montar();
  expect(await screen.findByRole('combobox', { name: /resultado/i })).toHaveAttribute('aria-disabled', 'true');
});

it('filtra por questionário e resultado', async () => {
  const user = userEvent.setup();
  await montar();
  await escolher(user, /questionário/i, 'Índice de Incapacidade de Oswestry (ODI)');
  await user.click(screen.getByRole('button', { name: /filtrar/i }));
  expect(await screen.findByRole('cell', { name: 'Ana Teste' })).toBeInTheDocument();
  expect(screen.getByRole('cell', { name: 'Bruno Lima' })).toBeInTheDocument();
  await escolher(user, /resultado/i, 'Incapacidade intensa');
  await user.click(screen.getByRole('button', { name: /filtrar/i }));
  await waitFor(() => expect(screen.queryByRole('cell', { name: 'Bruno Lima' })).not.toBeInTheDocument());
  expect(screen.getByRole('cell', { name: 'Ana Teste' })).toBeInTheDocument();
  expect(screen.getByRole('cell', { name: '60' })).toBeInTheDocument();
});

it('limpar volta ao período padrão de um mês', async () => {
  const user = userEvent.setup();
  await montar();
  const inicio = await screen.findByLabelText(/de/i, { selector: 'input' });
  await user.clear(inicio);
  await user.type(inicio, '2000-01-01');
  await user.click(screen.getByRole('button', { name: /limpar/i }));
  const mesPassado = new Date();
  mesPassado.setMonth(mesPassado.getMonth() - 1);
  expect(inicio).toHaveValue(mesPassado.toLocaleDateString('sv-SE'));
});
