import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material';

interface Props {
  aberto: boolean;
  titulo: string;
  texto: string;
  confirmar?: string;
  aoConfirmar: () => void;
  aoCancelar: () => void;
}

export default function Confirmar({ aberto, titulo, texto, confirmar = 'Excluir', aoConfirmar, aoCancelar }: Props) {
  return (
    <Dialog open={aberto} onClose={aoCancelar}>
      <DialogTitle>{titulo}</DialogTitle>
      <DialogContent><DialogContentText>{texto}</DialogContentText></DialogContent>
      <DialogActions>
        <Button onClick={aoCancelar}>Cancelar</Button>
        <Button color="error" variant="contained" onClick={aoConfirmar}>{confirmar}</Button>
      </DialogActions>
    </Dialog>
  );
}
