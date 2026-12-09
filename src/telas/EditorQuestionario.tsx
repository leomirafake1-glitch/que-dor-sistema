import { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  Alert, Box, Button, Checkbox, Divider, FormControlLabel, IconButton, MenuItem, Paper, Stack, TextField, Tooltip, Typography,
} from '@mui/material';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import DeleteIcon from '@mui/icons-material/Delete';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import type { Faixa, Item, PontuacaoConfiguravel, Questionario, Regra, Respostas, TipoItem } from '../dominio/tipos';
import { naoPontua } from '../dominio/tipos';
import { useDados } from '../dados/contexto';
import { REGIOES_FM } from '../questionarios/regioes';
import PerguntaItem from '../componentes/PerguntaItem';

type FaixaTxt = { de: string; ate: string; rotulo: string };
interface RegraTxt { regra: Regra; faixas: FaixaTxt[] }

const TIPOS: { v: TipoItem; r: string }[] = [
  { v: 'escala', r: 'Escala numérica' },
  { v: 'escolha', r: 'Múltipla escolha' },
  { v: 'sim_nao', r: 'Sim / Não' },
  { v: 'texto', r: 'Texto livre (não pontua)' },
  { v: 'mapa_corporal', r: 'Mapa corporal' },
  { v: 'lista', r: 'Lista com linhas repetíveis (não pontua)' },
];
const REGRAS: { v: Regra; r: string }[] = [
  { v: 'soma', r: 'Soma' }, { v: 'media', r: 'Média' }, { v: 'percentual', r: 'Percentual (% do máximo)' },
];

const novoItem = (): Item => ({
  id: `i${Math.random().toString(36).slice(2, 9)}`, tipo: 'escala', enunciado: '', min: 0, max: 10, obrigatorio: true, subescala: 'Total',
});

const paraTxt = (f?: Faixa[]): FaixaTxt[] => (f ?? []).map((x) => ({ de: String(x.de), ate: String(x.ate), rotulo: x.rotulo }));

function FaixasEditor({ nome, valor, onChange }: { nome: string; valor: RegraTxt; onChange: (v: RegraTxt) => void }) {
  return (
    <Paper variant="outlined" sx={{ p: 2 }} role="group" aria-label={`Subescala ${nome}`}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
        <Typography fontWeight={600} sx={{ minWidth: 140 }}>{nome}</Typography>
        <TextField select size="small" label="Cálculo" value={valor.regra} sx={{ minWidth: 220 }}
          onChange={(e) => onChange({ ...valor, regra: e.target.value as Regra })}>
          {REGRAS.map((r) => <MenuItem key={r.v} value={r.v}>{r.r}</MenuItem>)}
        </TextField>
      </Stack>
      <Stack spacing={1} mt={1.5}>
        {valor.faixas.map((f, k) => (
          <Stack key={k} direction="row" spacing={1} role="group" aria-label={`Faixa ${k + 1}`} alignItems="center">
            <TextField size="small" label="De" value={f.de} inputMode="decimal" sx={{ width: 90 }}
              onChange={(e) => onChange({ ...valor, faixas: valor.faixas.map((x, j) => (j === k ? { ...x, de: e.target.value } : x)) })} />
            <TextField size="small" label="Até" value={f.ate} inputMode="decimal" sx={{ width: 90 }}
              onChange={(e) => onChange({ ...valor, faixas: valor.faixas.map((x, j) => (j === k ? { ...x, ate: e.target.value } : x)) })} />
            <TextField size="small" label="Rótulo do resultado" value={f.rotulo} sx={{ flex: 1 }}
              onChange={(e) => onChange({ ...valor, faixas: valor.faixas.map((x, j) => (j === k ? { ...x, rotulo: e.target.value } : x)) })} />
            <IconButton aria-label={`Remover faixa ${k + 1}`} onClick={() => onChange({ ...valor, faixas: valor.faixas.filter((_, j) => j !== k) })}>
              <DeleteIcon />
            </IconButton>
          </Stack>
        ))}
        <Box><Button size="small" onClick={() => onChange({ ...valor, faixas: [...valor.faixas, { de: '', ate: '', rotulo: '' }] })}>Adicionar faixa</Button></Box>
      </Stack>
    </Paper>
  );
}

