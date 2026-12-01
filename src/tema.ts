import { createTheme, type ThemeOptions } from '@mui/material/styles';

/** Paleta QueDor: ardósia, terracota, sálvia e creme. */
export const CORES = {
  ardosia: '#4f6378', // títulos, menu, cabeçalho de tabela (texto branco: contraste 6,3:1)
  ardosiaClara: '#7a8ea3',
  terracota: '#b9552d', // botões de ação (texto branco: contraste 4,8:1)
  terracotaClara: '#e07b4f',
  salvia: '#a3ab7a',
  salviaEscura: '#66713f',
  creme: '#f4f2ea',
};

const opcoes: ThemeOptions = {
  palette: {
    primary: { main: CORES.ardosia },
    secondary: { main: CORES.terracota, contrastText: '#fff' },
    success: { main: CORES.salviaEscura, contrastText: '#fff' },
    warning: { main: '#b7791f', contrastText: '#fff' },
    background: { default: CORES.creme },
    text: { primary: '#2f3a45' },
  },
  typography: { fontFamily: 'Roboto, "Segoe UI", Arial, sans-serif', button: { fontWeight: 600 } },
  shape: { borderRadius: 8 },
  components: {
    MuiTableCell: { styleOverrides: { head: { backgroundColor: CORES.ardosia, color: '#fff', fontWeight: 600 } } },
    MuiButton: { defaultProps: { disableElevation: true } },
    MuiListItemButton: {
      styleOverrides: { root: { '&.Mui-selected': { backgroundColor: 'rgba(163,171,122,0.22)', borderRight: `3px solid ${CORES.terracota}` } } },
    },
    MuiLinearProgress: { styleOverrides: { colorSecondary: { backgroundColor: 'rgba(163,171,122,0.3)' } } },
  },
};

export const tema = createTheme(opcoes);

/** Mesmo tema com outra cor primária (destaque de cada questionário na tela do paciente). */
export const temaComDestaque = (cor: string) => createTheme(opcoes, { palette: { primary: { main: cor } } });

/** Cor do chip conforme a classificação. */
export function corClassificacao(c?: string): 'error' | 'warning' | 'success' | 'default' {
  if (!c) return 'default';
  if (/positivo|alto|inv[aá]lido|aleijado|intensa|neurop[aá]tica|baixa/i.test(c)) return 'error';
  if (/moderad|m[eé]dio/i.test(c)) return 'warning';
  return 'success';
}
