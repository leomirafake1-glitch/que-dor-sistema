import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Alert, Box, Button, Checkbox, FormControlLabel, LinearProgress, List, ListItem, ListItemText, Paper, Typography,
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import type { Pedido, Questionario, Versao } from '../dominio/tipos';
import type { EstadoPedido } from '../dados/repositorio';
import { useDados } from '../dados/contexto';
import FluxoQuestionario, { Moldura } from '../componentes/FluxoQuestionario';

const MENSAGENS: Record<Exclude<EstadoPedido, 'ok'>, string> = {
  expirado: 'Este link expirou. Peça um novo à clínica.',
  concluido: 'Você já respondeu tudo. Obrigado!',
  inexistente: 'Link inválido.',
};

type Etapa = 'termo' | 'lista' | 'questionario' | 'fim';

export default function Responder() {
  const { token = '' } = useParams();
  const { repo } = useDados();
  const [estado, setEstado] = useState<EstadoPedido | null>(null);
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [questionarios, setQuestionarios] = useState<Questionario[]>([]);
  const [termo, setTermo] = useState('');
  const [aceito, setAceito] = useState(false);
  const [etapa, setEtapa] = useState<Etapa>('termo');
  const [atual, setAtual] = useState<{ q: Questionario; v: Versao } | null>(null);

  const carregar = async () => {
    const r = await repo.pedidoPorToken(token);
    setEstado(r.estado);
    setPedido(r.pedido ?? null);
    setQuestionarios(await repo.listarQuestionarios());
    setTermo(await repo.termo());
    return r;
  };

  useEffect(() => { carregar(); }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  if (estado === null) return <Moldura><LinearProgress /></Moldura>;
  if (etapa === 'fim')
    return (
      <Moldura>
        <Paper sx={{ p: 4, textAlign: 'center' }}>
          <CheckCircleIcon color="success" sx={{ fontSize: 56 }} />
          <Typography variant="h5" mt={1}>Obrigado!</Typography>
          <Typography color="text.secondary">Suas respostas foram enviadas à clínica.</Typography>
        </Paper>
      </Moldura>
    );
  if (estado !== 'ok' || !pedido) return <Moldura><Alert severity={estado === 'concluido' ? 'success' : 'warning'}>{MENSAGENS[estado as Exclude<EstadoPedido, 'ok'>]}</Alert></Moldura>;

  if (etapa === 'termo')
    return (
      <Moldura>
        <Paper sx={{ p: { xs: 2.5, md: 4 } }}>
          <Typography variant="h5" gutterBottom>Bem-vindo(a)!</Typography>
          <Typography color="text.secondary" paragraph>
            A clínica pediu que você responda alguns questionários sobre sua saúde. Leva poucos minutos.
          </Typography>
          <Paper variant="outlined" sx={{ p: 2, bgcolor: '#fafafa', whiteSpace: 'pre-wrap' }}>
            <Typography variant="body2">{termo}</Typography>
          </Paper>
          <FormControlLabel sx={{ mt: 2 }} control={<Checkbox checked={aceito} onChange={(e) => setAceito(e.target.checked)} />}
            label="Li e aceito o termo acima" />
          <Box textAlign="right">
            <Button variant="contained" color="secondary" disabled={!aceito} onClick={() => setEtapa('lista')}>Continuar</Button>
          </Box>
        </Paper>
      </Moldura>
    );

  const versaoDe = (questionarioId: string, versao: number) => {
    const q = questionarios.find((x) => x.id === questionarioId);
    const v = q?.versoes.find((x) => x.numero === versao);
    return q && v ? { q, v } : null;
  };

  if (etapa === 'questionario' && atual) {
    const { q } = atual;
    return (
      <FluxoQuestionario key={q.id} q={q} v={atual.v}
        aoSair={() => { setAtual(null); setEtapa('lista'); }}
        aoEnviar={async (respostas) => {
          await repo.responder(token, q.id, respostas);
          const r = await carregar();
          setAtual(null);
          setEtapa(r.estado === 'concluido' ? 'fim' : 'lista');
        }} />
    );
  }

  return (
    <Moldura>
      <Paper sx={{ p: { xs: 2, md: 4 } }}>
        <Typography variant="h5" gutterBottom>Seus questionários</Typography>
        <List>
          {pedido.itens.map((it) => {
            const qv = versaoDe(it.questionarioId, it.versao);
            if (!qv) return null;
            return (
              <ListItem key={it.questionarioId} divider
                secondaryAction={
                  it.respostaId ? <CheckCircleIcon color="success" aria-label="Respondido" /> : (
                    <Button variant="outlined" color="secondary" aria-label={`Responder ${qv.q.nome}`}
                      onClick={() => { setAtual(qv); setEtapa('questionario'); }}>
                      Responder
                    </Button>
                  )
                }
              >
                <ListItemText primary={qv.q.nome} secondary={it.respostaId ? 'Respondido' : `${qv.v.itens.length} perguntas`} sx={{ pr: 14 }} />
              </ListItem>
            );
          })}
        </List>
      </Paper>
    </Moldura>
  );
}
