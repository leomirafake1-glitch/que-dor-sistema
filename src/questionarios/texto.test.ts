import { RepositorioLocal } from '../dados/local';
import { calcular, VALIDADOS, LICENCIADOS } from '.';
import { distribuirColagem, limparLinha, preencherTextoDeTeste } from './texto';
import type { Item } from '../dominio/tipos';

const novoRepo = () => new RepositorioLocal(calcular, [...VALIDADOS, ...LICENCIADOS]);

it('texto de teste deixa todos os validados não licenciados prontos', async () => {
  localStorage.clear();
  const repo = novoRepo();
  const n = await preencherTextoDeTeste(repo);
  const qs = (await repo.listarQuestionarios()).filter((q) => q.validado && q.situacao !== 'requer_licenca');
  expect(n).toBe(qs.length);
  expect(qs.every((q) => q.situacao === 'pronto')).toBe(true);
  expect(qs[0].versoes[0].instrucoes).toMatch(/TEXTO DE TESTE/);
});

it('texto de teste não apaga o que a clínica já colou', async () => {
  localStorage.clear();
  const repo = novoRepo();
  const odi = (await repo.listarQuestionarios()).find((q) => q.codigo === 'ODI')!;
  const primeiro = odi.versoes[0].itens[0];
  await repo.salvarTextoOficial(odi.id, { instrucoes: 'Minhas instruções', itens: { [primeiro.id]: { enunciado: 'Meu enunciado' } } });
  await preencherTextoDeTeste(repo);
  const depois = (await repo.listarQuestionarios()).find((q) => q.codigo === 'ODI')!;
  expect(depois.situacao).toBe('pronto');
  expect(depois.versoes[0].instrucoes).toBe('Minhas instruções');
  expect(depois.versoes[0].itens[0].enunciado).toBe('Meu enunciado');
});

it('colagem em bloco: enunciado seguido das opções, na ordem', () => {
  const itens: Item[] = [
    { id: 'a', tipo: 'escolha', enunciado: '', obrigatorio: true, opcoes: [{ rotulo: '', valor: 0 }, { rotulo: '', valor: 1 }] },
    { id: 'b', tipo: 'sim_nao', enunciado: '', obrigatorio: true },
  ];
  const r = distribuirColagem(itens, 'Pergunta A\n  opção x \n\nopção y\nPergunta B\n', { instrucoes: '', itens: {} });
  expect(r.texto.itens).toEqual({ a: { enunciado: 'Pergunta A', opcoes: ['opção x', 'opção y'] }, b: { enunciado: 'Pergunta B' } });
  expect(r).toMatchObject({ usadas: 4, esperadas: 4 });
});

it('colagem ignora comentários do modelo, marcadores restantes e limpa numeração do PDF', () => {
  const itens: Item[] = [
    { id: 'a', tipo: 'escolha', enunciado: '', obrigatorio: true, opcoes: [{ rotulo: '', valor: 0 }, { rotulo: '', valor: 1 }] },
    { id: 'b', tipo: 'escolha', enunciado: '', obrigatorio: true, opcoes: [{ rotulo: '', valor: 0 }, { rotulo: '', valor: 1 }] },
  ];
  const modelo = [
    '# ESCALA X — como pontua: soma',
    '# Item 1',
    '1. Pergunta A',
    'a) ( ) primeira',
    '□ segunda',
    '# Item 2',
    '<cole aqui o enunciado do item 2>',
    '<opção 1 — vale 0>',
    '12) última',
  ].join('\n');
  const r = distribuirColagem(itens, modelo, { instrucoes: '', itens: { b: { enunciado: 'já existia', opcoes: ['x', 'y'] } } });
  expect(r.texto.itens.a).toEqual({ enunciado: 'Pergunta A', opcoes: ['primeira', 'segunda'] });
  expect(r.texto.itens.b).toEqual({ enunciado: 'já existia', opcoes: ['x', 'última'] });
  expect(r).toMatchObject({ usadas: 6, esperadas: 6, sobraram: 0, marcadores: 2 });
});

