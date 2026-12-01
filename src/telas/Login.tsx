import { useState, type FormEvent, type ReactNode } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Link, Paper, Stack, TextField, Typography } from '@mui/material';
import { useDados } from '../dados/contexto';
import { SeloDemonstracao } from './Layout';
import Marca from '../componentes/Marca';

export function CaixaCentral({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', bgcolor: 'primary.main', p: 2 }}>
      <Paper sx={{ p: { xs: 3, sm: 5 }, width: '100%', maxWidth: 440 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3}>
          <Marca tamanho="h5" />
          <SeloDemonstracao />
        </Stack>
        <Typography variant="h6" component="h1" gutterBottom>{titulo}</Typography>
        {children}
      </Paper>
    </Box>
  );
}

export default function Login() {
  const { auth, usuario, primeiroAcesso, atualizarSessao } = useDados();
  const navegar = useNavigate();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState(false);

  if (usuario) return <Navigate to="/pacientes" replace />;
  if (primeiroAcesso) return <Navigate to="/primeiro-acesso" replace />;

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setErro('');
    try {
      await auth.entrar(email, senha);
      await atualizarSessao();
      navegar('/pacientes');
    } catch (err) {
      setErro((err as Error).message);
    }
  };

  return (
    <CaixaCentral titulo="Entrar">
      <Stack component="form" spacing={2} onSubmit={enviar} noValidate>
        <TextField label="Usuário ou e-mail" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <TextField label="Senha" type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
        {erro && <Alert severity="error">{erro}</Alert>}
        <Button type="submit" variant="contained" color="secondary" size="large">Entrar</Button>
        <Link component="button" type="button" onClick={() => setAviso(true)} alignSelf="flex-start">Esqueci a senha</Link>
        {aviso && (
          <Alert severity="info">
            No modo demonstração não há recuperação de senha. Peça ao administrador para redefinir na tela Equipe.
          </Alert>
        )}
      </Stack>
    </CaixaCentral>
  );
}
