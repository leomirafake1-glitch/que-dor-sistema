import { porCodigo } from '.';
import { montarPlano, paraTexto } from './plano';
import { colunasDaTabela, distribuirAuto, juntarQuebras, limparLinhas, linhasDoPdf, soColuna } from './importar';

const conta = (codigo: string, tipo: string) => montarPlano(porCodigo(codigo)).filter((c) => c.tipo === tipo).length;

describe('plano de campos', () => {
  it('ODI: 10 enunciados e 60 respostas, sem cabeçalhos nem escala comum', () => {
    expect(conta('ODI', 'enunciado')).toBe(10);
    expect(conta('ODI', 'rotulo')).toBe(60);
    expect(conta('ODI', 'cabecalho') + conta('ODI', 'escala')).toBe(0);
  });
  it('DN4: um cabeçalho por questão (4) e 10 itens', () => {
    expect(conta('DN4', 'cabecalho')).toBe(4);
    expect(conta('DN4', 'enunciado')).toBe(10);
  });
  it('KOOS: respostas comuns por grupo, P1 e Q1–Q4 com respostas próprias', () => {
    const plano = montarPlano(porCodigo('KOOS'));
    expect(plano.filter((c) => c.tipo === 'escala').length).toBe(6 * 5);
    expect(plano.filter((c) => c.tipo === 'rotulo').length).toBe(5 * 5);
  });
  it('paraTexto copia as respostas comuns para cada item do grupo e mantém o que já havia', () => {
    const q = porCodigo('SBST');
    const plano = montarPlano(q);
    const valores = plano.map((c) => (c.tipo === 'escala' ? `E${c.j}` : c.tipo === 'enunciado' ? `P ${c.item}` : ''));
    const t = paraTexto(q, plano, valores, { instrucoes: 'x', itens: { sbst9: { enunciado: 'antigo', opcoes: ['a', 'b', 'c', 'd', 'e'] } } });
    expect(t.itens.sbst1).toEqual({ enunciado: 'P sbst1', opcoes: ['E0', 'E1'] });
    expect(t.itens.sbst8.opcoes).toEqual(['E0', 'E1']);
    expect(t.itens.sbst9).toEqual({ enunciado: 'P sbst9', opcoes: ['a', 'b', 'c', 'd', 'e'] });
    expect(t.instrucoes).toBe('x');
  });
});

describe('limparLinhas', () => {
  it('tira vazias, colunas Sim/Não, linhas 0 1 2 3 4 5, número de página e caixinhas', () => {
    const texto = '1- Queimação\n\nSim   Não\nSim\nNão\n0 1 2 3 4 5\n7\n□\n2. Formigamento\nSeção 1 – Intensidade da dor';
    // A numeração fica (marca onde começa cada pergunta); sai quando o texto vai para o campo.
    expect(limparLinhas(texto)).toEqual(['1- Queimação', '2. Formigamento', 'Seção 1 – Intensidade da dor']);
  });
});