function ItemEditor({ item, n, total, onChange, onMover, onRemover, extras, onBloco, onCopiar }: {
  item: Item; n: number; total: number; onChange: (i: Item) => void; onMover: (d: -1 | 1) => void; onRemover: () => void;
  /** Réguas 2, 3... desta pergunta (itens seguintes do mesmo grupo). */
  extras: Item[]; onBloco: (principal: Item, extras: Item[]) => void; onCopiar: () => void;
}) {
  const mudarTipo = (tipo: TipoItem) => {
    const base: Item = { id: item.id, tipo, enunciado: item.enunciado, obrigatorio: item.obrigatorio, subescala: naoPontua(tipo) ? undefined : item.subescala ?? 'Total', secao: item.secao, cabecalho: item.cabecalho };
    if (tipo === 'lista') base.campos = ['Nome do tratamento', 'Quando iniciou?', 'Qual a dose/frequência do tratamento?'];
    if (tipo === 'escala') Object.assign(base, { min: 0, max: 10 });
    if (tipo === 'escolha') base.opcoes = [{ rotulo: '', valor: 0 }, { rotulo: '', valor: 1 }];
    if (tipo === 'mapa_corporal') base.regioes = REGIOES_FM;
    onChange(base);
  };
  const num = (v: string) => (v === '' ? 0 : Number(v));
  return (
    <Paper variant="outlined" sx={{ p: 2 }} role="group" aria-label={`Pergunta ${n}`}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
        <Typography fontWeight={600}>Pergunta {n}</Typography>
        <Box>
          <Tooltip title="Subir"><span><IconButton aria-label="Subir" disabled={n === 1} onClick={() => onMover(-1)}><ArrowUpwardIcon /></IconButton></span></Tooltip>
          <Tooltip title="Descer"><span><IconButton aria-label="Descer" disabled={n === total} onClick={() => onMover(1)}><ArrowDownwardIcon /></IconButton></span></Tooltip>
          <Tooltip title="Duplicar esta pergunta logo abaixo"><IconButton aria-label="Duplicar pergunta" onClick={onCopiar}><ContentCopyIcon /></IconButton></Tooltip>
          <Tooltip title="Remover"><span><IconButton aria-label="Remover pergunta" disabled={total === 1} onClick={onRemover}><DeleteIcon /></IconButton></span></Tooltip>
        </Box>
      </Stack>
      <Stack spacing={2}>
        {item.grupo ? (
          <TextField fullWidth multiline label="Pergunta (frase em cima das réguas)" value={item.cabecalho ?? ''}
            onChange={(e) => onChange({ ...item, cabecalho: e.target.value })} />
        ) : (
          <TextField fullWidth multiline label="Enunciado" value={item.enunciado} onChange={(e) => onChange({ ...item, enunciado: e.target.value })} />
        )}
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField select size="small" label="Tipo" value={item.tipo} sx={{ minWidth: 200 }} onChange={(e) => mudarTipo(e.target.value as TipoItem)}>
            {TIPOS.map((t) => <MenuItem key={t.v} value={t.v}>{t.r}</MenuItem>)}
          </TextField>
          {!naoPontua(item.tipo) && (
            <TextField size="small" label="Subescala" value={item.subescala ?? ''} helperText="Itens com a mesma subescala são somados juntos"
              onChange={(e) => onChange({ ...item, subescala: e.target.value })} />
          )}
          <FormControlLabel control={<Checkbox checked={item.obrigatorio} onChange={(e) => onChange({ ...item, obrigatorio: e.target.checked })} />} label="Obrigatória" />
        </Stack>
        {item.tipo === 'escala' && (
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField size="small" label="Mínimo" value={item.min ?? ''} inputMode="numeric" sx={{ width: 110 }} onChange={(e) => onChange({ ...item, min: num(e.target.value) })} />
            <TextField size="small" label="Máximo" value={item.max ?? ''} inputMode="numeric" sx={{ width: 110 }} onChange={(e) => onChange({ ...item, max: num(e.target.value) })} />
            <TextField size="small" label="Rótulo do mínimo" value={item.rotuloMin ?? ''} onChange={(e) => onChange({ ...item, rotuloMin: e.target.value })} />
            <TextField size="small" label="Rótulo do máximo" value={item.rotuloMax ?? ''} onChange={(e) => onChange({ ...item, rotuloMax: e.target.value })} />
          </Stack>
        )}
        {item.tipo === 'escala' && (
          item.grupo ? (
            <Stack spacing={1} role="group" aria-label="Réguas desta pergunta">
              <Typography variant="body2" color="text.secondary">Réguas desta pergunta (todas na mesma tela, com a mesma escala):</Typography>
              {[item, ...extras].map((x, k) => (
                <Stack key={x.id} direction="row" spacing={1} alignItems="center">
                  <TextField size="small" fullWidth label={`Régua ${k + 1}`} placeholder="Ex.: Humor" value={x.enunciado}
                    onChange={(e) => (k === 0 ? onChange({ ...item, enunciado: e.target.value })
                      : onBloco(item, extras.map((y) => (y.id === x.id ? { ...y, enunciado: e.target.value } : y))))} />
                  <IconButton aria-label={`Remover régua ${k + 1}`} disabled={k === 0}
                    onClick={() => (extras.length === 1
                      ? onBloco({ ...item, grupo: undefined, enunciado: item.enunciado || (item.cabecalho ?? ''), cabecalho: item.enunciado ? item.cabecalho : undefined }, [])
                      : onBloco(item, extras.filter((y) => y.id !== x.id)))}><DeleteIcon /></IconButton>
                </Stack>
              ))}
              <Box><Button size="small" onClick={() => onBloco(item, [...extras, { ...item, id: novoItem().id, enunciado: '', cabecalho: undefined }])}>Adicionar outra régua</Button></Box>
            </Stack>
          ) : (
            <Box><Button size="small" variant="outlined" onClick={() => onBloco({ ...item, grupo: item.id, cabecalho: item.enunciado, enunciado: '' }, [{ ...item, id: novoItem().id, enunciado: '', cabecalho: undefined, grupo: item.id }])}>
              Várias réguas nesta pergunta</Button></Box>
          )
        )}
        {item.tipo === 'escolha' && (
          <Stack spacing={1}>
            {(item.opcoes ?? []).map((o, k) => (
              <Stack key={k} direction="row" spacing={1} alignItems="center">
                <TextField size="small" label={`Opção ${k + 1}`} value={o.rotulo} sx={{ flex: 1 }}
                  onChange={(e) => onChange({ ...item, opcoes: item.opcoes!.map((x, j) => (j === k ? { ...x, rotulo: e.target.value } : x)) })} />
                <TextField size="small" label="Valor" value={o.valor} inputMode="decimal" sx={{ width: 90 }}
                  onChange={(e) => onChange({ ...item, opcoes: item.opcoes!.map((x, j) => (j === k ? { ...x, valor: num(e.target.value) } : x)) })} />
                <IconButton aria-label={`Remover opção ${k + 1}`} disabled={item.opcoes!.length <= 2}
                  onClick={() => onChange({ ...item, opcoes: item.opcoes!.filter((_, j) => j !== k) })}><DeleteIcon /></IconButton>
              </Stack>
            ))}
            <Box><Button size="small" onClick={() => onChange({ ...item, opcoes: [...(item.opcoes ?? []), { rotulo: '', valor: item.opcoes?.length ?? 0 }] })}>Adicionar opção</Button></Box>
          </Stack>
        )}
        {item.tipo === 'lista' && (
          <Stack spacing={1}>
            <Typography variant="body2" color="text.secondary">Campos de cada linha. O paciente preenche uma linha e pode clicar em "Adicionar mais".</Typography>
            {(item.campos ?? []).map((c, k) => (
              <Stack key={k} direction="row" spacing={1} alignItems="center">
                <TextField size="small" label={`Campo ${k + 1}`} value={c} sx={{ flex: 1 }}
                  onChange={(e) => onChange({ ...item, campos: item.campos!.map((x, j) => (j === k ? e.target.value : x)) })} />
                <IconButton aria-label={`Remover campo ${k + 1}`} disabled={item.campos!.length <= 1}
                  onClick={() => onChange({ ...item, campos: item.campos!.filter((_, j) => j !== k) })}><DeleteIcon /></IconButton>
              </Stack>
            ))}
            <Box><Button size="small" onClick={() => onChange({ ...item, campos: [...(item.campos ?? []), ''] })}>Adicionar campo</Button></Box>
          </Stack>
        )}
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField size="small" label="Tela (opcional)" value={item.secao ?? ''} sx={{ minWidth: 200 }}
            helperText="Perguntas seguidas com o mesmo nome aparecem juntas numa tela só"
            onChange={(e) => onChange({ ...item, secao: e.target.value || undefined })} />
          {!item.grupo && <TextField size="small" fullWidth multiline label="Texto acima da pergunta (opcional)" value={item.cabecalho ?? ''}
            helperText='Ex.: "Marque na escala de 0 a 10 o quanto a dor interferiu na sua:"'
            onChange={(e) => onChange({ ...item, cabecalho: e.target.value || undefined })} />}
        </Stack>
        {item.tipo === 'mapa_corporal' && (
          <Typography variant="body2" color="text.secondary">O paciente marca regiões no desenho do corpo (19 regiões). Pontua o número de regiões marcadas.</Typography>
        )}
      </Stack>
    </Paper>
  );
}

