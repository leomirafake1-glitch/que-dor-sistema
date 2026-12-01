import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Profissional } from '../dominio/tipos';
import type { Autenticacao } from './autenticacao';
import type { RepositorioLocal } from './local';

interface Dados {
  repo: RepositorioLocal;
  auth: Autenticacao;
  usuario: Profissional | null;
  /** null enquanto verifica. */
  primeiroAcesso: boolean | null;
  atualizarSessao: () => Promise<void>;
}

const Ctx = createContext<Dados | null>(null);

export function DadosProvider({ repo, auth, children }: { repo: RepositorioLocal; auth: Autenticacao; children: ReactNode }) {
  const [usuario, setUsuario] = useState<Profissional | null>(auth.atual());
  const [primeiroAcesso, setPrimeiroAcesso] = useState<boolean | null>(null);

  const atualizarSessao = async () => {
    await auth.recarregar();
    setUsuario(auth.atual());
    setPrimeiroAcesso(await auth.precisaPrimeiroAcesso());
  };

  useEffect(() => {
    // No Supabase, isto também restaura a sessão salva; por isso o usuário é lido depois.
    auth.precisaPrimeiroAcesso().then((v) => { setUsuario(auth.atual()); setPrimeiroAcesso(v); });
  }, [auth]);

  return <Ctx.Provider value={{ repo, auth, usuario, primeiroAcesso, atualizarSessao }}>{children}</Ctx.Provider>;
}

export function useDados(): Dados {
  const d = useContext(Ctx);
  if (!d) throw new Error('useDados fora do DadosProvider');
  return d;
}
