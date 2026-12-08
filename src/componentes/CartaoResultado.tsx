import { Box, Chip, LinearProgress, Paper, Stack, Typography } from '@mui/material';
import type { Questionario, Resposta } from '../dominio/tipos';
import { corClassificacao } from '../tema';
import { dataBr } from '../util/cpf';
import GraficoEvolucao from './GraficoEvolucao';
import MapaCorporal from './MapaCorporal';

/** Escalas que já vêm de 0 a 100 e ficam bem como barras. */
const EM_PERCENTUAL = new Set(['SPADI', 'RAND36', 'KOOS', 'HOOS', 'ODI']);

export function Classificacoes({ r }: { r: Resposta }) {
  const lista = [r.resultado.classificacao, ...Object.entries(r.resultado.classificacoes ?? {})
    .filter(([, c]) => c !== r.resultado.classificacao).map(([s, c]) => `${s}: ${c}`)].filter(Boolean) as string[];
  if (lista.length === 0) return null;
  return (
    <Stack direction="row" gap={1} flexWrap="wrap">
      {lista.map((c) => <Chip key={c} label={c} color={corClassificacao(c)} size="small" />)}
    </Stack>
  );
}

export function Numeros({ q, r }: { q: Questionario; r: Resposta }) {
  const todas = Object.entries(r.resultado.subescalas);
  // Uma única subescala igual ao total só repetiria o número.
  const subs = r.resultado.total !== undefined && todas.length === 1 ? [] : todas;
  const barras = EM_PERCENTUAL.has(q.codigo);
  return (
    <Stack spacing={0.75}>
      {r.resultado.total !== undefined && (
        <Typography variant="h4" component="p" fontWeight={700}>
          {r.resultado.total}{q.codigo === 'ODI' || q.codigo === 'SPADI' ? '%' : ''}
          <Typography component="span" variant="body2" color="text.secondary" ml={1}>total</Typography>
        </Typography>
      )}
      {subs.map(([nome, v]) => (
        <Box key={nome}>
          <Stack direction="row" justifyContent="space-between">
            <Typography variant="body2">{nome === 'Funcao' ? 'Função' : nome}</Typography>
            <Typography variant="body2" fontWeight={600}>{v}</Typography>
          </Stack>
          {barras && <LinearProgress variant="determinate" value={Math.max(0, Math.min(100, v))} sx={{ height: 6, borderRadius: 3 }} color="secondary" />}
        </Box>
      ))}
      {r.resultado.detalhes && <Typography variant="caption" color="text.secondary">{r.resultado.detalhes}</Typography>}
    </Stack>
  );
}

export default function CartaoResultado({ q, respostas }: { q: Questionario; respostas: Resposta[] }) {
  const ultima = respostas[respostas.length - 1];
  const idTitulo = `cartao-${q.id}`;
  const mapa = q.versoes.find((v) => v.numero === ultima.versao)?.itens.find((i) => i.tipo === 'mapa_corporal');
  const marcadas = mapa ? ultima.respostas[mapa.id] : null;
  return (
    <Paper component="section" aria-labelledby={idTitulo} sx={{ p: 2.5, height: '100%' }} className="cartao">
      <Typography id={idTitulo} variant="h6" component="h3" gutterBottom>{q.nome}</Typography>
      <Typography variant="caption" color="text.secondary" display="block" mb={1}>
        Última resposta: {dataBr(ultima.respondidoEm)} · {respostas.length} resposta(s)
      </Typography>
      <Stack spacing={1.5}>
        <Classificacoes r={ultima} />
        <Numeros q={q} r={ultima} />
        {mapa && Array.isArray(marcadas) && <MapaCorporal regioes={mapa.regioes ?? []} valor={marcadas as number[]} leitura />}
        {respostas.length >= 2 && (
          <Box>
            <Typography variant="subtitle2">Evolução</Typography>
            <GraficoEvolucao respostas={respostas} />
          </Box>
        )}
      </Stack>
    </Paper>
  );
}