export default function EditorQuestionario() {
  const { id = 'novo' } = useParams();
  const { repo } = useDados();
  const navegar = useNavigate();
  const [q, setQ] = useState<Questionario | null>(null);
  const [itens, setItens] = useState<Item[]>([novoItem()]);
  const [respPrevia, setRespPrevia] = useState<Respostas>({});
  const [regras, setRegras] = useState<Record<string, RegraTxt>>({});
  const [usarTotal, setUsarTotal] = useState(false);
  const [total, setTotal] = useState<RegraTxt>({ regra: 'soma', faixas: [] });
  const [meta, setMeta] = useState({ nome: '', descricao: '', instrucoes: '' });
  const [msg, setMsg] = useState<{ tipo: 'success' | 'error'; texto: string } | null>(null);
  const [previa, setPrevia] = useState(false);
  const [validadoRedir, setValidadoRedir] = useState(false);

  useEffect(() => {
    if (id === 'novo') return;
    (async () => {
      const achado = (await repo.listarQuestionarios()).find((x) => x.id === id);
      if (!achado) { setMsg({ tipo: 'error', texto: 'Questionário não encontrado.' }); return; }
      if (achado.validado) { setValidadoRedir(true); return; }
      const v = achado.versoes[achado.versoes.length - 1];
      setQ(achado);
      setMeta({ nome: achado.nome, descricao: achado.descricao, instrucoes: v.instrucoes });
      setItens(v.itens);
      if (v.pontuacao.tipo === 'configuravel') {
        setRegras(Object.fromEntries(v.pontuacao.subescalas.map((s) => [s.nome, { regra: s.regra, faixas: paraTxt(s.faixas) }])));
        setUsarTotal(!!v.pontuacao.total);
        if (v.pontuacao.total) setTotal({ regra: v.pontuacao.total.regra, faixas: paraTxt(v.pontuacao.total.faixas) });
      }
    })();
  }, [repo, id]);

  const subescalas = useMemo(
    () => [...new Set(itens.filter((i) => !naoPontua(i.tipo) && i.subescala?.trim()).map((i) => i.subescala!.trim()))],
    [itens],
  );

  if (validadoRedir) return <Navigate to={`/questionarios/${id}/texto`} replace />;

  const regraDe = (nome: string): RegraTxt => regras[nome] ?? { regra: 'soma', faixas: [] };

  const converter = (r: RegraTxt): { regra: Regra; faixas?: Faixa[] } => {
    const faixas = r.faixas
      .filter((f) => f.rotulo.trim() || f.de || f.ate)
      .map((f) => {
        const de = Number(f.de.replace(',', '.'));
        const ate = Number(f.ate.replace(',', '.'));
        if (!f.rotulo.trim() || f.de === '' || f.ate === '' || Number.isNaN(de) || Number.isNaN(ate) || de > ate)
          throw new Error('Cada faixa precisa de "De" ≤ "Até" e de um rótulo.');
        return { de, ate, rotulo: f.rotulo.trim() };
      });
    return { regra: r.regra, ...(faixas.length ? { faixas } : {}) };
  };

  const salvar = async () => {
    setMsg(null);
    try {
      if (itens.some((i) => !i.enunciado.trim())) throw new Error('Toda pergunta precisa de enunciado.');
      if (itens.some((i) => i.tipo === 'escala' && (i.min ?? 0) >= (i.max ?? 0))) throw new Error('Na escala, o máximo precisa ser maior que o mínimo.');
      if (itens.some((i) => i.tipo === 'escolha' && (i.opcoes ?? []).some((o) => !o.rotulo.trim()))) throw new Error('Toda opção precisa de texto.');
      if (itens.some((i) => i.tipo === 'lista' && (!i.campos?.length || i.campos.some((c) => !c.trim())))) throw new Error('Todo campo da lista precisa de nome.');
      const pontuacao: PontuacaoConfiguravel = {
        tipo: 'configuravel',
        subescalas: subescalas.map((nome) => ({ nome, ...converter(regraDe(nome)) })),
        ...(usarTotal && subescalas.length > 1 ? { total: converter(total) } : {}),
      };
      const rotulos = [...pontuacao.subescalas.flatMap((s) => s.faixas ?? []), ...(pontuacao.total?.faixas ?? [])].map((f) => f.rotulo);
      const limpos = itens.map((i) => ({ ...i, enunciado: i.enunciado.trim(), subescala: i.subescala?.trim() || undefined }));
      const salvo = await repo.salvarQuestionario({
        id: q?.id ?? '',
        codigo: q?.codigo ?? (meta.nome.normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toUpperCase().slice(0, 20) || 'PROPRIO'),
        nome: meta.nome.trim(),
        descricao: meta.descricao,
        referencia: '',
        validado: false,
        situacao: 'pronto',
        classificacoesPossiveis: [...new Set(rotulos)],
        versoes: [...(q?.versoes ?? []).slice(0, -1), {
          numero: q?.versoes[q.versoes.length - 1]?.numero ?? 1, criadaEm: '', instrucoes: meta.instrucoes, itens: limpos, pontuacao,
        }],
      });
      setQ(salvo);
      setMsg({ tipo: 'success', texto: `Salvo como versão ${salvo.versoes[salvo.versoes.length - 1].numero}.` });
      if (id === 'novo') navegar(`/questionarios/${salvo.id}`, { replace: true });
    } catch (e) {
      setMsg({ tipo: 'error', texto: (e as Error).message });
    }
  };

  // Pergunta = bloco de itens seguidos do mesmo grupo (várias réguas) ou um item só.
  const blocos: [number, number][] = [];
  itens.forEach((i, k) => {
    const ult = blocos[blocos.length - 1];
    if (ult && i.grupo && itens[k - 1].grupo === i.grupo) ult[1] = k + 1;
    else blocos.push([k, k + 1]);
  });
  const mover = (b: number, d: -1 | 1) => {
    const lista = blocos.map(([s, e]) => itens.slice(s, e));
    [lista[b], lista[b + d]] = [lista[b + d], lista[b]];
    setItens(lista.flat());
  };

  return (
    <Stack spacing={2}>
      <Typography variant="h5">{q ? `Editar: ${q.nome}` : 'Novo questionário'}</Typography>
      {q && q.versoes.length > 0 && (
        <Alert severity="info">Se este questionário já tiver respostas, salvar cria uma versão nova. As respostas antigas continuam ligadas à versão em que foram dadas.</Alert>
      )}
      <Paper sx={{ p: { xs: 2, md: 3 } }}>
        <Stack spacing={2}>
          <TextField label="Nome do questionário" required value={meta.nome} onChange={(e) => setMeta({ ...meta, nome: e.target.value })} />
          <TextField label="Descrição (para a equipe)" value={meta.descricao} onChange={(e) => setMeta({ ...meta, descricao: e.target.value })} />
          <TextField label="Instruções ao paciente" multiline minRows={2} value={meta.instrucoes} onChange={(e) => setMeta({ ...meta, instrucoes: e.target.value })} />
        </Stack>
      </Paper>

      <Typography variant="h6">Perguntas</Typography>
      {blocos.map(([s, e], b) => {
        const i = itens[s];
        const extras = itens.slice(s + 1, e);
        // As réguas extras seguem a escala, os rótulos, a subescala e a tela da primeira.
        const bloco = (p: Item, xs: Item[]) => setItens([
          ...itens.slice(0, s), p,
          ...(p.grupo ? xs.map((x) => ({ ...x, tipo: p.tipo, min: p.min, max: p.max, rotuloMin: p.rotuloMin, rotuloMax: p.rotuloMax,
            subescala: p.subescala, obrigatorio: p.obrigatorio, secao: p.secao, grupo: p.grupo })) : xs),
          ...itens.slice(e),
        ]);
        return (
          <ItemEditor key={i.id} item={i} n={b + 1} total={blocos.length} extras={extras}
            onBloco={bloco}
            onChange={(novo) => bloco(novo, novo.grupo ? extras : extras.map((x) => ({ ...x, grupo: undefined })))}
            onMover={(d) => mover(b, d)}
            onRemover={() => setItens([...itens.slice(0, s), ...itens.slice(e)])}
            onCopiar={() => {
              const ids = itens.slice(s, e).map(() => novoItem().id);
              const copia = itens.slice(s, e).map((x, j) => ({ ...x, id: ids[j], ...(x.grupo ? { grupo: ids[0] } : {}) }));
              setItens([...itens.slice(0, e), ...copia, ...itens.slice(e)]);
            }} />
        );
      })}
      <Box><Button variant="outlined" onClick={() => setItens([...itens, novoItem()])}>Adicionar pergunta</Button></Box>

      <Divider />
      <Typography variant="h6">Pontuação</Typography>
      {subescalas.length === 0 && <Typography color="text.secondary">Nenhuma pergunta pontuável (defina a subescala nas perguntas).</Typography>}
      {subescalas.map((nome) => (
        <FaixasEditor key={nome} nome={nome} valor={regraDe(nome)} onChange={(v) => setRegras({ ...regras, [nome]: v })} />
      ))}
      {subescalas.length > 1 && (
        <>
          <FormControlLabel control={<Checkbox checked={usarTotal} onChange={(e) => setUsarTotal(e.target.checked)} />} label="Calcular também um total geral" />
          {usarTotal && <FaixasEditor nome="Total geral" valor={total} onChange={setTotal} />}
        </>
      )}

      {previa && (
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>Pré-visualização (como o paciente vê)</Typography>
          {meta.instrucoes && <Typography color="text.secondary" paragraph>{meta.instrucoes}</Typography>}
          <Stack spacing={3}>{itens.map((i, k) => <Box key={i.id}>{i.cabecalho && <Typography fontWeight={600} mb={1.5} sx={{ whiteSpace: 'pre-wrap' }}>{i.cabecalho}</Typography>}<PerguntaItem item={i} numero={k + 1} valor={respPrevia[i.id]} onChange={(v) => setRespPrevia((r) => ({ ...r, [i.id]: v }))} /></Box>)}</Stack>
        </Paper>
      )}

      {msg && <Alert severity={msg.tipo}>{msg.texto}</Alert>}
      <Stack direction="row" spacing={1} justifyContent="flex-end">
        <Button color="inherit" onClick={() => navegar('/questionarios')}>Voltar</Button>
        <Button onClick={() => setPrevia(!previa)}>{previa ? 'Fechar pré-visualização' : 'Pré-visualizar'}</Button>
        <Button variant="contained" color="secondary" onClick={salvar}>Salvar</Button>
      </Stack>
    </Stack>
  );
}