describe('escala comum (@escala … @fim)', () => {
  const op = (vals: number[]) => vals.map((valor) => ({ rotulo: '', valor }));
  const itens: Item[] = [
    { id: 'a', tipo: 'escolha', enunciado: '', obrigatorio: true, opcoes: op([0, 1, 2]) },
    { id: 'b', tipo: 'escolha', enunciado: '', obrigatorio: true, opcoes: op([2, 1, 0]) },
    { id: 'c', tipo: 'escolha', enunciado: '', obrigatorio: true, opcoes: op([0, 1]) },
    { id: 'd', tipo: 'escolha', enunciado: '', obrigatorio: true, opcoes: op([0, 1, 2]) },
  ];

  it('repete a escala nas perguntas até @fim; depois cada uma traz as suas', () => {
    const r = distribuirColagem(itens, '@escala\nnada\npouco\nmuito\nA?\nB?\n@fim\nC?\nnão\nsim\nD?\nx\ny\nz', { instrucoes: '', itens: {} });
    expect(r.texto.itens.a.opcoes).toEqual(['nada', 'pouco', 'muito']);
    expect(r.texto.itens.b).toEqual({ enunciado: 'B?', opcoes: ['nada', 'pouco', 'muito'] });
    expect(r.texto.itens.c).toEqual({ enunciado: 'C?', opcoes: ['não', 'sim'] });
    expect(r.texto.itens.d.opcoes).toEqual(['x', 'y', 'z']);
    expect(r).toMatchObject({ usadas: 12, esperadas: 12, sobraram: 0 });
  });

  it('pergunta com número de opções diferente da escala lê as próprias linhas', () => {
    const r = distribuirColagem(itens.slice(1, 3), '@escala\nu\nv\nw\nB?\nC?\nnão\nsim', { instrucoes: '', itens: {} });
    expect(r.texto.itens.b.opcoes).toEqual(['u', 'v', 'w']);
    expect(r.texto.itens.c.opcoes).toEqual(['não', 'sim']);
    expect(r).toMatchObject({ usadas: 7, esperadas: 7 });
  });

  it('nova @escala no meio troca a escala; marcador na escala mantém o rótulo existente', () => {
    const r = distribuirColagem([itens[0], itens[3]], '@escala\n<op 1>\npouco\nmuito\nA?\n@escala\nr\ns\nt\nD?', {
      instrucoes: '', itens: { a: { enunciado: '', opcoes: ['antes', '', ''] } },
    });
    expect(r.texto.itens.a.opcoes).toEqual(['antes', 'pouco', 'muito']);
    expect(r.texto.itens.d.opcoes).toEqual(['r', 's', 't']);
    expect(r.marcadores).toBe(1);
  });
});

it('colagem incompleta preenche o que dá e informa quanto faltou', () => {
  const itens: Item[] = [
    { id: 'a', tipo: 'escolha', enunciado: '', obrigatorio: true, opcoes: [{ rotulo: '', valor: 0 }, { rotulo: '', valor: 1 }] },
    { id: 'b', tipo: 'sim_nao', enunciado: '', obrigatorio: true },
  ];
  const r = distribuirColagem(itens, 'Pergunta A\nopção x', { instrucoes: 'i', itens: { b: { enunciado: 'antigo' } } });
  expect(r.texto.itens.a).toEqual({ enunciado: 'Pergunta A', opcoes: ['opção x', ''] });
  expect(r.texto.itens.b).toEqual({ enunciado: 'antigo' });
  expect(r).toMatchObject({ usadas: 2, esperadas: 4 });
});

