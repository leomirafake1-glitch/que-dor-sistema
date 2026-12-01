import { Box, Chip, Stack, Typography } from '@mui/material';
import type { KeyboardEvent } from 'react';
import { CORES } from '../tema';

type Elipse = { cx: number; cy: number; rx: number; ry: number };

/** Largura de cada boneco no desenho; as costas ficam à direita, deslocadas. */
const LARG = 200;
const DESLOC_COSTAS = 220;

/**
 * Onde cada região aparece. Coordenadas dentro de um boneco de 200 de largura.
 * Frente: o lado direito do paciente fica à esquerda de quem olha; nas costas, à direita.
 * A mesma região pode aparecer nas duas vistas (ombro, braço, coxa…): marcar uma marca a outra.
 */
const FORMAS: Record<string, { frente?: Elipse; costas?: Elipse }> = {
  'Mandíbula direita': { frente: { cx: 91, cy: 57, rx: 6, ry: 5 } },
  'Mandíbula esquerda': { frente: { cx: 109, cy: 57, rx: 6, ry: 5 } },
  'Pescoço': { frente: { cx: 100, cy: 78, rx: 7, ry: 5 }, costas: { cx: 100, cy: 78, rx: 8, ry: 6 } },
  'Ombro direito': { frente: { cx: 72, cy: 97, rx: 13, ry: 7 }, costas: { cx: 128, cy: 97, rx: 13, ry: 7 } },
  'Ombro esquerdo': { frente: { cx: 128, cy: 97, rx: 13, ry: 7 }, costas: { cx: 72, cy: 97, rx: 13, ry: 7 } },
  'Tórax': { frente: { cx: 100, cy: 128, rx: 24, ry: 19 } },
  'Abdome': { frente: { cx: 100, cy: 180, rx: 22, ry: 19 } },
  'Parte superior das costas': { costas: { cx: 100, cy: 132, rx: 25, ry: 22 } },
  'Parte inferior das costas': { costas: { cx: 100, cy: 188, rx: 22, ry: 15 } },
  'Braço direito': { frente: { cx: 55, cy: 142, rx: 7, ry: 23 }, costas: { cx: 145, cy: 142, rx: 7, ry: 23 } },
  'Braço esquerdo': { frente: { cx: 145, cy: 142, rx: 7, ry: 23 }, costas: { cx: 55, cy: 142, rx: 7, ry: 23 } },
  'Antebraço direito': { frente: { cx: 46, cy: 206, rx: 6, ry: 21 }, costas: { cx: 154, cy: 206, rx: 6, ry: 21 } },
  'Antebraço esquerdo': { frente: { cx: 154, cy: 206, rx: 6, ry: 21 }, costas: { cx: 46, cy: 206, rx: 6, ry: 21 } },
  'Quadril direito': { frente: { cx: 73, cy: 228, rx: 7, ry: 11 }, costas: { cx: 114, cy: 236, rx: 13, ry: 14 } },
  'Quadril esquerdo': { frente: { cx: 127, cy: 228, rx: 7, ry: 11 }, costas: { cx: 86, cy: 236, rx: 13, ry: 14 } },
  'Coxa direita': { frente: { cx: 84, cy: 300, rx: 11, ry: 30 }, costas: { cx: 116, cy: 300, rx: 11, ry: 30 } },
  'Coxa esquerda': { frente: { cx: 116, cy: 300, rx: 11, ry: 30 }, costas: { cx: 84, cy: 300, rx: 11, ry: 30 } },
  'Perna direita': { frente: { cx: 87, cy: 384, rx: 8, ry: 28 }, costas: { cx: 113, cy: 384, rx: 8, ry: 28 } },
  'Perna esquerda': { frente: { cx: 113, cy: 384, rx: 8, ry: 28 }, costas: { cx: 87, cy: 384, rx: 8, ry: 28 } },
};

/** Metade direita (de quem olha) do contorno, de cima para baixo; a outra metade é o espelho. */
const MEIO_CONTORNO: [number, number][] = [
  [109, 61], [110, 84], [128, 91], [145, 98], [151, 114], [155, 150], [158, 178], [162, 214], [165, 246],
  [172, 260], [175, 278], [168, 290], [160, 279], [156, 262], [152, 248], [145, 210], [140, 176], [137, 140],
  [134, 128], [132, 162], [128, 198], [134, 234], [131, 300], [125, 350], [127, 388], [118, 424], [125, 438],
  [107, 441], [106, 424], [104, 388], [104, 350], [103, 300], [100, 262],
];

