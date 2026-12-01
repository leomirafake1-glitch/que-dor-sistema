import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert, Box, Button, Checkbox, Collapse, Divider, FormControlLabel, Link, List, ListItem, ListItemButton, ListItemText, Paper, Stack,
  TextField, Typography,
} from '@mui/material';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import type { Paciente, Questionario, Versao } from '../dominio/tipos';
import { useDados } from '../dados/contexto';
import { dataBr, dataIso, mascararCpf, mascararData } from '../util/cpf';
import FluxoQuestionario, { Moldura } from '../componentes/FluxoQuestionario';

export function extrairToken(texto: string): string {
  const t = texto.trim();
  const m = t.match(/\/responder\/([\w-]+)/);
  return m ? m[1] : t;
}

/** Sessão do paciente nesta aba do navegador (some ao fechar). */
const CHAVE_SESSAO = 'quedor:paciente';

type Pendente = { token: string; q: Questionario; v: Versao; expiraEm: string };

/**
 * Área do Paciente: entra com CPF + data de nascimento e vê os questionários liberados e ainda não respondidos,
 * de todos os links válidos. Quem recebeu um link também pode abri-lo por aqui.
 */
export default function AreaPaciente() {
  const { repo } = useDados();
  const navegar = useNavigate();
  const [paciente, setPaciente] = useState<Paciente | null>(null);
  const [verificando, setVerificando] = useState(true);
  const [pendentes, setPendentes] = useState<Pendente[]>([]);
  const [atual, setAtual] = useState<Pendente | null>(null);
  const [aviso, setAviso] = useState('');

  const carregarPendentes = useCallback(async (p: Paciente) => {
    const qs = await repo.listarQuestionarios();
    const lista = (await repo.pendentesDoPaciente(p.id)).flatMap((x) => {
      const q = qs.find((y) => y.id === x.questionarioId);
      const v = q?.versoes.find((y) => y.numero === x.versao);
      return q && v ? [{ token: x.token, q, v, expiraEm: x.expiraEm }] : [];
    });
    setPendentes(lista);
  }, [repo]);

  useEffect(() => {
    (async () => {
      const id = sessionStorage.getItem(CHAVE_SESSAO);
      const p = id ? (await repo.listarPacientes()).find((x) => x.id === id) ?? null : null;
      if (id && !p) sessionStorage.removeItem(CHAVE_SESSAO);
      setPaciente(p);
      if (p) await carregarPendentes(p);
      setVerificando(false);
    })();
  }, [repo, carregarPendentes]);

  if (verificando) return <Moldura>{null}</Moldura>;

  if (!paciente) {
    return (
      <Entrada
        aoEntrar={async (p) => {
          sessionStorage.setItem(CHAVE_SESSAO, p.id);
          setPaciente(p);
          await carregarPendentes(p);
        }}
        aoAbrirLink={(token) => navegar(`/responder/${token}`)}
      />
    );
  }

  if (atual) {
    return (
      <FluxoQuestionario key={atual.q.id} q={atual.q} v={atual.v}
        aoSair={() => setAtual(null)}
        aoEnviar={async (respostas) => {
          await repo.responder(atual.token, atual.q.id, respostas);
          await carregarPendentes(paciente);
          setAviso(`Respostas enviadas: ${atual.q.nome}. Obrigado!`);
          setAtual(null);
        }} />
    );
  }

  const sair = () => {
    sessionStorage.removeItem(CHAVE_SESSAO);
    setPaciente(null);
    setPendentes([]);
    setAviso('');
  };

  return (
    <Moldura>
      <Paper sx={{ p: { xs: 2.5, md: 4 } }}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={2}>
          <Box>
            <Typography variant="h5" component="h1" color="primary" fontWeight={700}>Olá, {paciente.nome.split(' ')[0]}!</Typography>
            <Typography color="text.secondary" mt={1}>
              Abaixo estão os questionários que a clínica pediu para você responder. Com eles, o profissional conhece
              melhor a sua dor e planeja o seu tratamento.
            </Typography>
          </Box>
          <Button color="inherit" onClick={sair}>Sair</Button>
        </Stack>
        {aviso && <Alert severity="success" sx={{ mt: 2 }} onClose={() => setAviso('')}>{aviso}</Alert>}
        <Typography variant="subtitle1" fontWeight={600} mt={3} mb={1}>Questionários</Typography>
        {pendentes.length === 0 ? (
          <Typography color="text.secondary">Nenhum questionário pendente. Quando a clínica liberar um novo, ele aparece aqui.</Typography>
        ) : (
          <List disablePadding sx={{ display: 'grid', gap: 1 }}>
            {pendentes.map((x) => (
              <ListItem key={x.q.id} disablePadding>
                <ListItemButton onClick={() => { setAviso(''); setAtual(x); }} aria-label={`Responder ${x.q.nome}`}
                  sx={{ border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper' }}>
                  <ListItemText primary={x.q.nome}
                    secondary={`${x.v.itens.length} ${x.v.itens.length === 1 ? 'pergunta' : 'perguntas'} · disponível até ${dataBr(x.expiraEm)}`}
                    slotProps={{ primary: { fontWeight: 600 } }} />
                  <ChevronRightIcon color="action" />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        )}
      </Paper>
    </Moldura>
  );
}

function Entrada({ aoEntrar, aoAbrirLink }: { aoEntrar: (p: Paciente) => Promise<void>; aoAbrirLink: (token: string) => void }) {
  const { repo } = useDados();
  const [cpf, setCpf] = useState('');
  const [nascimento, setNascimento] = useState('');
  const [aceito, setAceito] = useState(false);
  const [verTermo, setVerTermo] = useState(false);
  const [termo, setTermo] = useState('');
  const [erro, setErro] = useState('');
  const [link, setLink] = useState('');

  useEffect(() => { repo.termo().then(setTermo); }, [repo]);

  const entrar = async (e: FormEvent) => {
    e.preventDefault();
    setErro('');
    const iso = dataIso(nascimento);
    if (!iso) { setErro('Digite a data de nascimento completa, no formato dd/mm/aaaa.'); return; }
    const p = await repo.pacientePorCpf(cpf, iso);
    if (!p) { setErro('CPF ou data de nascimento não conferem. Confira os dados ou fale com a clínica.'); return; }
    await aoEntrar(p);
  };

  const abrirLink = (e: FormEvent) => {
    e.preventDefault();
    const token = extrairToken(link);
    if (token) aoAbrirLink(token);
  };

  return (
    <Moldura>
      <Paper sx={{ p: { xs: 2.5, md: 4 }, maxWidth: 480, mx: 'auto' }}>
        <Typography variant="h5" component="h1" gutterBottom>Área do Paciente</Typography>
        <Typography variant="body2" color="text.secondary" mb={2}>
          Entre com o seu CPF e a sua data de nascimento para ver os questionários que a clínica liberou para você.
        </Typography>
        <Stack component="form" spacing={2} onSubmit={entrar}>
          <TextField label="CPF" value={cpf} onChange={(e) => setCpf(mascararCpf(e.target.value))} required
            slotProps={{ htmlInput: { inputMode: 'numeric', autoComplete: 'off' } }} />
          <TextField label="Data de nascimento" placeholder="dd/mm/aaaa" value={nascimento}
            onChange={(e) => setNascimento(mascararData(e.target.value))} required helperText="Só os números: as barras entram sozinhas"
            slotProps={{ htmlInput: { inputMode: 'numeric', autoComplete: 'bday' } }} />
          <Box>
            <FormControlLabel control={<Checkbox checked={aceito} onChange={(e) => setAceito(e.target.checked)} />}
              label="Li e aceito o termo de uso dos meus dados" />
            <Link component="button" type="button" variant="body2" onClick={() => setVerTermo((v) => !v)} sx={{ ml: 4 }}>
              {verTermo ? 'Esconder o termo' : 'Ler o termo'}
            </Link>
            <Collapse in={verTermo}>
              <Paper variant="outlined" sx={{ p: 2, mt: 1, whiteSpace: 'pre-wrap', bgcolor: 'background.default' }}>
                <Typography variant="body2">{termo}</Typography>
              </Paper>
            </Collapse>
          </Box>
          {erro && <Alert severity="error">{erro}</Alert>}
          <Button type="submit" variant="contained" color="secondary" size="large"
            disabled={!aceito || cpf.replace(/\D/g, '').length !== 11 || nascimento.length !== 10}>
            Entrar
          </Button>
        </Stack>
        <Divider sx={{ my: 3 }}>ou</Divider>
        <Typography variant="body2" color="text.secondary" mb={1}>Recebeu um link da clínica? Cole aqui o link ou o código.</Typography>
        <Stack component="form" direction="row" spacing={1} onSubmit={abrirLink}>
          <TextField size="small" fullWidth label="Link ou código" value={link} onChange={(e) => setLink(e.target.value)} />
          <Button type="submit" variant="outlined" disabled={!link.trim()}>Abrir</Button>
        </Stack>
      </Paper>
    </Moldura>
  );
}
