import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import Grid from '@mui/material/Grid2';
import type { Paciente, Questionario, Resposta } from '../dominio/tipos';
import { useDados } from '../dados/contexto';
import TabelaGenerica, { type Coluna } from '../componentes/TabelaGenerica';
import { dataBr } from '../util/cpf';

const hojeLocal = () => new Date().toLocaleDateString('sv-SE');
const mesPassado = () => {
  const d = new Date();
  d.setMonth(d.getMonth() - 1);
  return d.toLocaleDateString('sv-SE');
};
const padrao = () => ({ inicio: mesPassado(), fim: hojeLocal(), questionarioId: '', pacienteId: '', classificacao: '' });

export default function Relatorios() {
  const { repo } = useDados();
  const navegar = useNavigate();
  const [f, setF] = useState(padrao);
  const [questionarios, setQuestionarios] = useState<Questionario[]>([]);
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [linhas, setLinhas] = useState<Resposta[]>([]);
  const [filtrado, setFiltrado] = useState(padrao);

  const filtrar = async (filtro = f) => {
    setFiltrado(filtro);
    setLinhas(await repo.relatorio({
      inicio: filtro.inicio, fim: filtro.fim,
      ...(filtro.questionarioId ? { questionarioId: filtro.questionarioId } : {}),
      ...(filtro.pacienteId ? { pacienteId: filtro.pacienteId } : {}),
      ...(filtro.classificacao ? { classificacao: filtro.classificacao } : {}),
    }));
  };

  useEffect(() => {
    (async () => {
      setQuestionarios((await repo.listarQuestionarios()).filter((q) => q.versoes.length > 0));
      setPacientes(await repo.listarPacientes());
      filtrar();
    })();
  }, [repo]); // eslint-disable-line react-hooks/exhaustive-deps

  const qEscolhido = questionarios.find((q) => q.id === f.questionarioId);
  const qFiltrado = questionarios.find((q) => q.id === filtrado.questionarioId);
  const nomePac = (id: string) => pacientes.find((p) => p.id === id)?.nome ?? '—';
  const nomeQ = (id: string) => questionarios.find((q) => q.id === id)?.codigo ?? '—';

  const colunas = useMemo<Coluna<Resposta>[]>(() => {
    const base: Coluna<Resposta>[] = [
      { id: 'data', rotulo: 'Data', valor: (r) => dataBr(r.respondidoEm) },
      { id: 'paciente', rotulo: 'Paciente', valor: (r) => nomePac(r.pacienteId) },
    ];
    if (!qFiltrado) base.push({ id: 'tipo', rotulo: 'Questionário', valor: (r) => nomeQ(r.questionarioId) });
    const subs = qFiltrado ? [...new Set(linhas.flatMap((r) => Object.keys(r.resultado.subescalas)))] : [];
    const temTotal = linhas.some((r) => r.resultado.total !== undefined);
    if (temTotal) base.push({ id: 'total', rotulo: 'Total', valor: (r) => r.resultado.total ?? '—' });
    if (subs.length > 1) subs.forEach((s) => base.push({ id: `s-${s}`, rotulo: s === 'Funcao' ? 'Função' : s, valor: (r) => r.resultado.subescalas[s] ?? '—' }));
    base.push({ id: 'resultado', rotulo: 'Resultado', valor: (r) => r.resultado.classificacao ?? '—' });
    return base;
  }, [linhas, qFiltrado, pacientes, questionarios]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Stack spacing={2}>
      <Paper sx={{ p: { xs: 2, md: 3 } }}>
        <Typography variant="h6" color="secondary" gutterBottom>Relatórios</Typography>
        <Grid container spacing={2} alignItems="flex-end">
          <Grid size={{ xs: 6, md: 3, lg: 2 }}>
            <TextField fullWidth type="date" label="De" value={f.inicio} onChange={(e) => setF({ ...f, inicio: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
          </Grid>
          <Grid size={{ xs: 6, md: 3, lg: 2 }}>
            <TextField fullWidth type="date" label="Até" value={f.fim} onChange={(e) => setF({ ...f, fim: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
          </Grid>
          <Grid size={{ xs: 12, md: 6, lg: 3 }}>
            <TextField select fullWidth label="Questionário" value={f.questionarioId}
              onChange={(e) => setF({ ...f, questionarioId: e.target.value, classificacao: '' })}>
              <MenuItem value="">Todos</MenuItem>
              {questionarios.map((q) => <MenuItem key={q.id} value={q.id}>{q.nome}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, md: 6, lg: 3 }}>
            <TextField select fullWidth label="Paciente" value={f.pacienteId} onChange={(e) => setF({ ...f, pacienteId: e.target.value })}>
              <MenuItem value="">Todos</MenuItem>
              {pacientes.map((p) => <MenuItem key={p.id} value={p.id}>{p.nome}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, md: 6, lg: 2 }}>
            <TextField select fullWidth label="Resultado" value={f.classificacao}
              disabled={!qEscolhido || qEscolhido.classificacoesPossiveis.length === 0}
              onChange={(e) => setF({ ...f, classificacao: e.target.value })}>
              <MenuItem value="">Todos</MenuItem>
              {(qEscolhido?.classificacoesPossiveis ?? []).map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
            </TextField>
          </Grid>
        </Grid>
        <Stack direction="row" spacing={1} justifyContent="center" mt={2}>
          <Button variant="outlined" color="inherit" onClick={() => { const p = padrao(); setF(p); filtrar(p); }}>Limpar</Button>
          <Button variant="contained" color="secondary" onClick={() => filtrar()}>Filtrar</Button>
        </Stack>
      </Paper>
      <TabelaGenerica<Resposta>
        linhas={linhas}
        chave={(r) => r.id}
        nome={(r) => `${nomePac(r.pacienteId)} em ${dataBr(r.respondidoEm)}`}
        colunas={colunas}
        semCheckbox
        vazio="Nenhuma resposta no período e filtros escolhidos."
        aoVer={(r) => navegar(`/pacientes/${r.pacienteId}?aba=${r.questionarioId}`)}
      />
    </Stack>
  );
}
