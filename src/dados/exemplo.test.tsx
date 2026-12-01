import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { carregarExemplo, SENHA_EXEMPLO } from './exemplo';
import { RepositorioLocal, CHAVE } from './local';
import { AutenticacaoLocal } from './autenticacao';
import { DadosProvider } from './contexto';
import { Rotas } from '../App';
import { calcular, VALIDADOS, LICENCIADOS, porCodigo } from '../questionarios';
import { cpfValido } from '../util/cpf';

const novo = () => {
  const repo = new RepositorioLocal(calcular, [...VALIDADOS, ...LICENCIADOS]);
  return { repo, auth: new AutenticacaoLocal(repo) };
};

it('carrega 8 pacientes fictícios com CPF válido e respostas cobrindo todas as faixas do ODI', async () => {
  const { repo, auth } = novo();
  await carregarExemplo(repo, auth);
  const pacientes = await repo.listarPacientes();
  expect(pacientes).toHaveLength(8);
  expect(pacientes.every((p) => cpfValido(p.cpf))).toBe(true);
  const odi = porCodigo('ODI');
  const classes = new Set<string>();
  for (const p of pacientes) for (const r of await repo.respostasDoPaciente(p.id)) if (r.questionarioId === odi.id) classes.add(r.resultado.classificacao!);
  expect([...classes].sort()).toEqual([...odi.classificacoesPossiveis].sort());
});

it('sem administrador, cria o admin de exemplo e entra com ele', async () => {
  const { repo, auth } = novo();
  await carregarExemplo(repo, auth);
  expect(auth.atual()?.admin).toBe(true);
  auth.sair();
  await expect(auth.entrar('admin@exemplo.com', SENHA_EXEMPLO)).resolves.toBeTruthy();
});

it('inclui um questionário próprio pronto para envio e não duplica ao carregar de novo', async () => {
  const { repo, auth } = novo();
  await carregarExemplo(repo, auth);
  expect((await repo.listarQuestionarios()).some((q) => !q.validado && q.situacao === 'pronto')).toBe(true);
  await expect(carregarExemplo(repo, auth)).rejects.toThrow(/já há pacientes/i);
});

it('respostas espalhadas nos últimos 60 dias', async () => {
  const { repo, auth } = novo();
  await carregarExemplo(repo, auth);
  const hoje = new Date();
  const ha60 = new Date(hoje.getTime() - 61 * 864e5).toLocaleDateString('sv-SE');
  const todas = await repo.relatorio({ inicio: ha60, fim: hoje.toLocaleDateString('sv-SE') });
  const dias = new Set(todas.map((r) => r.respondidoEm.slice(0, 10)));
  expect(todas.length).toBeGreaterThan(20);
  expect(dias.size).toBeGreaterThan(5);
});

it('dados corrompidos mostram aviso com botão apagar tudo', async () => {
  localStorage.setItem(CHAVE, '{quebrado');
  const { repo, auth } = novo();
  render(<DadosProvider repo={repo} auth={auth}><MemoryRouter initialEntries={['/pacientes']}><Rotas /></MemoryRouter></DadosProvider>);
  expect(await screen.findByText(/dados do navegador ilegíveis/i)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /apagar tudo/i })).toBeInTheDocument();
});
