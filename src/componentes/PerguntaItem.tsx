import { useState } from 'react';
import { Box, Button, Divider, FormControl, FormControlLabel, FormLabel, Radio, RadioGroup, Slider, Stack, TextField, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import type { Item, ValorResposta } from '../dominio/tipos';
import MapaCorporal from './MapaCorporal';

interface Props {
  item: Item;
  numero: number;
  valor: ValorResposta | undefined;
  onChange: (v: ValorResposta) => void;
}

/** Opção em forma de cartão: borda e fundo na cor de destaque quando marcada. */
const cartao = {
  m: 0,
  px: 1.5,
  py: 0.75,
  border: 1,
  borderColor: 'divider',
  borderRadius: 2,
  bgcolor: 'background.paper',
  transition: 'border-color .15s, background-color .15s',
  '&:hover': { borderColor: 'primary.light' },
  '&:has(.Mui-checked)': {
    borderColor: 'primary.main',
    bgcolor: (t: { palette: { primary: { main: string } } }) => alpha(t.palette.primary.main, 0.1),
    '& .MuiFormControlLabel-label': { fontWeight: 600 },
  },
} as const;

export default function PerguntaItem({ item, numero, valor, onChange }: Props) {
  // Índice escolhido: opções podem repetir valor (ex.: SBST item 9), então guardamos o índice para marcar.
  const [indice, setIndice] = useState<number | null>(() =>
    item.opcoes && typeof valor === 'number' ? item.opcoes.findIndex((o) => o.valor === valor) : null,
  );
  const idRotulo = `rotulo-${item.id}`;
  const titulo = (
    <FormLabel id={idRotulo} sx={{ color: 'text.primary', fontWeight: item.grupo ? 400 : 600, fontSize: '1.05rem', mb: item.grupo ? 0 : 1.5, '&.Mui-focused': { color: 'text.primary' } }}>
      {item.grupo ? '' : `${numero}. `}{item.enunciado}{item.obrigatorio ? ' *' : ''}
    </FormLabel>
  );

  if (item.tipo === 'texto') {
    return (
      <FormControl fullWidth>
        {titulo}
        <TextField multiline minRows={2} value={typeof valor === 'string' ? valor : ''} onChange={(e) => onChange(e.target.value)}
          slotProps={{ htmlInput: { 'aria-labelledby': idRotulo } }} />
      </FormControl>
    );
  }

  if (item.tipo === 'lista') {
    const campos = item.campos ?? [];
    const vazia = () => campos.map(() => '');
    const linhas = Array.isArray(valor) && Array.isArray(valor[0]) ? (valor as string[][]) : [vazia()];
    const mudar = (k: number, j: number, x: string) => onChange(linhas.map((l, a) => (a === k ? l.map((y, b) => (b === j ? x : y)) : l)));
    return (
      <FormControl fullWidth>
        {titulo}
        <Stack spacing={2} divider={<Divider flexItem />}>
          {linhas.map((l, k) => (
            <Stack key={k} spacing={1}>
              {campos.map((c, j) => (
                <TextField key={j} variant="standard" fullWidth label={c} value={l[j] ?? ''} onChange={(e) => mudar(k, j, e.target.value)}
                  slotProps={{ htmlInput: { 'aria-label': `${c} (${k + 1})` } }} />
              ))}
              {linhas.length > 1 && (
                <Box textAlign="right"><Button size="small" color="inherit" onClick={() => onChange(linhas.filter((_, a) => a !== k))}>Remover</Button></Box>
              )}
            </Stack>
          ))}
        </Stack>
        <Box textAlign="center" mt={2}>
          <Button disabled={linhas.length >= 50} onClick={() => onChange([...linhas, vazia()])}>Adicionar mais</Button>
        </Box>
      </FormControl>
    );
  }

  if (item.tipo === 'mapa_corporal') {
    return (
      <FormControl fullWidth>
        {titulo}
        <MapaCorporal regioes={item.regioes ?? []} valor={Array.isArray(valor) ? (valor as number[]) : []} onChange={onChange} />
      </FormControl>
    );
  }

  if (item.tipo === 'escala') {
    const min = item.min ?? 0;
    const max = item.max ?? 10;
    const tocado = typeof valor === 'number';
    return (
      <FormControl fullWidth>
        {titulo}
        <Box sx={{ px: { xs: 1.5, sm: 2 }, pt: 4 }}>
          <Slider
            aria-labelledby={idRotulo}
            min={min}
            max={max}
            step={1}
            marks={Array.from({ length: max - min + 1 }, (_, k) => ({ value: min + k, label: String(min + k) }))}
            value={tocado ? valor : min}
            valueLabelDisplay={tocado ? 'on' : 'off'}
            onChange={(_, v) => onChange(v as number)}
            sx={{
              height: 8,
              '& .MuiSlider-thumb': { width: 26, height: 26, ...(tocado ? {} : { opacity: 0.35 }) },
              '& .MuiSlider-track': tocado ? {} : { display: 'none' },
              '& .MuiSlider-markLabel': { fontSize: '0.8rem' },
              '& .MuiSlider-valueLabel': { bgcolor: 'primary.main', fontWeight: 700 },
            }}
          />
        </Box>
        <Stack direction="row" justifyContent="space-between" mt={1}>
          <Typography variant="caption" color="text.secondary">{item.rotuloMin}</Typography>
          {!tocado && <Typography variant="caption" color="text.secondary">Toque na régua para responder</Typography>}
          <Typography variant="caption" color="text.secondary" textAlign="right">{item.rotuloMax}</Typography>
        </Stack>
      </FormControl>
    );
  }

  const opcoes = item.tipo === 'sim_nao' ? [{ rotulo: 'Sim', valor: 1 }, { rotulo: 'Não', valor: 0 }] : item.opcoes ?? [];
  const selecionado = item.tipo === 'escolha' ? indice : opcoes.findIndex((o) => o.valor === valor);
  const linha = item.tipo === 'sim_nao';

  return (
    <FormControl fullWidth>
      {titulo}
      <RadioGroup
        row={linha}
        aria-labelledby={idRotulo}
        value={selecionado === null || selecionado < 0 ? '' : String(selecionado)}
        onChange={(e) => {
          const k = Number(e.target.value);
          setIndice(k);
          onChange(opcoes[k].valor);
        }}
        sx={{ gap: 1, flexWrap: linha ? 'nowrap' : undefined }}
      >
        {opcoes.map((o, k) => (
          <FormControlLabel key={k} value={String(k)} control={<Radio />} label={o.rotulo}
            sx={{ ...cartao, ...(linha ? { flex: 1, maxWidth: 180 } : {}) }} />
        ))}
      </RadioGroup>
    </FormControl>
  );
}

export function respondido(item: Item, v: ValorResposta | undefined): boolean {
  if (v === null || v === undefined) return false;
  if (typeof v === 'string') return v.trim() !== '';
  if (item.tipo === 'lista') return Array.isArray(v) && (v as string[][]).some((l) => l.some((x) => x.trim()));
  return true;
}
