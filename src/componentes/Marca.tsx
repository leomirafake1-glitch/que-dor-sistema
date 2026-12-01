import { Box, Typography } from '@mui/material';
import { CORES } from '../tema';

/** Logotipo em texto: "Que" em ardósia e "Dor" em terracota, com três pontos da paleta. */
export default function Marca({ tamanho = 'h6', claro = false }: { tamanho?: 'h5' | 'h6'; claro?: boolean }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }} aria-label="QueDor">
      <Box aria-hidden sx={{ display: 'flex', gap: '3px' }}>
        {[CORES.ardosiaClara, CORES.salvia, CORES.terracotaClara].map((c) => (
          <Box key={c} sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: c }} />
        ))}
      </Box>
      <Typography variant={tamanho} component="span" fontWeight={800} sx={{ letterSpacing: 0.3 }}>
        <Box component="span" sx={{ color: claro ? '#fff' : CORES.ardosia }}>Que</Box>
        <Box component="span" sx={{ color: claro ? CORES.terracotaClara : CORES.terracota }}>Dor</Box>
      </Typography>
    </Box>
  );
}
