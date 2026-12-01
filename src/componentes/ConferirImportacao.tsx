import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppBar, Box, Button, Dialog, IconButton, ToggleButton, ToggleButtonGroup, List, ListItem, ListItemButton, ListItemText, Stack, TextField, Toolbar, Tooltip, Typography,
} from '@mui/material';
import Grid from '@mui/material/Grid2';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import type { Questionario } from '../dominio/tipos';
import type { TextoOficial } from '../dados/local';
import { montarPlano, paraTexto } from '../questionarios/plano';
import { colunasDaTabela, distribuirAuto, soColuna, textoDaLinha } from '../questionarios/importar';

interface Props {
  aberto: boolean;
  q: Questionario;
  base: TextoOficial;
  linhas: string[];
  aoFechar: () => void;
  aoAplicar: (t: TextoOficial) => void;
}

/**
 * Conferência da importação: à esquerda as linhas lidas do arquivo, à direita os campos do questionário já
 * preenchidos pela primeira tentativa. A clínica corrige clicando numa linha (vai para o campo escolhido),
 * recomeçando de outra linha, ou empurrando/puxando os campos a partir de um ponto.
 */
export default function ConferirImportacao({ aberto, q, base, linhas: brutas, aoFechar, aoAplicar }: Props) {
  const campos = useMemo(() => montarPlano(q), [q]);
  const nColunas = useMemo(() => colunasDaTabela(brutas), [brutas]);
  const [coluna, setColuna] = useState<number | null>(null);
  const linhas = useMemo(() => (coluna === null ? brutas : soColuna(brutas, coluna)), [brutas, coluna]);
  const [valores, setValores] = useState<string[]>(() => distribuirAuto(campos, linhas));
  const [sel, setSel] = useState(0);
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => { setValores(distribuirAuto(campos, linhas)); setSel(0); }, [campos, linhas]);

  const usadas = new Set(valores.filter(Boolean));
  const mostrar = (l: string) => l.replace(/	/g, '  ·  ');
  const preenchidos = valores.filter((v) => v.trim()).length;
  const mudar = (k: number, v: string) => setValores((vs) => vs.map((x, y) => (y === k ? v : x)));
  const empurrar = (k: number) => setValores((vs) => [...vs.slice(0, k), '', ...vs.slice(k, -1)]);
  const puxar = (k: number) => setValores((vs) => [...vs.slice(0, k), ...vs.slice(k + 1), '']);
  const usar = (linha: string) => {
    mudar(sel, textoDaLinha(linha));
    const prox = Math.min(sel + 1, campos.length - 1);
    setSel(prox);
    refs.current[prox]?.focus();
  };

  return (
    <Dialog fullScreen open={aberto} onClose={aoFechar} aria-labelledby="titulo-conferir">
      <AppBar position="sticky" color="primary" elevation={0}>
        <Toolbar sx={{ gap: 1, flexWrap: 'wrap' }}>
          <Typography id="titulo-conferir" sx={{ flex: 1 }} fontWeight={600}>Conferir importação · {q.nome}</Typography>
          <Typography variant="body2">{preenchidos} de {campos.length} campos preenchidos</Typography>
          <Button color="inherit" onClick={aoFechar}>Cancelar</Button>
          <Button variant="contained" color="secondary" onClick={() => aoAplicar(paraTexto(q, campos, valores, base))}>Aplicar nos campos</Button>
        </Toolbar>
      </AppBar>
      <Box sx={{ p: { xs: 1.5, md: 3 }, bgcolor: 'background.default', flex: 1 }}>
        <Typography variant="body2" color="text.secondary" mb={2}>
          Confira cada campo. Para corrigir: clique num campo e depois na linha certa à esquerda; use ▶ para recomeçar o encaixe
          a partir de uma linha; ↓ e ↑ empurram ou puxam todos os campos dali para baixo. Campo vazio mantém o texto que já havia.
        </Typography>
        {nColunas > 1 && (
          <Stack direction="row" alignItems="center" spacing={1} mb={2} flexWrap="wrap" useFlexGap>
            <Typography variant="body2">O texto colado é uma tabela. Usar só a coluna:</Typography>
            <ToggleButtonGroup size="small" exclusive value={coluna ?? 'todas'} onChange={(_, v) => v !== null && setColuna(v === 'todas' ? null : v)}>
              <ToggleButton value="todas">Todas</ToggleButton>
              {Array.from({ length: nColunas }, (_, k) => <ToggleButton key={k} value={k}>Coluna {k + 1}</ToggleButton>)}
            </ToggleButtonGroup>
          </Stack>
        )}
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 5 }}>
            <Typography variant="subtitle2" gutterBottom>Linhas do arquivo ({linhas.length})</Typography>
            <List dense aria-label="Linhas do arquivo" sx={{ bgcolor: 'background.paper', borderRadius: 2, maxHeight: { md: '75vh' }, overflow: 'auto' }}>
              {linhas.map((l, k) => (
                <ListItem key={k} disablePadding
                  secondaryAction={(
                    <Tooltip title="Recomeçar o encaixe a partir desta linha">
                      <IconButton edge="end" size="small" aria-label={`Começar daqui: ${mostrar(l)}`}
                        onClick={() => setValores(distribuirAuto(campos, linhas, k))}>
                        <PlayArrowIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}>
                  <ListItemButton onClick={() => usar(l)} aria-label={`Usar: ${mostrar(l)}`} sx={{ pr: 6 }}>
                    <ListItemText primary={mostrar(l)} secondary={`linha ${k + 1}`}
                      slotProps={{ primary: { sx: { color: usadas.has(textoDaLinha(l)) ? 'text.disabled' : 'text.primary' } } }} />
                  </ListItemButton>
                </ListItem>
              ))}
            </List>
          </Grid>
          <Grid size={{ xs: 12, md: 7 }}>
            <Typography variant="subtitle2" gutterBottom>Campos do questionário</Typography>
            <Stack spacing={1.5} sx={{ bgcolor: 'background.paper', borderRadius: 2, p: 2 }}>
              {campos.map((c, k) => (
                <Stack key={k} direction="row" spacing={0.5} alignItems="flex-start"
                  sx={{ pl: c.tipo === 'rotulo' || c.tipo === 'escala' ? 3 : 0, ...(c.tipo === 'cabecalho' ? { pt: 1 } : {}) }}>
                  <TextField fullWidth size="small" multiline label={c.rotulo} value={valores[k]}
                    inputRef={(el) => { refs.current[k] = el; }}
                    onFocus={() => setSel(k)} onChange={(e) => mudar(k, e.target.value)}
                    sx={k === sel ? { '& .MuiOutlinedInput-root': { bgcolor: 'action.hover' } } : undefined} />
                  <IconButton size="small" aria-label={`Empurrar para baixo a partir de ${c.rotulo}`} onClick={() => empurrar(k)}>
                    <ArrowDownwardIcon fontSize="small" />
                  </IconButton>
                  <IconButton size="small" aria-label={`Puxar para cima a partir de ${c.rotulo}`} onClick={() => puxar(k)}>
                    <ArrowUpwardIcon fontSize="small" />
                  </IconButton>
                </Stack>
              ))}
            </Stack>
          </Grid>
        </Grid>
      </Box>
    </Dialog>
  );
}
