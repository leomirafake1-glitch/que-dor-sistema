import { useState } from 'react';
import { Alert, Button, Paper, Stack, Typography } from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import EmailIcon from '@mui/icons-material/Email';
import type { Paciente, Pedido } from '../dominio/tipos';
import { dataBr } from '../util/cpf';

export const linkDoPedido = (token: string) => `${window.location.origin}${import.meta.env.BASE_URL}responder/${token}`;

export default function EnviarLink({ pedido, paciente }: { pedido: Pedido; paciente: Paciente }) {
  const [copiado, setCopiado] = useState(false);
  const link = linkDoPedido(pedido.token);
  const primeiroNome = paciente.nome.split(' ')[0];
  const texto = `Olá, ${primeiroNome}! Responda seus questionários: ${link}`;
  const fone = paciente.telefone.replace(/\D/g, '');

  return (
    <Paper variant="outlined" sx={{ p: 2, bgcolor: '#f0fdfa' }}>
      <Typography variant="subtitle2" gutterBottom>Link de resposta (vale até {dataBr(pedido.expiraEm)})</Typography>
      <Typography data-testid="link-resposta" sx={{ wordBreak: 'break-all', fontFamily: 'monospace', mb: 1.5 }}>{link}</Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
        <Button
          startIcon={<ContentCopyIcon />}
          variant="outlined"
          onClick={async () => {
            try { await navigator.clipboard.writeText(link); setCopiado(true); } catch { setCopiado(false); }
          }}
        >
          {copiado ? 'Copiado!' : 'Copiar'}
        </Button>
        <Button
          startIcon={<WhatsAppIcon />}
          variant="outlined"
          color="success"
          href={`https://wa.me/${fone ? `55${fone}` : ''}?text=${encodeURIComponent(texto)}`}
          target="_blank"
          rel="noopener"
        >
          WhatsApp
        </Button>
        <Button
          startIcon={<EmailIcon />}
          variant="outlined"
          href={`mailto:${paciente.email}?subject=${encodeURIComponent('Questionários da clínica')}&body=${encodeURIComponent(texto)}`}
        >
          E-mail
        </Button>
      </Stack>
      <Alert severity="warning" sx={{ mt: 1.5 }}>No modo demonstração, o link só funciona neste navegador.</Alert>
    </Paper>
  );
}
