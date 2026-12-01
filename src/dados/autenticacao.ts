import type { Profissional } from '../dominio/tipos';
import type { RepositorioLocal } from './local';
import { ErroDados, type NovoProfissional } from './repositorio';

export interface Autenticacao {
  precisaPrimeiroAcesso(): Promise<boolean>;
  criarAdmin(dados: Omit<NovoProfissional, 'senha' | 'admin'>, senha: string): Promise<Profissional>;
  entrar(email: string, senha: string): Promise<Profissional>;
  sair(): void;
  atual(): Profissional | null;
  /** Atualiza a sessão quando o próprio usuário é editado na tela Equipe. */
  recarregar(): Promise<void>;
}

const SESSAO = 'escalas:sessao';

export class AutenticacaoLocal implements Autenticacao {
  private usuario: Profissional | null = null;

  constructor(private repo: RepositorioLocal) {
    const bruto = sessionStorage.getItem(SESSAO);
    if (bruto) {
      try { this.usuario = JSON.parse(bruto); } catch { sessionStorage.removeItem(SESSAO); }
    }
  }

  async precisaPrimeiroAcesso() {
    return (await this.repo.listarProfissionais()).length === 0;
  }

  async criarAdmin(dados: Omit<NovoProfissional, 'senha' | 'admin'>, senha: string) {
    if (!(await this.precisaPrimeiroAcesso())) throw new ErroDados('O administrador já foi criado.');
    if (senha.length < 6) throw new ErroDados('A senha precisa ter pelo menos 6 caracteres', 'senha');
    const p = await this.repo.salvarProfissional({ ...dados, admin: true, senha });
    this.guardar(p);
    return p;
  }

  async entrar(email: string, senha: string) {
    const p = await this.repo.conferirSenha(email, senha);
    if (!p) throw new ErroDados('E-mail ou senha incorretos');
    this.guardar(p);
    return p;
  }

  sair() {
    this.usuario = null;
    sessionStorage.removeItem(SESSAO);
  }

  atual() {
    return this.usuario;
  }

  /** Atualiza a sessão quando o próprio usuário é editado na tela Equipe. */
  async recarregar() {
    if (!this.usuario) return;
    const p = (await this.repo.listarProfissionais()).find((x) => x.id === this.usuario!.id);
    if (p) this.guardar(p); else this.sair();
  }

  private guardar(p: Profissional) {
    this.usuario = p;
    sessionStorage.setItem(SESSAO, JSON.stringify(p));
  }
}
