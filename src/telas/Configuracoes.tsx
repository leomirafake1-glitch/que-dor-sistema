import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Paper, Stack, TextField, Typography } from '@mui/material';
import { useDados } from '../dados/contexto';
import Confirmar from '../componentes/Confirmar';
import { carregarExemplo } from '../dados/exemplo';

export default function Configuracoes() {
  const { repo, auth, atualizarSessao } = useDados();
  const navegar = useNavigate();
  const [termo, setTermo] = useState('');
  const [msg, setMsg] = useState('');
  const [apagar, setApagar] = useState(false);
  const [exemplo, setExemplo] = useState<{ tipo: 'success' | 'error'; texto: string } | null>(null);

  useEffect(() => { repo.termo().then(setTermo); }, [repo]);

  return (
    <Stack spacing={3}>
      <Typography variant="h5">Configurações</Typography>
      <Paper sx={{ p: { xs: 2, md: 3 } }}>
        <Typography variant="h6" gutterBottom>Termo mostrado ao paciente</Typography>
        <TextField fullWidth multiline minRows={4} label="Termo de consentimento" value={termo} onChange={(e) => setTermo(e.target.value)} />
        <Box textAlign="right" mt={1}>
          <Button variant="contained" color="secondary" onClick={async () => {
            try { await repo.salvarTermo(termo); setMsg('Termo salvo.'); } catch (e) { setMsg(`Erro: ${(e as Error).message}`); }
          }}>Salvar termo</Button>
        </Box>
        {msg && <Alert severity={msg.startsWith('Erro') ? 'error' : 'success'} sx={{ mt: 1 }}>{msg}</Alert>}
      </Paper>
      <Paper sx={{ p: { xs: 2, md: 3 } }}>
        <Typography variant="h6" gutterBottom>Dados de exemplo</Typography>
        <Typography variant="body2" color="text.secondary" paragraph>
          Cria 2 profissionais, 8 pacientes fictícios e respostas dos últimos 60 dias, para conhecer as telas. Só funciona sem pacientes cadastrados.
        </Typography>
        <Button variant="outlined" onClick={async () => {
          try { await carregarExemplo(repo, auth); setExemplo({ tipo: 'success', texto: 'Exemplo carregado. Veja Pacientes e Relatórios.' }); }
          catch (e) { setExemplo({ tipo: 'error', texto: (e as Error).message }); }
        }}>Carregar exemplo</Button>
        {exemplo && <Alert severity={exemplo.tipo} sx={{ mt: 1 }}>{exemplo.texto}</Alert>}
      </Paper>
      <Paper sx={{ p: { xs: 2, md: 3 }, borderColor: 'error.main' }} variant="outlined">
        <Typography variant="h6" gutterBottom color="error">Apagar todos os dados deste navegador</Typography>
        <Typography variant="body2" color="text.secondary" paragraph>
          Remove equipe, pacientes, respostas, questionários próprios e textos oficiais guardados neste navegador. Não dá para desfazer.
        </Typography>
        <Button color="error" variant="outlined" onClick={() => setApagar(true)}>Apagar tudo</Button>
      </Paper>
      <Confirmar
        aberto={apagar}
        titulo="Apagar todos os dados?"
        texto="Tudo o que está guardado neste navegador será apagado para sempre."
        confirmar="Apagar tudo"
        aoCancelar={() => setApagar(false)}
        aoConfirmar={async () => {
          await repo.apagarTudo();
          auth.sair();
          await atualizarSessao();
          navegar('/primeiro-acesso');
        }}
      />
    </Stack>
  );
}
