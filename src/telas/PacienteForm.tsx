import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Alert, Box, Button, Checkbox, FormControl, FormControlLabel, FormGroup, FormLabel, MenuItem, Paper, Radio,
  RadioGroup, Stack, Tab, Tabs, TextField, Typography,
} from '@mui/material';
import Grid from '@mui/material/Grid2';
import type { Paciente, Pedido, Profissional, Questionario } from '../dominio/tipos';
import { useDados } from '../dados/contexto';
import { ErroDados } from '../dados/repositorio';
import { mascararCpf, mascararTelefone } from '../util/cpf';
import EnviarLink from '../componentes/EnviarLink';
import PacienteResultados from './PacienteResultados';

const VAZIO = { nome: '', cpf: '', email: '', telefone: '', nascimento: '', sexo: '' as '' | 'M' | 'F', profissionalId: '' };

export default function PacienteForm() {
  const { id } = useParams();
  const novo = !id || id === 'novo';
  const { repo, usuario } = useDados();
  const navegar = useNavigate();
  const [f, setF] = useState(VAZIO);
  const [paciente, setPaciente] = useState<Paciente | null>(null);
  const [profissionais, setProfissionais] = useState<Profissional[]>([]);
  const [questionarios, setQuestionarios] = useState<Questionario[]>([]);
  const [marcados, setMarcados] = useState<string[]>([]);
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ tipo: 'success' | 'error'; texto: string } | null>(null);
  const [params] = useSearchParams();
  const abaResultado = params.get('aba') ?? undefined;
  const [aba, setAba] = useState(abaResultado ? 1 : 0);
  const [naoEncontrado, setNaoEncontrado] = useState(false);

  useEffect(() => {
    (async () => {
      setProfissionais(await repo.listarProfissionais());
      setQuestionarios(await repo.listarQuestionarios());
      if (novo) {
        setF({ ...VAZIO, profissionalId: usuario?.id ?? '' });
        setPaciente(null);
        return;
      }
      const p = (await repo.listarPacientes()).find((x) => x.id === id);
      if (!p) { setNaoEncontrado(true); return; }
      setPaciente(p);
      setF({ ...p });
    })();
  }, [repo, id, novo, usuario]);

  if (naoEncontrado) return <Alert severity="error">Paciente não encontrado.</Alert>;

  const prontos = questionarios.filter((q) => q.situacao === 'pronto' && !q.oculto);
  const aguardando = questionarios.filter((q) => q.situacao === 'requer_texto').length;

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    setErros({});
    setMsg(null);
    if (!f.sexo) { setErros({ sexo: 'Escolha o sexo' }); return; }
    try {
      const salvo = await repo.salvarPaciente({ ...f, sexo: f.sexo, ...(paciente ? { id: paciente.id } : {}) });
      setMsg({ tipo: 'success', texto: 'Paciente salvo.' });
      if (novo) navegar(`/pacientes/${salvo.id}`, { replace: true });
      else setPaciente(salvo);
    } catch (err) {
      if (err instanceof ErroDados && err.campo) setErros({ [err.campo]: err.message });
      else setMsg({ tipo: 'error', texto: (err as Error).message });
    }
  };

  const gerarLink = async () => {
    if (!paciente) return;
    try {
      setPedido(await repo.criarPedido(paciente.id, marcados));
      setMarcados([]);
    } catch (err) {
      setMsg({ tipo: 'error', texto: (err as Error).message });
    }
  };

  const campo = (k: 'nome' | 'cpf' | 'email' | 'telefone', rotulo: string, mascara?: (v: string) => string, req = false) => (
    <TextField
      fullWidth
      label={rotulo}
      value={f[k]}
      required={req}
      onChange={(e) => setF({ ...f, [k]: mascara ? mascara(e.target.value) : e.target.value })}
      error={!!erros[k]}
      helperText={erros[k]}
    />
  );

  const formulario = (
    <Stack spacing={3}>
      <Paper sx={{ p: { xs: 2, md: 3 } }} component="form" onSubmit={salvar} noValidate>
        <Typography variant="h6" color="secondary" gutterBottom>{novo ? 'Cadastrar paciente' : 'Dados do paciente'}</Typography>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 6 }}>{campo('nome', 'Nome', undefined, true)}</Grid>
          <Grid size={{ xs: 12, md: 6 }}>{campo('cpf', 'CPF', mascararCpf, true)}</Grid>
          <Grid size={{ xs: 12, md: 6 }}>{campo('email', 'E-mail')}</Grid>
          <Grid size={{ xs: 12, md: 6 }}>{campo('telefone', 'Telefone', mascararTelefone)}</Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField
              fullWidth type="date" label="Nascimento" required value={f.nascimento}
              onChange={(e) => setF({ ...f, nascimento: e.target.value })}
              error={!!erros.nascimento} helperText={erros.nascimento}
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <FormControl error={!!erros.sexo}>
              <FormLabel id="sexo">Sexo</FormLabel>
              <RadioGroup row aria-labelledby="sexo" value={f.sexo} onChange={(e) => setF({ ...f, sexo: e.target.value as 'M' | 'F' })}>
                <FormControlLabel value="F" control={<Radio />} label="Feminino" />
                <FormControlLabel value="M" control={<Radio />} label="Masculino" />
              </RadioGroup>
              {erros.sexo && <Typography variant="caption" color="error">{erros.sexo}</Typography>}
            </FormControl>
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField select fullWidth label="Profissional responsável" value={f.profissionalId}
              onChange={(e) => setF({ ...f, profissionalId: e.target.value })}>
              <MenuItem value="">—</MenuItem>
              {profissionais.map((p) => <MenuItem key={p.id} value={p.id}>{p.nome}</MenuItem>)}
            </TextField>
          </Grid>
        </Grid>
        {msg && <Alert severity={msg.tipo} sx={{ mt: 2 }}>{msg.texto}</Alert>}
        <Stack direction="row" spacing={1} justifyContent="flex-end" mt={2}>
          <Button color="inherit" onClick={() => navegar('/pacientes')}>Voltar</Button>
          <Button type="submit" variant="contained" color="secondary">Salvar</Button>
        </Stack>
      </Paper>

      {paciente && (
        <Paper sx={{ p: { xs: 2, md: 3 } }}>
          <FormControl component="fieldset" fullWidth>
            <FormLabel component="legend" sx={{ mb: 1 }}>Questionários a enviar</FormLabel>
            <FormGroup>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
                {prontos.map((q) => (
                  <FormControlLabel
                    key={q.id}
                    label={q.nome}
                    control={
                      <Checkbox
                        checked={marcados.includes(q.id)}
                        onChange={(e) => setMarcados(e.target.checked ? [...marcados, q.id] : marcados.filter((x) => x !== q.id))}
                      />
                    }
                  />
                ))}
              </Box>
            </FormGroup>
            {prontos.length === 0 && <Typography color="text.secondary">Nenhum questionário pronto para envio.</Typography>}
            {aguardando > 0 && (
              <Typography variant="body2" color="text.secondary" mt={1}>
                {aguardando} questionário(s) validado(s) aguardam o texto oficial (menu Questionários).
              </Typography>
            )}
          </FormControl>
          <Stack direction="row" justifyContent="flex-end" mt={2}>
            <Button variant="contained" color="secondary" disabled={marcados.length === 0} onClick={gerarLink}>Gerar link</Button>
          </Stack>
          {pedido && <Box mt={2}><EnviarLink pedido={pedido} paciente={paciente} /></Box>}
        </Paper>
      )}
    </Stack>
  );

  if (novo || !paciente) return formulario;

  return (
    <Stack spacing={2}>
      <Typography variant="h5">{paciente.nome}</Typography>
      <Tabs value={aba} onChange={(_, v) => setAba(v)} className="sem-impressao">
        <Tab label="Cadastro e envio" />
        <Tab label="Resultados" />
      </Tabs>
      {aba === 0 ? formulario : <PacienteResultados paciente={paciente} abaInicial={abaResultado} />}
    </Stack>
  );
}
