import { useEffect, useMemo, useState } from 'react';
import { Alert, Box, Button, List, ListItemButton, ListItemText, Paper, Stack, Tab, Tabs, Typography } from '@mui/material';
import PrintIcon from '@mui/icons-material/Print';
import Grid from '@mui/material/Grid2';
import type { Paciente, Questionario, Resposta } from '../dominio/tipos';
import { useDados } from '../dados/contexto';
import CartaoResultado from '../componentes/CartaoResultado';
import RespostaDetalhe from '../componentes/RespostaDetalhe';
import { dataBr } from '../util/cpf';
import '../impressao.css';

export default function PacienteResultados({ paciente, abaInicial }: { paciente: Paciente; abaInicial?: string }) {
  const { repo } = useDados();
  const [respostas, setRespostas] = useState<Resposta[] | null>(null);
  const [questionarios, setQuestionarios] = useState<Questionario[]>([]);
  const [aba, setAba] = useState(abaInicial ?? 'resumo');
  const [aberta, setAberta] = useState<Resposta | null>(null);

  useEffect(() => {
    (async () => {
      setQuestionarios(await repo.listarQuestionarios());
      setRespostas(await repo.respostasDoPaciente(paciente.id));
    })();
  }, [repo, paciente.id]);

  /** Questionários respondidos, na ordem do catálogo, com as respostas em ordem de data. */
  const grupos = useMemo(
    () =>
      questionarios
        .map((q) => ({ q, rs: (respostas ?? []).filter((r) => r.questionarioId === q.id) }))
        .filter((g) => g.rs.length > 0),
    [questionarios, respostas],
  );

  if (respostas === null) return null;
  if (respostas.length === 0) return <Alert severity="info">Este paciente ainda não respondeu nenhum questionário.</Alert>;

  const grupo = grupos.find((g) => g.q.id === aba);

  return (
    <Stack spacing={2}>
      <Tabs value={aba} onChange={(_, v) => { setAba(v); setAberta(null); }} variant="scrollable" className="sem-impressao">
        <Tab value="resumo" label="Resumo" />
        {grupos.map((g) => <Tab key={g.q.id} value={g.q.id} label={g.q.codigo} />)}
        <Tab value="todos" label="Todos" />
      </Tabs>

      {aba === 'resumo' && (
        <Grid container spacing={2}>
          {grupos.map((g) => (
            <Grid key={g.q.id} size={{ xs: 12, md: 6, lg: 4 }}><CartaoResultado q={g.q} respostas={g.rs} /></Grid>
          ))}
        </Grid>
      )}

      {grupo && (
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems="flex-start">
          <Paper sx={{ minWidth: 220 }}>
            <List dense aria-label="Respostas">
              {[...grupo.rs].reverse().map((r) => (
                <ListItemButton key={r.id} selected={aberta?.id === r.id} onClick={() => setAberta(r)}
                  aria-label={`Abrir resposta de ${dataBr(r.respondidoEm)}`}>
                  <ListItemText primary={dataBr(r.respondidoEm)} secondary={r.resultado.classificacao ?? (r.resultado.total !== undefined ? `Total ${r.resultado.total}` : '')} />
                </ListItemButton>
              ))}
            </List>
          </Paper>
          <Box flex={1} width="100%">
            {aberta ? <RespostaDetalhe q={grupo.q} r={aberta} /> : <CartaoResultado q={grupo.q} respostas={grupo.rs} />}
          </Box>
        </Stack>
      )}

      {aba === 'todos' && (
        <Stack spacing={2}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" className="sem-impressao">
            <Typography color="text.secondary">Respostas mais recentes de cada questionário.</Typography>
            <Button variant="contained" color="secondary" startIcon={<PrintIcon />} onClick={() => window.print()}>Imprimir</Button>
          </Stack>
          <Box className="so-impressao">
            <Typography variant="h5">{paciente.nome}</Typography>
            <Typography variant="body2">CPF {paciente.cpf} · Nascimento {dataBr(paciente.nascimento)}</Typography>
          </Box>
          {grupos.map((g) => <RespostaDetalhe key={g.q.id} q={g.q} r={g.rs[g.rs.length - 1]} nivelTitulo={2} />)}
        </Stack>
      )}
    </Stack>
  );
}
