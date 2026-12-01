import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Alert, Button, Divider, Stack, TextField, Typography } from '@mui/material';
import { useDados } from '../dados/contexto';
import { ErroDados } from '../dados/repositorio';
import { mascararCpf } from '../util/cpf';
import { CaixaCentral } from './Login';
import { carregarExemplo, SENHA_EXEMPLO } from '../dados/exemplo';

export default function PrimeiroAcesso() {
  const { auth, repo, primeiroAcesso, atualizarSessao } = useDados();
  const navegar = useNavigate();
  const [f, setF] = useState({ nome: '', cpf: '', email: '', senha: '' });
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState('');

  if (primeiroAcesso === false) return <Navigate to="/login" replace />;

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setErros({});
    setErroGeral('');
    try {
      await auth.criarAdmin({ nome: f.nome, cpf: f.cpf, email: f.email, telefone: '', cep: '', endereco: '', cidade: '', uf: '', conselho: '' }, f.senha);
      await atualizarSessao();
      navegar('/pacientes');
    } catch (err) {
      if (err instanceof ErroDados && err.campo) setErros({ [err.campo]: err.message });
      else setErroGeral((err as Error).message);
    }
  };

  const campo = (k: keyof typeof f, rotulo: string, extra: object = {}) => (
    <TextField
      label={rotulo}
      value={f[k]}
      onChange={(e) => setF({ ...f, [k]: k === 'cpf' ? mascararCpf(e.target.value) : e.target.value })}
      error={!!erros[k]}
      helperText={erros[k]}
      required
      {...extra}
    />
  );

  return (
    <CaixaCentral titulo="Primeiro acesso">
      <Typography variant="body2" color="text.secondary" mb={2}>
        Crie a conta do administrador da clínica. Os dados ficam guardados só neste navegador.
      </Typography>
      <Stack component="form" spacing={2} onSubmit={enviar} noValidate>
        {campo('nome', 'Nome')}
        {campo('cpf', 'CPF', { inputMode: 'numeric' })}
        {campo('email', 'E-mail', { type: 'email', autoComplete: 'username' })}
        {campo('senha', 'Senha (mín. 6 caracteres)', { type: 'password', autoComplete: 'new-password' })}
        {erroGeral && <Alert severity="error">{erroGeral}</Alert>}
        <Button type="submit" variant="contained" color="secondary" size="large">Criar administrador</Button>
      </Stack>
      <Divider sx={{ my: 2 }}>ou</Divider>
      <Button fullWidth variant="outlined" onClick={async () => {
        try { await carregarExemplo(repo, auth); await atualizarSessao(); navegar('/pacientes'); }
        catch (e) { setErroGeral((e as Error).message); }
      }}>Carregar exemplo para conhecer o sistema</Button>
      <Typography variant="caption" color="text.secondary" display="block" mt={1}>
        Entra como admin@exemplo.com (senha de teste: {SENHA_EXEMPLO}). Todos os dados são fictícios.
      </Typography>
    </CaixaCentral>
  );
}
