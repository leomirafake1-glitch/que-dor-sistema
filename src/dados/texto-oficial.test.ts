import { RepositorioLocal } from './local';
import { calcular, VALIDADOS, porCodigo } from '../questionarios';

const novo = () => new RepositorioLocal(calcular, VALIDADOS);

it('validado começa como requer_texto e não pode ser enviado', async () => {
  const repo = novo();
  const p = await repo.salvarPaciente({ nome: 'Ana', cpf: '529.982.247-25', email: '', telefone: '', nascimento: '1990-01-01', sexo: 'F', profissionalId: 'x' });
  await expect(repo.criarPedido(p.id, [porCodigo('DN4').id])).rejects.toThrow('não está disponível');
});

it('colar o texto oficial completo deixa o questionário pronto, sem mudar valores', async () => {
  const repo = novo();
  const dn4 = porCodigo('DN4');
  const itens = Object.fromEntries(dn4.versoes[0].itens.map((i, k) => [i.id, { enunciado: `Pergunta ${k + 1}` }]));
  await repo.salvarTextoOficial(dn4.id, { instrucoes: 'Leia', itens });
  const q = (await repo.listarQuestionarios()).find((x) => x.id === dn4.id)!;
  expect(q.situacao).toBe('pronto');
  expect(q.validado).toBe(true);
  expect(q.versoes[0].itens[0].enunciado).toBe('Pergunta 1');
  expect(q.versoes[0].instrucoes).toBe('Leia');
  expect(q.versoes[0].pontuacao).toEqual(dn4.versoes[0].pontuacao);
});

it('texto parcial mantém requer_texto', async () => {
  const repo = novo();
  const dn4 = porCodigo('DN4');
  await repo.salvarTextoOficial(dn4.id, { instrucoes: '', itens: { [dn4.versoes[0].itens[0].id]: { enunciado: 'Só uma' } } });
  expect((await repo.listarQuestionarios()).find((x) => x.id === dn4.id)!.situacao).toBe('requer_texto');
});

it('rótulos de opção trocam o texto mas mantêm o valor', async () => {
  const repo = novo();
  const odi = porCodigo('ODI');
  const primeiro = odi.versoes[0].itens[0];
  await repo.salvarTextoOficial(odi.id, { instrucoes: '', itens: { [primeiro.id]: { enunciado: 'Dor', opcoes: ['a', 'b', 'c', 'd', 'e', 'f'] } } });
  const item = (await repo.listarQuestionarios()).find((x) => x.id === odi.id)!.versoes[0].itens[0];
  expect(item.opcoes!.map((o) => o.rotulo)).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
  expect(item.opcoes!.map((o) => o.valor)).toEqual(primeiro.opcoes!.map((o) => o.valor));
});

it('recusa número errado de opções e questionário não validado', async () => {
  const repo = novo();
  const odi = porCodigo('ODI');
  await expect(repo.salvarTextoOficial(odi.id, { instrucoes: '', itens: { [odi.versoes[0].itens[0].id]: { enunciado: 'x', opcoes: ['a'] } } }))
    .rejects.toThrow('6 opções');
  await expect(repo.salvarTextoOficial('nao-existe', { instrucoes: '', itens: {} })).rejects.toThrow();
});

it('enunciados sem os rótulos das opções mantém requer_texto', async () => {
  const repo = novo();
  const odi = porCodigo('ODI');
  const so = Object.fromEntries(odi.versoes[0].itens.map((i) => [i.id, { enunciado: 'x' }]));
  await repo.salvarTextoOficial(odi.id, { instrucoes: '', itens: so });
  expect((await repo.listarQuestionarios()).find((q) => q.id === odi.id)!.situacao).toBe('requer_texto');
  const completo = Object.fromEntries(odi.versoes[0].itens.map((i) => [i.id, { enunciado: 'x', opcoes: i.opcoes!.map((_, k) => `op ${k}`) }]));
  await repo.salvarTextoOficial(odi.id, { instrucoes: '', itens: completo });
  expect((await repo.listarQuestionarios()).find((q) => q.id === odi.id)!.situacao).toBe('pronto');
});
