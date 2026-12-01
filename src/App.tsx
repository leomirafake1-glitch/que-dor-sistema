import { useMemo, useState, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Alert, Box, Button, CircularProgress, CssBaseline, ThemeProvider } from '@mui/material';
import { tema } from './tema';
import { DadosProvider, useDados } from './dados/contexto';
import { RepositorioLocal } from './dados/local';
import { AutenticacaoLocal } from './dados/autenticacao';
import { criarComSupabase } from './dados/supabase';
import { calcular, LICENCIADOS, VALIDADOS } from './questionarios';
import Layout from './telas/Layout';
import Login from './telas/Login';
import PrimeiroAcesso from './telas/PrimeiroAcesso';
import Pacientes from './telas/Pacientes';
import PacienteForm from './telas/PacienteForm';
import Responder from './telas/Responder';
import AreaPaciente from './telas/AreaPaciente';
import Relatorios from './telas/Relatorios';
import Equipe from './telas/Equipe';
import Questionarios from './telas/Questionarios';
import EditorQuestionario from './telas/EditorQuestionario';
import TextoOficial from './telas/TextoOficial';
import Configuracoes from './telas/Configuracoes';

function Protegido({ children, admin }: { children: ReactNode; admin?: boolean }) {
  const { usuario, primeiroAcesso } = useDados();
  const local = useLocation();
  if (primeiroAcesso === null) return <Box p={4} textAlign="center"><CircularProgress /></Box>;
  if (!usuario) return <Navigate to={primeiroAcesso ? '/primeiro-acesso' : '/login'} replace state={{ de: local.pathname }} />;
  if (admin && !usuario.admin) return <Navigate to="/pacientes" replace />;
  return <>{children}</>;
}

function DadosIlegiveis({ aoApagar }: { aoApagar: () => void }) {
  const { repo, auth, atualizarSessao } = useDados();
  return (
    <Box sx={{ maxWidth: 560, mx: 'auto', mt: 8, p: 2 }}>
      <Alert severity="error" action={
        <Button color="inherit" onClick={async () => { await repo.apagarTudo(); auth.sair(); await atualizarSessao(); aoApagar(); }}>Apagar tudo</Button>
      }>
        Dados do navegador ilegíveis. Eles podem ter sido alterados por outra ferramenta. Para continuar, apague os dados deste navegador.
      </Alert>
    </Box>
  );
}

export function Rotas() {
  const { repo } = useDados();
  const [, forcar] = useState(0);
  if (repo.estadoCorrompido) return <DadosIlegiveis aoApagar={() => forcar((n) => n + 1)} />;
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/primeiro-acesso" element={<PrimeiroAcesso />} />
      <Route path="/area-paciente" element={<AreaPaciente />} />
      <Route path="/responder/:token" element={<Responder />} />
      <Route element={<Protegido><Layout /></Protegido>}>
        <Route path="/pacientes" element={<Pacientes />} />
        <Route path="/pacientes/:id" element={<PacienteForm />} />
        <Route path="/relatorios" element={<Relatorios />} />
        <Route path="/equipe" element={<Protegido admin><Equipe /></Protegido>} />
        <Route path="/questionarios" element={<Protegido admin><Questionarios /></Protegido>} />
        <Route path="/questionarios/:id" element={<Protegido admin><EditorQuestionario /></Protegido>} />
        <Route path="/questionarios/:id/texto" element={<Protegido admin><TextoOficial /></Protegido>} />
        <Route path="/configuracoes" element={<Protegido admin><Configuracoes /></Protegido>} />
      </Route>
      <Route path="*" element={<Navigate to="/pacientes" replace />} />
    </Routes>
  );
}

export default function App() {
  const { repo, auth } = useMemo(() => {
    const validados = [...VALIDADOS, ...LICENCIADOS];
    const online = criarComSupabase(calcular, validados);
    if (online) return online;
    const repo = new RepositorioLocal(calcular, validados);
    return { repo, auth: new AutenticacaoLocal(repo) };
  }, []);
  return (
    <ThemeProvider theme={tema}>
      <CssBaseline />
      <DadosProvider repo={repo} auth={auth}>
        <BrowserRouter basename={import.meta.env.BASE_URL}><Rotas /></BrowserRouter>
      </DadosProvider>
    </ThemeProvider>
  );
}
