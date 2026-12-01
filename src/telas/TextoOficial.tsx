import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Alert, Box, Button, Divider, Paper, Stack, TextField, Typography } from '@mui/material';
import type { Questionario } from '../dominio/tipos';
import type { TextoOficial as Texto } from '../dados/local';
import { useDados } from '../dados/contexto';
import { distribuirColagem, INSTRUCOES_TESTE } from '../questionarios/texto';
import { limparLinhas } from '../questionarios/importar';
import { lerArquivo } from '../questionarios/lerArquivo';
import ConferirImportacao from '../componentes/ConferirImportacao';

export default function TextoOficial() {
  const { id = '' } = useParams();
  const { repo } = useDados();
  const navegar = useNavigate();
  const [q, setQ] = useState<Questionario | null>(null);
  const [t, setT] = useState<Texto>({ instrucoes: '', itens: {} });
  const [colagem, setColagem] = useState('');
  const [msg, setMsg] = useState<{ tipo: 'success' | 'warning' | 'error'; texto: string } | null>(null);
  const [importadas, setImportadas] = useState<string[] | null>(null);
  const [lendo, setLendo] = useState(false);

  useEffect(() => {
    (async () => {
      const achado = (await repo.listarQuestionarios()).find((x) => x.id === id && x.validado && x.versoes.length > 0);
      setQ(achado ?? null);
      setT(await repo.textoOficial(id));
    })();
  }, [repo, id]);

  if (!q) return <Alert severity="error">Questionário validado não encontrado.</Alert>;
  const itens = q.versoes[0].itens;

  const enunciado = (itemId: string) => t.itens[itemId]?.enunciado ?? '';
  const setItem = (itemId: string, mud: Partial<{ enunciado: string; opcoes: string[]; cabecalho: string }>) =>
    setT({ ...t, itens: { ...t.itens, [itemId]: { ...t.itens[itemId], enunciado: enunciado(itemId), ...mud } } });

  const distribuir = () => {
    const r = distribuirColagem(itens, colagem, t);
    setT(r.texto);
    const pendentes = r.marcadores ? ` ${r.marcadores} linha(s) <...> do modelo ainda sem texto: mantive o que já havia.` : '';
    if (r.usadas > 0 && r.marcadores >= r.usadas) {
      setMsg({ tipo: 'error', texto: 'Nada foi preenchido: todas as linhas coladas ainda são do modelo (<...>). Abra o arquivo, troque cada linha <...> pelo texto do PDF, salve, copie o arquivo INTEIRO (Ctrl+A, Ctrl+C) e cole aqui de novo.' });
      return;
    }
    const semEscala = /<resposta \d+ da escala/.test(colagem) && !/^\s*@escala\s*$/im.test(colagem);
    if (semEscala) {
      setMsg({ tipo: 'warning', texto: `A linha @escala não veio na colagem, então as respostas comuns não foram repetidas. Copie o arquivo inteiro (Ctrl+A, Ctrl+C). Usei ${r.usadas} de ${r.esperadas} linhas.${pendentes}` });
      return;
    }
    setMsg(r.usadas === r.esperadas && r.sobraram === 0
      ? { tipo: r.marcadores ? 'warning' : 'success', texto: `Linhas encaixadas (${r.usadas}).${pendentes} Confira abaixo e salve.` }
      : { tipo: 'warning', texto: `Usei ${r.usadas} de ${r.esperadas} linhas esperadas${r.sobraram ? ` e sobraram ${r.sobraram}` : ''}.${pendentes} Confira abaixo antes de salvar.` });
  };

  const abrirConferencia = (linhas: string[]) => {
    if (linhas.length === 0) {
      setMsg({ tipo: 'error', texto: 'Não encontrei texto nesse arquivo. Se for um PDF de imagem (escaneado), o texto precisa ser digitado.' });
      return;
    }
    setMsg(null);
    setImportadas(linhas);
  };

  const importarArquivo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const arquivo = e.target.files?.[0];
    e.target.value = '';
    if (!arquivo) return;
    setLendo(true);
    try {
      abrirConferencia(await lerArquivo(arquivo));
    } catch (erro) {
      setMsg({ tipo: 'error', texto: `Não consegui ler o arquivo: ${(erro as Error).message}` });
    } finally {
      setLendo(false);
    }
  };

  const salvar = async () => {
    try {
      const salvo = await repo.salvarTextoOficial(id, t);
      const faltam = itens.filter((i) => !t.itens[i.id]?.enunciado.trim()).length;
      setMsg(salvo.situacao === 'pronto'
        ? { tipo: 'success', texto: 'Texto salvo. Pronto para envio.' }
        : { tipo: 'warning', texto: `Texto salvo. Ainda faltam ${faltam} enunciado(s) para liberar o envio.` });
    } catch (e) {
      setMsg({ tipo: 'error', texto: (e as Error).message });
    }
  };

  return (
    <Stack spacing={2}>
      <Typography variant="h5">{q.nome}</Typography>
      <Typography variant="body2" color="text.secondary">{q.referencia}</Typography>
      {t.instrucoes === INSTRUCOES_TESTE && <Alert severity="warning">Este questionário está com texto de teste. Cole o texto oficial para usar com pacientes.</Alert>}
      <Alert severity="info">
        Copie o texto da versão brasileira validada (referência acima). Aqui você muda só o texto: a ordem, os valores e a pontuação ficam travados.
      </Alert>
      <Paper sx={{ p: 2 }}>
        <Typography fontWeight={600}>Importar automaticamente</Typography>
        <Typography variant="body2" color="text.secondary">
          Escolha o arquivo do questionário (.docx, .pdf ou .txt) ou cole abaixo o texto copiado do PDF. O app lê no seu
          computador (nada é enviado), encaixa as linhas nos campos e abre uma tela para você conferir antes de salvar.
        </Typography>
        <Stack direction="row" spacing={1} mt={1.5} flexWrap="wrap" useFlexGap>
          <Button variant="contained" color="secondary" component="label" disabled={lendo}>
            {lendo ? 'Lendo o arquivo…' : 'Importar arquivo'}
            <input hidden type="file" accept=".docx,.pdf,.txt" onChange={importarArquivo} />
          </Button>
          <Button variant="outlined" color="secondary" disabled={!colagem.trim()} onClick={() => abrirConferencia(limparLinhas(colagem))}>
            Importar o texto colado abaixo
          </Button>
        </Stack>
      </Paper>
      {importadas && (
        <ConferirImportacao aberto q={q} base={t} linhas={importadas} aoFechar={() => setImportadas(null)}
          aoAplicar={(novo) => {
            setT(novo);
            setImportadas(null);
            setMsg({ tipo: 'success', texto: 'Campos preenchidos pela importação. Confira abaixo e clique em "Salvar texto".' });
          }} />
      )}
      <Paper sx={{ p: 2 }}>
        <TextField fullWidth multiline minRows={3} label="Colar o questionário inteiro"
          helperText="Use o modelo do questionário em docs/modelos-questionarios (ou, na ordem: o enunciado de cada pergunta numa linha e, logo abaixo, uma linha para cada opção dela (Sim/Não não precisa). Linhas em branco e com # são ignoradas; numeração do PDF é removida)." value={colagem}
          onChange={(e) => setColagem(e.target.value)} />
        <Box textAlign="right" mt={1}><Button onClick={distribuir} disabled={!colagem.trim()}>Distribuir nos campos</Button></Box>
      </Paper>
      <Paper sx={{ p: { xs: 2, md: 3 } }}>
        <TextField fullWidth multiline minRows={2} label="Instruções ao paciente" value={t.instrucoes}
          onChange={(e) => setT({ ...t, instrucoes: e.target.value })} sx={{ mb: 3 }} />
        <Stack spacing={3} divider={<Divider flexItem />}>
          {itens.map((i, k) => (
            <Box key={i.id}>
              <Typography variant="overline" color="text.secondary">
                Item {k + 1}{i.secao ? ` · ${i.secao}` : ''}{i.subescala ? ` · ${i.subescala}` : ''} · {i.tipo === 'sim_nao' ? 'Sim (1) / Não (0)' : i.tipo === 'mapa_corporal' ? 'Mapa corporal (19 regiões)' : i.tipo === 'escala' ? `Régua ${i.min}–${i.max} (${i.rotuloMin} … ${i.rotuloMax})` : 'Escolha'}
              </Typography>
              {(i.secao !== itens[k - 1]?.secao || t.itens[i.id]?.cabecalho) && (
                <TextField fullWidth multiline size="small" sx={{ mb: 1 }} label="Cabeçalho acima desta pergunta (opcional)"
                  value={t.itens[i.id]?.cabecalho ?? ''} onChange={(e) => setItem(i.id, { cabecalho: e.target.value })} />
              )}
              <TextField fullWidth multiline label={`Enunciado do item ${k + 1}`} value={enunciado(i.id)}
                onChange={(e) => setItem(i.id, { enunciado: e.target.value })} />
              {i.tipo === 'escala' && (
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} mt={1} pl={{ md: 4 }}>
                  {[`Ponta ${i.min} (mínimo)`, `Ponta ${i.max} (máximo)`].map((rotulo, j) => (
                    <TextField key={j} size="small" fullWidth label={rotulo} placeholder={j ? i.rotuloMax : i.rotuloMin}
                      value={t.itens[i.id]?.opcoes?.[j] ?? ''}
                      onChange={(e) => {
                        const ops = [...(t.itens[i.id]?.opcoes ?? ['', ''])];
                        ops[j] = e.target.value;
                        setItem(i.id, { opcoes: ops });
                      }} />
                  ))}
                </Stack>
              )}
              {i.opcoes && (
                <Stack spacing={1} mt={1} pl={{ md: 4 }}>
                  {i.opcoes.map((o, j) => (
                    <TextField key={j} size="small" label={`Opção ${j + 1} (vale ${o.valor})`}
                      value={t.itens[i.id]?.opcoes?.[j] ?? ''}
                      onChange={(e) => {
                        const ops = [...(t.itens[i.id]?.opcoes ?? i.opcoes!.map(() => ''))];
                        ops[j] = e.target.value;
                        setItem(i.id, { opcoes: ops });
                      }} />
                  ))}
                </Stack>
              )}
            </Box>
          ))}
        </Stack>
      </Paper>
      {msg && <Alert severity={msg.tipo}>{msg.texto}</Alert>}
      <Stack direction="row" spacing={1} justifyContent="flex-end">
        <Button color="inherit" onClick={() => navegar('/questionarios')}>Voltar</Button>
        <Button variant="contained" color="secondary" onClick={salvar}>Salvar texto</Button>
      </Stack>
    </Stack>
  );
}