describe('distribuirAuto', () => {
  it('ODI: enunciado seguido das 6 respostas, na ordem', () => {
    const plano = montarPlano(porCodigo('ODI'));
    const linhas = Array.from({ length: 10 }, (_, k) => [`Seção ${k + 1}`, ...Array.from({ length: 6 }, (_, j) => `r${k + 1}.${j}`)]).flat();
    const v = distribuirAuto(plano, linhas);
    expect(v[0]).toBe('Seção 1');
    expect(v.slice(1, 7)).toEqual(['r1.0', 'r1.1', 'r1.2', 'r1.3', 'r1.4', 'r1.5']);
    expect(v[v.length - 1]).toBe('r10.5');
  });
  it('DN4: linha "Questão N" vai para o cabeçalho; sem ela o cabeçalho fica vazio', () => {
    const plano = montarPlano(porCodigo('DN4'));
    const linhas = ['Questão 1: A dor tem?', 'a', 'b', 'c', 'Questão 2: Há?', 'd', 'e', 'f', 'g', 'h', 'i', 'Questão 4: X?', 'j'];
    const v = distribuirAuto(plano, linhas);
    const de = (tipo: string) => plano.map((c, k) => (c.tipo === tipo ? v[k] : null)).filter((x) => x !== null);
    expect(de('cabecalho')).toEqual(['Questão 1: A dor tem?', 'Questão 2: Há?', '', 'Questão 4: X?']);
    expect(de('enunciado')).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j']);
  });
  it('respostas comuns repetidas depois de cada pergunta (formulário tipo KOOS) entram uma vez só', () => {
    const plano = montarPlano(porCodigo('SBST'));
    const linhas = [
      ...Array.from({ length: 8 }, (_, k) => [`Pergunta ${k + 1}`, 'Discordo', 'Concordo']).flat(),
      'Pergunta 9', 'n1', 'n2', 'n3', 'n4', 'n5',
    ];
    const v = distribuirAuto(plano, linhas);
    const t = paraTexto(porCodigo('SBST'), plano, v, { instrucoes: '', itens: {} });
    expect(t.itens.sbst1).toEqual({ enunciado: 'Pergunta 1', opcoes: ['Discordo', 'Concordo'] });
    expect(t.itens.sbst8).toEqual({ enunciado: 'Pergunta 8', opcoes: ['Discordo', 'Concordo'] });
    expect(t.itens.sbst9).toEqual({ enunciado: 'Pergunta 9', opcoes: ['n1', 'n2', 'n3', 'n4', 'n5'] });
  });
  it('régua (EPC): as pontas ficam vazias e as frases vão para os enunciados', () => {
    const plano = montarPlano(porCodigo('EPC'));
    const v = distribuirAuto(plano, Array.from({ length: 9 }, (_, k) => `Frase ${k + 1}`));
    expect(plano.map((c, k) => (c.tipo === 'enunciado' ? v[k] : null)).filter(Boolean)).toHaveLength(9);
    expect(plano.map((c, k) => (c.tipo === 'escala' ? v[k] : null)).filter((x) => x !== null)).toEqual(['', '']);
  });
  it('começar de uma linha: ignora o que vem antes', () => {
    const plano = montarPlano(porCodigo('EPC'));
    const v = distribuirAuto(plano, ['Título', 'Instrução', 'F1', 'F2'], 2);
    expect(v.filter((x) => x)).toEqual(['F1', 'F2']);
  });
});

it('linhasDoPdf junta pedaços da mesma linha e ordena de cima para baixo', () => {
  const pagina = [
    { str: 'mundo', x: 60, y: 700 }, { str: 'Olá', x: 10, y: 700.5 }, { str: 'Segunda', x: 10, y: 680 }, { str: ' ', x: 5, y: 650 },
  ];
  expect(linhasDoPdf([pagina])).toEqual(['Olá mundo', 'Segunda']);
});

