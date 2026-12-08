import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, List, ListItem, Paper, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import ViewModuleIcon from '@mui/icons-material/ViewModule';
import ViewListIcon from '@mui/icons-material/ViewList';
import Grid from '@mui/material/Grid2';
import type { Questionario } from '../dominio/tipos';
import { useDados } from '../dados/contexto';
import Confirmar from '../componentes/Confirmar';
import { preencherTextoDeTeste } from '../questionarios/texto';

const SITUACAO = {
  pronto: { rotulo: 'Pronto', cor: 'success' },
  requer_texto: { rotulo: 'Falta o texto oficial', cor: 'warning' },
  requer_licenca: { rotulo: 'Requer licença', cor: 'default' },
} as const;

const AVISO_MAPI = new Set(['ODI', 'DN4']);

function Cartao({ q, acoes }: { q: Questionario; acoes: React.ReactNode }) {
  const id = `q-${q.id}`;
  const s = SITUACAO[q.situacao];
  const versao = q.versoes[q.versoes.length - 1]?.numero;
  return (
    <Paper component="section" aria-labelledby={id} variant="outlined" sx={{ p: 2, height: '100%', display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
        <Typography id={id} variant="subtitle1" component="h3" fontWeight={600}>{q.nome}</Typography>
        <Chip size="small" label={s.rotulo} color={s.cor} />
      </Stack>
      <Typography variant="body2" color="text.secondary">{q.descricao}</Typography>
      {q.detentor && <Typography variant="body2">Detentor dos direitos: <b>{q.detentor}</b>. Obtenha a licença e cadastre pelo botão "Novo questionário".</Typography>}
      {AVISO_MAPI.has(q.codigo) && (
        <Alert severity="info" sx={{ py: 0 }}>Uso clínico gratuito: registre-se no ePROVIDE (Mapi Research Trust) antes do uso real.</Alert>
      )}
      {q.referencia && <Typography variant="caption" color="text.secondary">{q.referencia}</Typography>}
      <Stack direction="row" gap={1} mt="auto" pt={1} flexWrap="wrap" alignItems="center">
        {versao && !q.validado && <Chip size="small" variant="outlined" label={`Versão ${versao}`} />}
        {acoes}
      </Stack>
    </Paper>
  );
}

/** Visão em barras: uma linha por questionário, com situação e ações à direita. */
function Barra({ q, acoes }: { q: Questionario; acoes: React.ReactNode }) {
  const id = `b-${q.id}`;
  const s = SITUACAO[q.situacao];
  const versao = q.versoes[q.versoes.length - 1]?.numero;
  return (
    <ListItem aria-labelledby={id} divider sx={{ gap: 2, py: 1.25, flexWrap: { xs: 'wrap', md: 'nowrap' } }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography id={id} fontWeight={600} noWrap>{q.nome}</Typography>
        <Typography variant="body2" color="text.secondary" noWrap>
          {q.detentor ? `Detentor: ${q.detentor}` : q.descricao}
          {AVISO_MAPI.has(q.codigo) ? ' · registre-se no ePROVIDE antes do uso real' : ''}
        </Typography>
      </Box>
      <Stack direction="row" gap={1} alignItems="center" flexShrink={0} flexWrap="wrap">
        {versao && !q.validado && <Chip size="small" variant="outlined" label={`Versão ${versao}`} />}
        <Chip size="small" label={s.rotulo} color={s.cor} />
        {acoes}
      </Stack>
    </ListItem>
  );
}

const CHAVE_VISAO = 'quedor:visao-questionarios';

export default function Questionarios() {
  const { repo } = useDados();
  const navegar = useNavigate();
  const [lista, setLista] = useState<Questionario[]>([]);
  const [erro, setErro] = useState('');
  const [excluindo, setExcluindo] = useState<{ q: Questionario; uso: { respostas: number; pacientes: number; pendentes: number } } | null>(null);
  const [renomeando, setRenomeando] = useState<{ q: Questionario; nome: string } | null>(null);
  const [visao, setVisao] = useState<'cartoes' | 'barras'>(() => (localStorage.getItem(CHAVE_VISAO) === 'barras' ? 'barras' : 'cartoes'));
  const mudarVisao = (v: 'cartoes' | 'barras' | null) => {
    if (!v) return;
    setVisao(v);
    localStorage.setItem(CHAVE_VISAO, v);
  };

  const carregar = async () => setLista(await repo.listarQuestionarios());
  useEffect(() => { carregar(); }, [repo]); // eslint-disable-line react-hooks/exhaustive-deps

  const acao = async (f: () => Promise<void>) => {
    try {
      await f();
    } catch (e) {
      setErro((e as Error).message);
    }
    carregar();
  };
  const remover = (q: Questionario) => acao(() => repo.ocultarQuestionario(q.id, true));
  const gerir = (q: Questionario) => (
    <>
      <Button size="small" onClick={() => setRenomeando({ q, nome: q.nome })}>Renomear</Button>
      <Button size="small" color="error" onClick={() => remover(q)}>Remover da lista</Button>
    </>
  );

  const duplicar = async (q: Questionario) => {
    try {
      const c = await repo.duplicarQuestionario(q.id);
      navegar(`/questionarios/${c.id}`);
    } catch (e) {
      setErro((e as Error).message);
    }
  };

  const pedirExclusao = async (q: Questionario) => setExcluindo({ q, uso: await repo.usoDoQuestionario(q.id) });

  const textoExclusao = () => {
    if (!excluindo) return '';
    const { q, uso } = excluindo;
    const partes = [`Excluir "${q.nome}"?`];
    if (uso.respostas) partes.push(`Também serão apagadas ${uso.respostas} resposta(s) de ${uso.pacientes} paciente(s), com os resultados e gráficos delas.`);
    if (uso.pendentes) partes.push(`Ele sai de ${uso.pendentes} ${uso.pendentes === 1 ? 'link ainda não respondido' : 'links ainda não respondidos'}.`);
    partes.push('Não dá para desfazer.');
    return partes.join(' ');
  };

  const grade = (titulo: string, qs: Questionario[], acoes: (q: Questionario) => React.ReactNode) => (visao === 'barras' ? (
    <Paper variant="outlined">
      <List aria-label={titulo} disablePadding>
        {qs.map((q) => <Barra key={q.id} q={q} acoes={acoes(q)} />)}
      </List>
    </Paper>
  ) : (
    <Grid container spacing={2}>
      {qs.map((q) => <Grid key={q.id} size={{ xs: 12, md: 6, lg: 4 }}><Cartao q={q} acoes={acoes(q)} /></Grid>)}
    </Grid>
  ));

  const textoDeTeste = async () => {
    await preencherTextoDeTeste(repo);
    await carregar();
  };

  const ativos = lista.filter((q) => !q.oculto);
  const removidos = lista.filter((q) => q.oculto);
  const validados = ativos.filter((q) => q.validado && q.situacao !== 'requer_licenca');
  const licenciados = ativos.filter((q) => q.situacao === 'requer_licenca');
  const daClinica = ativos.filter((q) => !q.validado);

  return (
    <Stack spacing={3}>
      {erro && <Alert severity="error" onClose={() => setErro('')}>{erro}</Alert>}
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h5">Questionários</Typography>
        <Stack direction="row" gap={1} alignItems="center">
          <ToggleButtonGroup size="small" exclusive value={visao} onChange={(_, v) => mudarVisao(v)} aria-label="Modo de visualização">
            <ToggleButton value="cartoes" aria-label="Ver em cartões"><ViewModuleIcon fontSize="small" /></ToggleButton>
            <ToggleButton value="barras" aria-label="Ver em barras"><ViewListIcon fontSize="small" /></ToggleButton>
          </ToggleButtonGroup>
          <Button variant="contained" color="secondary" onClick={() => navegar('/questionarios/novo')}>Novo questionário</Button>
        </Stack>
      </Stack>

      <section>
        <Typography variant="h6" component="h2" gutterBottom>Validados</Typography>
        <Alert severity="info" sx={{ mb: 2 }}>
          Perguntas, valores e pontuação já estão prontos e travados. Falta só colar o texto oficial (da referência ou do site do detentor)
          uma vez. Depois disso, o questionário fica disponível para envio.
        </Alert>
        {validados.some((q) => q.situacao === 'requer_texto') && (
          <Alert severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={textoDeTeste}>Preencher com texto de teste</Button>}>
            Para testar antes de ter o texto oficial, preencha o que falta com um texto genérico de teste. O que você já colou é mantido.
          </Alert>
        )}
        {grade('Validados', validados, (q) => (
          <>
            <Button size="small" variant="outlined" color="secondary" onClick={() => navegar(`/questionarios/${q.id}/texto`)}>Texto oficial</Button>
            <Button size="small" onClick={() => duplicar(q)} disabled={q.situacao !== 'pronto'}>Duplicar</Button>
            {gerir(q)}
          </>
        ))}
      </section>

      <section>
        <Typography variant="h6" component="h2" gutterBottom>Da clínica</Typography>
        {daClinica.length === 0 ? <Typography color="text.secondary">Nenhum questionário próprio ainda.</Typography> : grade('Da clínica', daClinica, (q) => (
          <>
            <Button size="small" variant="outlined" color="secondary" onClick={() => navegar(`/questionarios/${q.id}`)}>Editar</Button>
            <Button size="small" onClick={() => setRenomeando({ q, nome: q.nome })}>Renomear</Button>
            <Button size="small" color="error" onClick={() => pedirExclusao(q)}>Excluir</Button>
          </>
        ))}
      </section>

      <section>
        <Typography variant="h6" component="h2" gutterBottom>Requer licença</Typography>
        {grade('Requer licença', licenciados, gerir)}
      </section>

      {removidos.length > 0 && (
        <section>
          <Typography variant="h6" component="h2" gutterBottom>Removidos da lista</Typography>
          <Typography variant="body2" color="text.secondary" mb={2}>
            Não aparecem para envio. Respostas e links já enviados continuam valendo.
          </Typography>
          {grade('Removidos da lista', removidos, (q) => (
            <Button size="small" variant="outlined" color="secondary" onClick={() => acao(() => repo.ocultarQuestionario(q.id, false))}>Restaurar</Button>
          ))}
        </section>
      )}

      <Dialog open={!!renomeando} onClose={() => setRenomeando(null)} fullWidth maxWidth="sm">
        <DialogTitle>Renomear questionário</DialogTitle>
        <DialogContent>
          <TextField autoFocus fullWidth margin="dense" label="Nome" value={renomeando?.nome ?? ''}
            onChange={(e) => setRenomeando((r) => r && { ...r, nome: e.target.value })} />
          {renomeando?.q.validado && (
            <Typography variant="body2" color="text.secondary" mt={1}>Muda só o nome mostrado. Perguntas e pontuação continuam as mesmas.</Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setRenomeando(null)}>Cancelar</Button>
          <Button variant="contained" color="secondary" disabled={!renomeando?.nome.trim()}
            onClick={() => { const r = renomeando!; setRenomeando(null); acao(() => repo.renomearQuestionario(r.q.id, r.nome)); }}>Salvar</Button>
        </DialogActions>
      </Dialog>
      <Confirmar
        aberto={!!excluindo}
        titulo="Excluir questionário"
        texto={textoExclusao()}
        aoCancelar={() => setExcluindo(null)}
        aoConfirmar={async () => {
          try {
            await repo.excluirQuestionario(excluindo!.q.id);
          } catch (e) {
            setErro((e as Error).message);
          }
          setExcluindo(null);
          carregar();
        }}
      />
    </Stack>
  );
}
