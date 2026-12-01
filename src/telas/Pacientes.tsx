import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Button, Stack } from '@mui/material';
import type { Paciente, Profissional } from '../dominio/tipos';
import { useDados } from '../dados/contexto';
import TabelaGenerica from '../componentes/TabelaGenerica';
import Confirmar from '../componentes/Confirmar';
import { dataBr } from '../util/cpf';

export default function Pacientes() {
  const { repo } = useDados();
  const navegar = useNavigate();
  const [params] = useSearchParams();
  const busca = params.get('busca') ?? '';
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [profissionais, setProfissionais] = useState<Profissional[]>([]);
  const [excluindo, setExcluindo] = useState<Paciente | null>(null);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    setPacientes(await repo.listarPacientes(busca));
    setProfissionais(await repo.listarProfissionais());
  }, [repo, busca]);

  useEffect(() => { carregar(); }, [carregar]);

  const nomeProf = (id: string) => profissionais.find((p) => p.id === id)?.nome ?? '—';

  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-around" spacing={1}>
        <Button variant="outlined" color="inherit" onClick={carregar}>Atualizar lista de pacientes</Button>
        <Button variant="contained" color="secondary" onClick={() => navegar('/pacientes/novo')}>Cadastrar novo paciente</Button>
      </Stack>
      {erro && <Alert severity="error" onClose={() => setErro('')}>{erro}</Alert>}
      <TabelaGenerica<Paciente>
        linhas={pacientes}
        chave={(p) => p.id}
        nome={(p) => p.nome}
        vazio={busca.trim().length >= 4 ? 'Nenhum paciente encontrado.' : 'Nenhum paciente cadastrado.'}
        colunas={[
          { id: 'nome', rotulo: 'Nome', valor: (p) => p.nome },
          { id: 'email', rotulo: 'E-mail', valor: (p) => p.email, esconderNoCelular: true },
          { id: 'cpf', rotulo: 'CPF', valor: (p) => p.cpf },
          { id: 'telefone', rotulo: 'Telefone', valor: (p) => p.telefone, esconderNoCelular: true },
          { id: 'nascimento', rotulo: 'Nascimento', valor: (p) => dataBr(p.nascimento), esconderNoCelular: true },
          { id: 'sexo', rotulo: 'Sexo', valor: (p) => p.sexo, esconderNoCelular: true },
          { id: 'prof', rotulo: 'Profissional', valor: (p) => nomeProf(p.profissionalId), esconderNoCelular: true },
        ]}
        aoVer={(p) => navegar(`/pacientes/${p.id}`)}
        aoExcluir={setExcluindo}
      />
      <Confirmar
        aberto={!!excluindo}
        titulo="Excluir paciente"
        texto={`Excluir ${excluindo?.nome}? As respostas e os links desse paciente também serão apagados. Não dá para desfazer.`}
        aoCancelar={() => setExcluindo(null)}
        aoConfirmar={async () => {
          try {
            await repo.excluirPaciente(excluindo!.id);
          } catch (e) {
            setErro((e as Error).message);
          }
          setExcluindo(null);
          carregar();
        }}
      />
    </Stack>
  );
}