describe('âncoras "Seção N" / "Questão N" (formulários com texto antes, no meio e depois)', () => {
  it('ODI: pula a apresentação e o rodapé; cada seção pega as 6 respostas seguintes', () => {
    const plano = montarPlano(porCodigo('ODI'));
    const secoes = Array.from({ length: 10 }, (_, k) => [`Seção ${k + 1}: tema`, ...Array.from({ length: 6 }, (_, j) => `r${k + 1}.${j}`)]).flat();
    const v = distribuirAuto(plano, ['Título', 'Apresentação', 'Leia com atenção', 'Marque uma opção', ...secoes, 'Pontuação: some tudo', '0% a 20% - mínima']);
    const enunciados = plano.map((c, k) => (c.tipo === 'enunciado' ? v[k] : null)).filter((x) => x !== null);
    expect(enunciados).toEqual(Array.from({ length: 10 }, (_, k) => `Seção ${k + 1}: tema`));
    expect(v[v.length - 1]).toBe('r10.5');
  });
  it('DN4: cabeçalhos "Questão N" mesmo com textos de apresentação e de bloco entre eles', () => {
    const plano = montarPlano(porCodigo('DN4'));
    const linhas = ['QUESTIONÁRIO DN4', 'Por favor, responda', 'ENTREVISTA DO PACIENTE', 'Questão 1: tem?', 'a', 'b', 'c',
      'Questão 2: há?', 'd', 'e', 'f', 'g', 'EXAME DO PACIENTE', 'Questão 3: área?', 'h', 'i', 'Questão 4: escovar?', 'j', 'Escore: some'];
    const v = distribuirAuto(plano, linhas);
    const de = (tipo: string) => plano.map((c, k) => (c.tipo === tipo ? v[k] : null)).filter((x) => x !== null);
    expect(de('cabecalho')).toEqual(['Questão 1: tem?', 'Questão 2: há?', 'Questão 3: área?', 'Questão 4: escovar?']);
    expect(de('enunciado')).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j']);
  });
});

it('juntarQuebras une a continuação de frase quebrada no PDF (próxima linha em minúscula)', () => {
  expect(juntarQuebras(['Por favor, responda', 'para cada número.', 'Questão 1: A dor', 'tem?', 'Queimação', 'Frio'])).toEqual([
    'Por favor, responda para cada número.', 'Questão 1: A dor tem?', 'Queimação', 'Frio',
  ]);
  expect(juntarQuebras(['Termina aqui.', 'outra frase'])).toEqual(['Termina aqui.', 'outra frase']);
});

describe('formulário com código por pergunta e respostas em colunas (tipo KOOS)', () => {
  const plano = montarPlano(porCodigo('HOOS'));
  const freq = 'Nunca\tRaramente\tÀs vezes\tFrequente\tSempre';
  const inten = 'Nenhuma\tLeve\tModerada\tGrave\tExtrema';
  const linhas = [
    'HOOS', 'Instruções gerais do questionário', 'Sintomas', 'Pense na última semana.',
    'S1 Pergunta s1', freq, 'S2 Pergunta s2', freq, 'S3 Pergunta s3', freq,
    'Rigidez', 'Rigidez é a sensação.', 'S4 Pergunta s4', inten, 'S5 Pergunta s5', inten,
    'Dor', 'P1 Com que frequência?', 'Nunca\tMensal\tSemanal\tDiária\tSempre',
    'Que dor você sentiu?', ...Array.from({ length: 9 }, (_, k) => [`P${k + 2} Dor ${k + 2}`, inten]).flat(),
    'Função', 'Qual a dificuldade?', ...Array.from({ length: 17 }, (_, k) => [`A${k + 1} Atividade ${k + 1}`, inten]).flat(),
    'Esporte', 'Dificuldade no esporte?', ...Array.from({ length: 4 }, (_, k) => [`SP${k + 1} Esporte ${k + 1}`, inten]).flat(),
    'Qualidade de vida',
    'Q1 Pergunta q1', 'Nunca\tMensal\tSemanal\tDiária\tSempre',
    'Q2 Pergunta q2', 'De forma alguma\tUm pouco\tModeradamente\tMuito\tTotalmente',
    'Q3 Pergunta q3', 'De forma alguma\tUm pouco\tModeradamente\tMuito\tExtremamente',
    'Q4 Pergunta q4', inten,
    'Obrigado por responder', '1', 'Rodapé',
  ];
  const v = distribuirAuto(plano, linhas);
  const t = paraTexto(porCodigo('HOOS'), plano, v, { instrucoes: '', itens: {} });
  it('cada pergunta no seu item, sem o código', () => {
    expect(t.itens.hoos_s1.enunciado).toBe('Pergunta s1');
    expect(t.itens.hoos_p10.enunciado).toBe('Dor 10');
    expect(t.itens.hoos_a17.enunciado).toBe('Atividade 17');
    expect(t.itens.hoos_q4.enunciado).toBe('Pergunta q4');
  });
  it('respostas em colunas: comuns por grupo e próprias (P1, Q1–Q3)', () => {
    expect(t.itens.hoos_s3.opcoes).toEqual(['Nunca', 'Raramente', 'Às vezes', 'Frequente', 'Sempre']);
    expect(t.itens.hoos_s4.opcoes).toEqual(['Nenhuma', 'Leve', 'Moderada', 'Grave', 'Extrema']);
    expect(t.itens.hoos_p1.opcoes).toEqual(['Nunca', 'Mensal', 'Semanal', 'Diária', 'Sempre']);
    expect(t.itens.hoos_q2.opcoes?.[0]).toBe('De forma alguma');
    expect(t.itens.hoos_q4.opcoes?.[4]).toBe('Extrema');
  });
  it('cabeçalhos: o parágrafo depois do título da seção', () => {
    expect(t.itens.hoos_s1.cabecalho).toBe('Pense na última semana.');
    expect(t.itens.hoos_s4.cabecalho).toBe('Rigidez é a sensação.');
    expect(t.itens.hoos_p2.cabecalho).toBe('Que dor você sentiu?');
    expect(t.itens.hoos_p1.cabecalho).toBeUndefined();
  });
});

