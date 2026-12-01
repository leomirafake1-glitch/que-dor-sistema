import type { Questionario } from '../dominio/tipos';

const lic = (codigo: string, nome: string, detentor: string, descricao: string): Questionario => ({
  id: `lic-${codigo.toLowerCase()}`, codigo, nome, descricao, referencia: '', validado: true,
  situacao: 'requer_licenca', detentor, classificacoesPossiveis: [], versoes: [],
});

/** Sem texto nem estrutura: a clínica cadastra pelo editor depois de obter a licença. */
export const LICENCIADOS: Questionario[] = [
  lic('HAD', 'Escala Hospitalar de Ansiedade e Depressão (HAD)', 'GL Assessment', 'Ansiedade e depressão.'),
  lic('BPI', 'Breve Inventário de Dor (BPI)', 'MD Anderson Cancer Center', 'Intensidade e interferência da dor, com mapa corporal.'),
  lic('IAD', 'Inventário de Atitudes frente à Dor (IAD/SOPA)', 'PAR Inc.', 'Crenças e atitudes sobre a dor.'),
  lic('WOMAC', 'Índice WOMAC de Osteoartrose', 'Dr. Nicholas Bellamy / WOMAC.com', 'Use o KOOS (joelho) ou o HOOS (quadril), que incluem as subescalas do WOMAC.'),
  lic('SF36', 'SF-36 (Qualidade de Vida)', 'QualityMetric / Optum', 'Use o RAND-36, com as mesmas 36 perguntas e uso livre.'),
];
