import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { Rotas } from '../App';
import { DadosProvider } from '../dados/contexto';
import { RepositorioLocal } from '../dados/local';
import { AutenticacaoLocal } from '../dados/autenticacao';
import { calcular, VALIDADOS, LICENCIADOS, porCodigo } from '../questionarios';

const ADMIN = { nome: 'Admin Teste', cpf: '529.982.247-25', email: 'admin@exemplo.com', telefone: '', cep: '', endereco: '', cidade: '', uf: '', conselho: '' };

async function montar(rota = '/pacientes', logado = true) {
  const repo = new RepositorioLocal(calcular, [...VALIDADOS, ...LICENCIADOS]);
  const auth = new AutenticacaoLocal(repo);
  if (logado) await auth.criarAdmin(ADMIN, 'senha123');
  if (rota === '/login') auth.sair();
  // DN4 com texto colado para poder ser enviado
  const dn4 = porCodigo('DN4');
  await repo.salvarTextoOficial(dn4.id, { instrucoes: '', itens: Object.fromEntries(dn4.versoes[0].itens.map((i) => [i.id, { enunciado: `P ${i.id}` }])) });
  render(
    <DadosProvider repo={repo} auth={auth}>
      <MemoryRouter initialEntries={[rota]}><Rotas /></MemoryRouter>
    </DadosProvider>,
  );
  return { repo, auth };
}

async function cadastrar(user: ReturnType<typeof userEvent.setup>, nome: string, cpf: string) {
  await user.click(await screen.findByRole('button', { name: /cadastrar novo paciente/i }));
  await user.type(screen.getByLabelText(/nome/i), nome);
  await user.type(screen.getByLabelText(/cpf/i), cpf);
  await user.type(screen.getByLabelText(/nascimento/i), '1990-05-10');
  await user.click(screen.getByLabelText(/feminino/i));
  await user.click(screen.getByRole('button', { name: /^salvar$/i }));
}

it('sem login vai para o primeiro acesso quando não há administrador', async () => {
  await montar('/pacientes', false);
  expect(await screen.findByRole('heading', { name: /primeiro acesso/i })).toBeInTheDocument();
});

it('mostra o selo de modo demonstração', async () => {
  await montar();
  expect(await screen.findByText(/modo demonstração/i)).toBeInTheDocument();
});

it('CPF inválido mostra erro no campo e não salva', async () => {
  const user = userEvent.setup();
  const { repo } = await montar();
  await cadastrar(user, 'Ana Teste', '11111111111');
  expect(await screen.findByText('CPF inválido')).toBeInTheDocument();
  expect(await repo.listarPacientes()).toHaveLength(0);
});

it('paciente válido aparece na tabela', async () => {
  const user = userEvent.setup();
  await montar();
  await cadastrar(user, 'Ana Teste', '52998224725');
  await user.click(await screen.findByRole('link', { name: /pacientes/i }));
  expect(await screen.findByRole('cell', { name: 'Ana Teste' })).toBeInTheDocument();
  expect(screen.getByRole('cell', { name: '529.982.247-25' })).toBeInTheDocument();
});

it('gera link de resposta com os questionários marcados', async () => {
  const user = userEvent.setup();
  const { repo } = await montar();
  const p = await repo.salvarPaciente({ nome: 'Ana Teste', cpf: '529.982.247-25', email: '', telefone: '(67) 99999-1234', nascimento: '1990-01-01', sexo: 'F', profissionalId: '' });
  await user.click(await screen.findByRole('button', { name: /atualizar lista/i }));
  await user.click(await screen.findByRole('button', { name: /ver ana teste/i }));
  const caixa = await screen.findByRole('group', { name: /questionários a enviar/i });
  expect(within(caixa).queryByLabelText(/oswestry/i)).not.toBeInTheDocument(); // requer texto: não aparece
  await user.click(within(caixa).getByLabelText(/dn4/i));
  await user.click(screen.getByRole('button', { name: /gerar link/i }));
  const link = await screen.findByTestId('link-resposta');
  expect(link.textContent).toMatch(/\/responder\/[\w-]{32}$/);
  expect(screen.getByRole('link', { name: /whatsapp/i })).toHaveAttribute('href', expect.stringContaining('wa.me/5567999991234'));
  expect((await repo.respostasDoPaciente(p.id))).toHaveLength(0);
});

it('excluir pede confirmação e cancelar mantém o paciente', async () => {
  const user = userEvent.setup();
  const { repo } = await montar();
  await repo.salvarPaciente({ nome: 'Ana Teste', cpf: '529.982.247-25', email: '', telefone: '', nascimento: '1990-01-01', sexo: 'F', profissionalId: '' });
  await user.click(await screen.findByRole('button', { name: /atualizar lista/i }));
  await user.click(await screen.findByRole('button', { name: /excluir ana teste/i }));
  const dialogo = await screen.findByRole('dialog');
  await user.click(within(dialogo).getByRole('button', { name: /cancelar/i }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(await repo.listarPacientes()).toHaveLength(1);
  await user.click(await screen.findByRole('button', { name: /excluir ana teste/i }));
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /^excluir$/i }));
  await waitFor(async () => expect(await repo.listarPacientes()).toHaveLength(0));
});

it('busca no topo filtra a partir de 4 caracteres', async () => {
  const user = userEvent.setup();
  const { repo } = await montar();
  await repo.salvarPaciente({ nome: 'Ana Teste', cpf: '529.982.247-25', email: '', telefone: '', nascimento: '1990-01-01', sexo: 'F', profissionalId: '' });
  await repo.salvarPaciente({ nome: 'Bruno Lima', cpf: '153.509.460-56', email: '', telefone: '', nascimento: '1990-01-01', sexo: 'M', profissionalId: '' });
  await user.click(await screen.findByRole('button', { name: /atualizar lista/i }));
  expect(await screen.findByRole('cell', { name: 'Bruno Lima' })).toBeInTheDocument();
  await user.type(screen.getByPlaceholderText(/pesquisar paciente/i), 'brun');
  await waitFor(() => expect(screen.queryByRole('cell', { name: 'Ana Teste' })).not.toBeInTheDocument());
  expect(screen.getByRole('cell', { name: 'Bruno Lima' })).toBeInTheDocument();
});

it('login com senha errada mostra erro', async () => {
  const user = userEvent.setup();
  await montar('/login');
  await user.type(await screen.findByLabelText(/e-mail/i), 'admin@exemplo.com');
  await user.type(screen.getByLabelText(/senha/i), 'errada');
  await user.click(screen.getByRole('button', { name: /entrar/i }));
  expect(await screen.findByText('E-mail ou senha incorretos')).toBeInTheDocument();
});
