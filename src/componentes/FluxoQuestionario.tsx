import { useRef, useState } from 'react';
import { Alert, Box, Button, IconButton, LinearProgress, Paper, Stack, Typography } from '@mui/material';
import { ThemeProvider } from '@mui/material/styles';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import type { Item, Questionario, Respostas, ValorResposta, Versao } from '../dominio/tipos';
import PerguntaItem, { respondido } from './PerguntaItem';
import Marca from './Marca';
import { SeloDemonstracao } from '../telas/Layout';
import { CORES, temaComDestaque } from '../tema';

/** Itens seguidos da mesma seção ficam na mesma tela; os demais, um por tela. */
export function paginar(itens: Item[]): Item[][] {
  const paginas: Item[][] = [];
  for (const i of itens) {
    const ultima = paginas[paginas.length - 1];
    const anterior = ultima?.[ultima.length - 1];
    if ((i.secao && ultima && ultima[0].secao === i.secao) || (i.grupo && anterior?.grupo === i.grupo)) ultima.push(i);
    else paginas.push([i]);
  }
  return paginas;
}

const DESTAQUES = [CORES.ardosia, CORES.terracota, CORES.salviaEscura];

/** Cada questionário ganha uma cor de destaque fixa, escolhida pelo código. */
const comDestaque = (codigo: string) =>
  temaComDestaque(DESTAQUES[[...codigo].reduce((a, c) => a + c.charCodeAt(0), 0) % DESTAQUES.length]);

/** Moldura das telas do paciente: marca no topo e conteúdo centralizado. */
export function Moldura({ children }: { children: React.ReactNode }) {
  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: { xs: 2, md: 4 }, px: 1.5 }}>
      <Box sx={{ maxWidth: 760, mx: 'auto' }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
          <Marca />
          <SeloDemonstracao />
        </Stack>
        {children}
      </Box>
    </Box>
  );
}

interface Props {
  q: Questionario;
  v: Versao;
  /** Grava as respostas; se der erro, a mensagem aparece na tela e o paciente pode tentar de novo. */
  aoEnviar: (respostas: Respostas) => Promise<void>;
  aoSair: () => void;
}

/** Responder um questionário: introdução, uma tela por vez (itens da mesma seção juntos), Finalizar no fim. */
export default function FluxoQuestionario({ q, v, aoEnviar, aoSair }: Props) {
  const [respostas, setRespostas] = useState<Respostas>({});
  const [pagina, setPagina] = useState(-1);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const topo = useRef<HTMLDivElement>(null);

  const paginas = paginar(v.itens);
  const ok = (itens: Item[]) => itens.every((i) => !i.obrigatorio || respondido(i, respostas[i.id]));
  const feitos = v.itens.filter((i) => respondido(i, respostas[i.id])).length;
  const ultima = pagina === paginas.length - 1;
  const irPara = (n: number) => { setPagina(n); topo.current?.scrollIntoView?.({ behavior: 'smooth' }); };
  const enviar = async () => {
    setErro('');
    setEnviando(true);
    const limpas = Object.fromEntries(Object.entries(respostas).filter(([, val]) => val !== null && val !== '' && val !== undefined));
    try {
      await aoEnviar(limpas);
    } catch (e) {
      setErro((e as Error).message);
      setEnviando(false);
    }
  };

  return (
    <ThemeProvider theme={comDestaque(q.codigo)}>
      <Moldura>
        <Paper ref={topo} sx={{ overflow: 'hidden', scrollMarginTop: 16 }}>
          <Stack direction="row" alignItems="center" gap={1} sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', px: 1, py: 1.25 }}>
            <IconButton color="inherit" aria-label="Voltar à lista" onClick={aoSair}><ArrowBackIcon /></IconButton>
            <Typography fontWeight={600} noWrap>{q.nome}</Typography>
          </Stack>
          {pagina < 0 ? (
            <Box sx={{ p: { xs: 3, md: 5 }, textAlign: 'center' }}>
              <Typography variant="overline" color="primary">Questionário</Typography>
              <Typography variant="h5" component="h1" color="primary" fontWeight={700} gutterBottom>{q.nome}</Typography>
              {q.descricao && <Typography sx={{ maxWidth: 560, mx: 'auto' }} paragraph>{q.descricao}</Typography>}
              <Typography variant="body2" color="text.secondary" paragraph>
                {v.itens.length} {v.itens.length === 1 ? 'pergunta' : 'perguntas'} · {paginas.length} {paginas.length === 1 ? 'tela' : 'telas'}
              </Typography>
              <Button variant="contained" size="large" onClick={() => irPara(0)} sx={{ px: 5, my: 2 }}>Começar</Button>
              {q.referencia && <Typography variant="caption" color="text.secondary" display="block" mt={3}>{q.referencia}</Typography>}
            </Box>
          ) : (
            <>
              <LinearProgress variant="determinate" value={((pagina + 1) / paginas.length) * 100} sx={{ height: 6 }}
                aria-label={`Tela ${pagina + 1} de ${paginas.length}`} />
              <Box sx={{ p: { xs: 2, md: 4 } }}>
                <Typography variant="caption" color="text.secondary">Tela {pagina + 1} de {paginas.length} · * obrigatória</Typography>
                {v.instrucoes && <Typography color="text.secondary" variant="body2" mt={1} sx={{ whiteSpace: 'pre-wrap' }}>{v.instrucoes}</Typography>}
                {paginas.map((itens, n) => (
                  <Box key={n} hidden={n !== pagina} mt={2}>
                    {itens[0].secao && <Typography variant="overline" color="primary" fontWeight={700} display="block">{itens[0].secao}</Typography>}
                    <Stack spacing={4} mt={1}>
                      {itens.map((i) => (
                        <Box key={i.id}>
                          {i.cabecalho && <Typography fontWeight={600} mb={1.5} sx={{ whiteSpace: 'pre-wrap' }}>{i.cabecalho}</Typography>}
                          <PerguntaItem item={i} numero={v.itens.indexOf(i) + 1} valor={respostas[i.id]}
                            onChange={(val: ValorResposta) => setRespostas((r) => ({ ...r, [i.id]: val }))} />
                        </Box>
                      ))}
                    </Stack>
                  </Box>
                ))}
                {erro && <Alert severity="error" sx={{ mt: 2 }}>{erro}</Alert>}
                <Stack alignItems="center" spacing={1} mt={4}>
                  {ultima ? (
                    <Button variant="contained" size="large" sx={{ px: 5 }} disabled={enviando || feitos === 0 || !ok(paginas[pagina])} onClick={enviar}>Finalizar</Button>
                  ) : (
                    <Button variant="contained" size="large" sx={{ px: 5 }} disabled={!ok(paginas[pagina])} onClick={() => irPara(pagina + 1)}>Próximo</Button>
                  )}
                  <Button onClick={() => irPara(pagina - 1)}>Anterior</Button>
                </Stack>
              </Box>
            </>
          )}
        </Paper>
      </Moldura>
    </ThemeProvider>
  );
}
