import { Box, Divider, Paper, Stack, Typography } from '@mui/material';
import type { Item, Questionario, Resposta, ValorResposta } from '../dominio/tipos';
import { dataBr } from '../util/cpf';
import { Classificacoes, Numeros } from './CartaoResultado';

export function textoDaResposta(item: Item, v: ValorResposta | undefined, regioes?: string[]): string {
  if (v === null || v === undefined || v === '') return '— (em branco)';
  if (item.tipo === 'texto') return String(v);
  if (item.tipo === 'lista') {
    const linhas = Array.isArray(v) ? (v as string[][]) : [];
    if (!linhas.length) return '— (em branco)';
    return linhas.map((l) => l.map((x, j) => (x.trim() ? `${item.campos?.[j] ?? ''}: ${x.trim()}` : '')).filter(Boolean).join(' · ')).join(' | ');
  }
  if (item.tipo === 'sim_nao') return v === 1 ? 'Sim' : 'Não';
  if (item.tipo === 'mapa_corporal') return Array.isArray(v) && v.length ? (v as number[]).map((i) => (regioes ?? item.regioes ?? [])[i]).join(', ') : 'Nenhuma região';
  if (item.tipo === 'escala') return String(v);
  const o = item.opcoes?.find((x) => x.valor === v);
  return o ? `${o.rotulo} (${o.valor})` : String(v);
}

export default function RespostaDetalhe({ q, r, nivelTitulo = 3 }: { q: Questionario; r: Resposta; nivelTitulo?: 2 | 3 }) {
  const versao = q.versoes.find((v) => v.numero === r.versao);
  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }} className="bloco-impressao">
      <Typography variant="h6" component={`h${nivelTitulo}`}>{q.nome}</Typography>
      <Typography variant="caption" color="text.secondary" display="block" mb={2}>
        Respondido em {dataBr(r.respondidoEm)} · Versão {r.versao}
      </Typography>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={3} mb={2}>
        <Box flex={1}><Classificacoes r={r} /><Box mt={1}><Numeros q={q} r={r} /></Box></Box>
      </Stack>
      <Divider sx={{ mb: 2 }} />
      {!versao ? (
        <Typography color="error">A versão {r.versao} deste questionário não existe mais.</Typography>
      ) : (
        <Stack component="ol" spacing={1.25} sx={{ pl: 2.5, m: 0 }}>
          {versao.itens.map((i) => (
            <li key={i.id}>
              <Typography variant="body2">{i.enunciado}</Typography>
              <Typography variant="body2" fontWeight={600}>{textoDaResposta(i, r.respostas[i.id])}</Typography>
            </li>
          ))}
        </Stack>
      )}
    </Paper>
  );
}