describe('cabeçalhos, pontas da régua e códigos do PDF', () => {
  const itens: Item[] = [
    { id: 'a', tipo: 'sim_nao', enunciado: '', obrigatorio: true, secao: 'Q1' },
    { id: 'b', tipo: 'escala', enunciado: '', obrigatorio: true, min: 0, max: 6, rotuloMin: 'x', rotuloMax: 'y' },
    { id: 'c', tipo: 'escala', enunciado: '', obrigatorio: true, min: 0, max: 6 },
  ];
  it('@cabecalho guarda o texto acima da pergunta; régua lê as 2 pontas; @escala vale para réguas', () => {
    const r = distribuirColagem(itens, '@cabecalho\nA sua dor tem:\n1- Queimação\n@escala\nnada\ntudo\nP1 Pergunta B\nC?', { instrucoes: '', itens: {} });
    expect(r.texto.itens.a).toEqual({ cabecalho: 'A sua dor tem:', enunciado: 'Queimação' });
    expect(r.texto.itens.b).toEqual({ enunciado: 'Pergunta B', opcoes: ['nada', 'tudo'] });
    expect(r.texto.itens.c.opcoes).toEqual(['nada', 'tudo']);
    expect(r).toMatchObject({ usadas: 6, esperadas: 6, sobraram: 0 });
  });
  it('limparLinha tira "1- " e códigos do KOOS (S1, P2, SP1, A17, Q3)', () => {
    expect(limparLinha('1- Queimação')).toBe('Queimação');
    expect(limparLinha('S1. Inchaço?')).toBe('Inchaço?');
    expect(limparLinha('SP1 Agachar')).toBe('Agachar');
    expect(limparLinha('A17 Tarefas leves')).toBe('Tarefas leves');
    expect(limparLinha('Q3 Quanto')).toBe('Quanto');
    expect(limparLinha('Às vezes')).toBe('Às vezes');
    expect(limparLinha('Sempre')).toBe('Sempre');
  });
});

it('texto salvo aplica cabeçalho e pontas da régua; pontas erradas são recusadas', async () => {
  localStorage.clear();
  const repo = novoRepo();
  const pseq = (await repo.listarQuestionarios()).find((q) => q.codigo === 'PSEQ')!;
  const [i1] = pseq.versoes[0].itens;
  await repo.salvarTextoOficial(pseq.id, { instrucoes: '', itens: { [i1.id]: { enunciado: 'E1', cabecalho: 'Cab', opcoes: ['mín', 'máx'] } } });
  const depois = (await repo.listarQuestionarios()).find((q) => q.codigo === 'PSEQ')!.versoes[0].itens[0];
  expect(depois).toMatchObject({ enunciado: 'E1', cabecalho: 'Cab', rotuloMin: 'mín', rotuloMax: 'máx' });
  await expect(repo.salvarTextoOficial(pseq.id, { instrucoes: '', itens: { [i1.id]: { enunciado: 'E1', opcoes: ['a', 'b', 'c'] } } })).rejects.toThrow();
});

it('quebras de linha e espaços sobrando em pergunta, resposta e cabeçalho viram um espaço (instruções mantêm)', async () => {
  localStorage.clear();
  const repo = novoRepo();
  const odi = (await repo.listarQuestionarios()).find((q) => q.codigo === 'ODI')!;
  const [i1] = odi.versoes[0].itens;
  await repo.salvarTextoOficial(odi.id, {
    instrucoes: 'Linha 1\nLinha 2',
    itens: { [i1.id]: { cabecalho: 'Uma frase\nquebrada? ', enunciado: ' Seção  1 \n', opcoes: ['a\n', ' b  c', 'c', 'd', 'e', 'f'] } },
  });
  const q = (await repo.listarQuestionarios()).find((x) => x.codigo === 'ODI')!;
  const item = q.versoes[0].itens[0];
  expect(item.cabecalho).toBe('Uma frase quebrada?');
  expect(item.enunciado).toBe('Seção 1');
  expect(item.opcoes!.slice(0, 2).map((o) => o.rotulo)).toEqual(['a', 'b c']);
  expect(q.versoes[0].instrucoes).toBe('Linha 1\nLinha 2');
});