/** Pontos → caminho suave (Catmull-Rom), fechado. */
function suave(pts: [number, number][]): string {
  const n = pts.length;
  const p = (i: number) => pts[(i + n) % n];
  let d = `M${p(0)[0]},${p(0)[1]}`;
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0]},${p2[1]}`;
  }
  return `${d} Z`;
}

// O ponto do meio (entre as pernas) não se repete; o espelho volta até o pescoço do outro lado.
const CONTORNO = suave([...MEIO_CONTORNO, ...[...MEIO_CONTORNO].reverse().slice(1).map(([x, y]) => [LARG - x, y] as [number, number])]);

function Boneco({ x, titulo, lados }: { x: number; titulo: string; lados: [string, string] }) {
  const linha = '#7a8794';
  return (
    <g transform={`translate(${x} 0)`} aria-hidden>
      <text x={LARG / 2} y={12} textAnchor="middle" fontSize={12} fontWeight={600} fill={CORES.ardosia}>{titulo}</text>
      <path d={CONTORNO} fill="#fff" stroke={linha} strokeWidth={1.5} strokeLinejoin="round" />
      <ellipse cx={100} cy={42} rx={19} ry={24} fill="#fff" stroke={linha} strokeWidth={1.5} />
      <text x={18} y={30} fontSize={10} fill="#6b7280">{lados[0]}</text>
      <text x={LARG - 18} y={30} fontSize={10} fill="#6b7280" textAnchor="end">{lados[1]}</text>
    </g>
  );
}

interface Props {
  regioes: string[];
  valor: number[];
  onChange?: (indices: number[]) => void;
  /** Somente leitura (relatórios). */
  leitura?: boolean;
}

export default function MapaCorporal({ regioes, valor, onChange, leitura }: Props) {
  const alternar = (i: number) => {
    if (leitura || !onChange) return;
    onChange(valor.includes(i) ? valor.filter((x) => x !== i) : [...valor, i].sort((a, b) => a - b));
  };
  const tecla = (e: KeyboardEvent, i: number) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      alternar(i);
    }
  };
  const semForma = regioes.map((r, i) => ({ r, i })).filter(({ r }) => !FORMAS[r]);

  const regiao = (r: string, i: number, vista: 'frente' | 'costas', principal: boolean) => {
    const f = FORMAS[r]?.[vista];
    if (!f) return null;
    const marcado = valor.includes(i);
    const dx = vista === 'costas' ? DESLOC_COSTAS : 0;
    // Cada região tem um só botão acessível (o da primeira vista em que aparece); a outra forma é só um atalho de clique.
    const acessivel = principal && !leitura;
    return (
      <g key={`${r}-${vista}`} style={{ cursor: leitura ? 'default' : 'pointer' }} onClick={() => alternar(i)}
        {...(acessivel
          ? { role: 'button', tabIndex: 0, 'aria-label': r, 'aria-pressed': marcado, onKeyDown: (e: KeyboardEvent) => tecla(e, i) }
          : principal ? { role: 'img', 'aria-label': r } : { 'aria-hidden': true })}>
        <title>{r}</title>
        <ellipse cx={f.cx + dx} cy={f.cy} rx={f.rx} ry={f.ry}
          fill={marcado ? CORES.salvia : '#c9ced4'} fillOpacity={marcado ? 0.9 : 0.55}
          stroke={marcado ? CORES.salviaEscura : 'none'} strokeWidth={1.5} />
        <text x={f.cx + dx} y={f.cy + 3.5} textAnchor="middle" fontSize={f.rx < 8 ? 8 : 10} fontWeight={600}
          fill={marcado ? '#fff' : '#4b5563'} style={{ pointerEvents: 'none' }}>{i + 1}</text>
      </g>
    );
  };

  return (
    <Stack spacing={1} alignItems="center">
      <Box component="svg" viewBox={`0 0 ${DESLOC_COSTAS + LARG} 450`} sx={{ width: '100%', maxWidth: 440, '& g[role=button]:focus-visible ellipse': { stroke: CORES.terracota, strokeWidth: 3 } }}
        role="group" aria-label="Mapa corporal">
        <Boneco x={0} titulo="Frente" lados={['D', 'E']} />
        <Boneco x={DESLOC_COSTAS} titulo="Costas" lados={['E', 'D']} />
        {regioes.map((r, i) => regiao(r, i, 'frente', !!FORMAS[r]?.frente))}
        {regioes.map((r, i) => regiao(r, i, 'costas', !FORMAS[r]?.frente))}
      </Box>
      {semForma.length > 0 && (
        <Stack direction="row" flexWrap="wrap" gap={1} justifyContent="center">
          {semForma.map(({ r, i }) => (
            <Chip key={r} label={r} color={valor.includes(i) ? 'success' : 'default'} onClick={leitura ? undefined : () => alternar(i)}
              aria-pressed={valor.includes(i)} />
          ))}
        </Stack>
      )}
      <Typography variant="caption" color="text.secondary" textAlign="center">
        {valor.length === 0 ? 'Toque nas áreas onde sente dor (pode marcar quantas quiser). D = direito, E = esquerdo.' : `Marcadas: ${valor.map((i) => regioes[i]).join(', ')}`}
      </Typography>
    </Stack>
  );
}
