import { AutenticacaoLocal } from './autenticacao';
import { RepositorioLocal } from './local';

const admin = { nome: 'Admin Teste', cpf: '529.982.247-25', email: 'admin@exemplo.com', telefone: '', cep: '',
  endereco: '', cidade: '', uf: '', conselho: '' };

const novo = () => {
  const repo = new RepositorioLocal(() => ({ subescalas: {} }), []);
  return { repo, auth: new AutenticacaoLocal(repo) };
};

it('exige primeiro acesso quando não há profissionais', async () => {
  const { auth } = novo();
  expect(await auth.precisaPrimeiroAcesso()).toBe(true);
  const p = await auth.criarAdmin(admin, 'senha123');
  expect(p.admin).toBe(true);
  expect(await auth.precisaPrimeiroAcesso()).toBe(false);
  expect(auth.atual()?.email).toBe('admin@exemplo.com');
});

it('entra com a senha certa e recusa a errada', async () => {
  const { auth } = novo();
  await auth.criarAdmin(admin, 'senha123');
  auth.sair();
  expect(auth.atual()).toBeNull();
  await expect(auth.entrar('admin@exemplo.com', 'errada')).rejects.toThrow('E-mail ou senha incorretos');
  await expect(auth.entrar('ADMIN@exemplo.com', 'senha123')).resolves.toMatchObject({ nome: 'Admin Teste' });
});

it('senha não fica guardada em texto puro', async () => {
  const { auth } = novo();
  await auth.criarAdmin(admin, 'senha123');
  expect(JSON.stringify(localStorage)).not.toContain('senha123');
});

it('recusa senha com menos de 6 caracteres', async () => {
  const { auth } = novo();
  await expect(auth.criarAdmin(admin, '123')).rejects.toThrow('A senha precisa ter pelo menos 6 caracteres');
});