it('numeração 1..N: usa a última sequência completa (ignora listas numeradas anteriores)', () => {
  const plano = montarPlano(porCodigo('EPC'));
  const linhas = ['1. Referência', '2. Referência', 'Tabela', ...Array.from({ length: 9 }, (_, k) => `${k + 1}. Frase ${k + 1}`), '10. Outra'];
  const v = distribuirAuto(plano, linhas);
  expect(plano.map((c, k) => (c.tipo === 'enunciado' ? v[k] : null)).filter((x) => x !== null)).toEqual(Array.from({ length: 9 }, (_, k) => `Frase ${k + 1}`));
});

it('página em duas colunas: linha com pergunta numerada no meio é separada (e a lista de referências não confunde)', () => {
  const texto = [
    '1. Ref um', '2. Ref dois', '3. Ref três',
    ...Array.from({ length: 9 }, (_, k) => `${20 + k}. Ref ${20 + k}\t${k + 1}. Frase ${k + 1}`),
    'Nunca\tÀs vezes\tSempre',
  ].join('\n');
  const linhas = limparLinhas(texto);
  expect(linhas).toContain('1. Frase 1');
  expect(linhas).toContain('Nunca\tÀs vezes\tSempre');
  const plano = montarPlano(porCodigo('EPC'));
  const v = distribuirAuto(plano, linhas);
  expect(plano.map((c, k) => (c.tipo === 'enunciado' ? v[k] : null)).filter((x) => x !== null)).toEqual(Array.from({ length: 9 }, (_, k) => `Frase ${k + 1}`));
});

it('soColuna: tabela colada (nº | inglês | português) vira só a coluna escolhida, mantendo o número', () => {
  const linhas = limparLinhas(['Item\tEnglish\tPortuguês\tFator', ...Array.from({ length: 10 }, (_, k) => `${k + 1}\tI can ${k + 1}\tEu consigo ${k + 1}\t0,7`), 'Nota da tabela'].join('\n'));
  const pt = soColuna(linhas, 2);
  expect(pt[0]).toBe('Português');
  expect(pt[1]).toBe('1. Eu consigo 1');
  expect(pt[pt.length - 1]).toBe('Nota da tabela');
  const plano = montarPlano(porCodigo('PSEQ'));
  const v = distribuirAuto(plano, pt);
  expect(plano.map((c, k) => (c.tipo === 'enunciado' ? v[k] : null)).filter((x) => x !== null)).toEqual(Array.from({ length: 10 }, (_, k) => `Eu consigo ${k + 1}`));
  expect(colunasDaTabela(linhas)).toBe(4);
});
