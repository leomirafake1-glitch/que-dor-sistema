import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Alert, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Stack, TextField,
} from '@mui/material';
import Grid from '@mui/material/Grid2';
import type { Profissional } from '../dominio/tipos';
import { useDados } from '../dados/contexto';
import { ErroDados } from '../dados/repositorio';
import TabelaGenerica from '../componentes/TabelaGenerica';
import Confirmar from '../componentes/Confirmar';
import { mascararCpf, mascararTelefone } from '../util/cpf';

const VAZIO = { nome: '', cpf: '', email: '', telefone: '', cep: '', endereco: '', cidade: '', uf: '', conselho: '', admin: false, senha: '' };
type Form = typeof VAZIO & { id?: string };

function ProfissionalForm({ inicial, aoFechar }: { inicial: Form | null; aoFechar: (salvo: boolean) => void }) {
  const { repo, atualizarSessao } = useDados();
  const [f, setF] = useState<Form>(VAZIO);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState('');
  useEffect(() => { setF(inicial ?? VAZIO); setErros({}); setErro(''); }, [inicial]);

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    setErros({}); setErro('');
    try {
      await repo.salvarProfissional({ ...f, ...(f.senha ? { senha: f.senha } : { senha: undefined }) });
      await atualizarSessao();
      aoFechar(true);
    } catch (err) {
      if (err instanceof ErroDados && err.campo) setErros({ [err.campo]: err.message });
      else setErro((err as Error).message);
    }
  };

  const campo = (k: Exclude<keyof typeof VAZIO, 'admin'>, rotulo: string, md = 6, mascara?: (v: string) => string, extra: object = {}) => (
    <Grid size={{ xs: 12, md }}>
      <TextField fullWidth label={rotulo} value={f[k]} error={!!erros[k]} helperText={erros[k]}
        onChange={(e) => setF({ ...f, [k]: mascara ? mascara(e.target.value) : e.target.value })} {...extra} />
    </Grid>
  );

  return (
    <Dialog open={!!inicial} onClose={() => aoFechar(false)} maxWidth="md" fullWidth>
      <form onSubmit={salvar} noValidate>
        <DialogTitle>{f.id ? 'Editar profissional' : 'Cadastrar profissional'}</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ pt: 1 }}>
            {campo('nome', 'Nome', 6, undefined, { required: true })}
            {campo('cpf', 'CPF/CNPJ', 6, mascararCpf, { required: true })}
            {campo('email', 'E-mail', 6, undefined, { required: true, type: 'email' })}
            {campo('telefone', 'Telefone', 6, mascararTelefone)}
            {campo('conselho', 'Conselho regional e número', 6)}
            {campo('cep', 'CEP', 6)}
            {campo('endereco', 'Endereço', 6)}
            {campo('cidade', 'Cidade', 4)}
            {campo('uf', 'UF', 2)}
            {campo('senha', f.id ? 'Senha nova (deixe em branco para manter)' : 'Senha (mín. 6 caracteres)', 6, undefined,
              { type: 'password', autoComplete: 'new-password', required: !f.id })}
            <Grid size={{ xs: 12, md: 6 }}>
              <FormControlLabel control={<Checkbox checked={f.admin} onChange={(e) => setF({ ...f, admin: e.target.checked })} />}
                label="Administrador (gerencia equipe e questionários)" />
              {erros.admin && <Alert severity="error">{erros.admin}</Alert>}
            </Grid>
          </Grid>
          {erro && <Alert severity="error" sx={{ mt: 2 }}>{erro}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => aoFechar(false)}>Cancelar</Button>
          <Button type="submit" variant="contained" color="secondary">Salvar</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export default function Equipe() {
  const { repo, usuario } = useDados();
  const [lista, setLista] = useState<Profissional[]>([]);
  const [editando, setEditando] = useState<Form | null>(null);
  const [excluindo, setExcluindo] = useState<Profissional | null>(null);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => setLista(await repo.listarProfissionais()), [repo]);
  useEffect(() => { carregar(); }, [carregar]);

  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-around" spacing={1}>
        <Button variant="outlined" color="inherit" onClick={carregar}>Atualizar lista de profissionais</Button>
        <Button variant="contained" color="secondary" onClick={() => setEditando({ ...VAZIO })}>Cadastrar novo profissional</Button>
      </Stack>
      {erro && <Alert severity="error" onClose={() => setErro('')}>{erro}</Alert>}
      <TabelaGenerica<Profissional>
        linhas={lista}
        chave={(p) => p.id}
        nome={(p) => p.nome}
        colunas={[
          { id: 'nome', rotulo: 'Nome', valor: (p) => p.nome },
          { id: 'cpf', rotulo: 'CPF/CNPJ', valor: (p) => p.cpf },
          { id: 'email', rotulo: 'E-mail', valor: (p) => p.email, esconderNoCelular: true },
          { id: 'cep', rotulo: 'CEP', valor: (p) => p.cep, esconderNoCelular: true },
          { id: 'endereco', rotulo: 'Endereço', valor: (p) => p.endereco, esconderNoCelular: true },
          { id: 'cidade', rotulo: 'Cidade', valor: (p) => p.cidade, esconderNoCelular: true },
          { id: 'uf', rotulo: 'UF', valor: (p) => p.uf, esconderNoCelular: true },
          { id: 'conselho', rotulo: 'Conselho Regional', valor: (p) => p.conselho, esconderNoCelular: true },
          { id: 'telefone', rotulo: 'Telefone', valor: (p) => p.telefone, esconderNoCelular: true },
          { id: 'perfil', rotulo: 'Perfil', valor: (p) => (p.admin ? 'Administrador' : 'Profissional') },
        ]}
        aoVer={(p) => setEditando({ ...p, senha: '' })}
        aoExcluir={setExcluindo}
      />
      <ProfissionalForm inicial={editando} aoFechar={(salvo) => { setEditando(null); if (salvo) carregar(); }} />
      <Confirmar
        aberto={!!excluindo}
        titulo="Excluir profissional"
        texto={`Excluir ${excluindo?.nome}? Ele não conseguirá mais entrar no sistema.`}
        aoCancelar={() => setExcluindo(null)}
        aoConfirmar={async () => {
          const alvo = excluindo!;
          setExcluindo(null);
          try {
            if (alvo.id === usuario?.id && lista.filter((p) => p.admin).length > 1) throw new Error('Não é possível excluir o próprio usuário.');
            await repo.excluirProfissional(alvo.id);
            carregar();
          } catch (e) {
            setErro((e as Error).message);
          }
        }}
      />
    </Stack>
  );
}
