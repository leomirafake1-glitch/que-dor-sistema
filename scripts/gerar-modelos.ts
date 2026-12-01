/**
 * Gera um modelo de texto por questionário validado (não licenciado) em docs/modelos-questionarios/.
 * Rodar: npx vite-node scripts/gerar-modelos.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { VALIDADOS } from '../src/questionarios';
import { CABECALHOS_EXTRAS, GRUPOS } from '../src/questionarios/plano';
import type { Item, Questionario } from '../src/dominio/tipos';

const FONTES: Record<string, string> = {
  ODI: 'https://ensaiosclinicos.gov.br/rg/RBR-9wddjb (anexo "Oswestry Disability Index")',
  DN4: 'https://www.gov.br/saude/pt-br/assuntos/saude-de-a-a-z/c/chikungunya/publicacoes/questionario-dn4-a4.pdf',
  EPC: 'https://periodicos.usp.br/actafisiatrica/article/view/102905 (PDF do artigo)',
  PSEQ: 'https://www.scielo.br/j/brjp/a/frRbhD7bC8YnRzCp4XRMsNm/?lang=pt (Tabela 1, coluna em português; o PDF do Physiotutors é em inglês)',
  SBST: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4228631/ (anexo do artigo)',
  SPADI: 'https://www.scielo.br/j/rbfis/a/WdmNMSNCsBRdN4KXdrJ7rKm/?lang=pt (anexo do artigo)',
  FIBROMIALGIA: 'https://gpnotebook.com/pt/pages/reumatologia/criterios-de-diagnostico-da-fibromialgia',
  AOFAS: 'https://doi.org/10.1590/S1413-78522008000200009 (Apêndice do artigo; é IMAGEM, o texto precisa ser digitado)',
  RAND36: 'NENHUMA FONTE COM O TEXTO: o artigo de validação não traz o questionário (o texto em português é o do SF-36 de Ciconelli, licenciado).',
  KOOS: 'https://www.physiotutors.com/pt-br/questionnaires/koos-knee-survey-questionnaire/ (PDF em português)',
  HOOS: 'https://www.physiotutors.com/pt-br/questionnaires/hoos-hip-survey-questionnaire/ (PDF em português)',
};

/** Resumo, com nossas palavras, de como o QueDor pontua cada um (o cálculo já está pronto no sistema). */
const COMO_PONTUA: Record<string, string[]> = {
  EPC: ['9 itens numa régua de 0 a 5 (quase nunca … quase sempre). Resultado = média dos itens respondidos.', 'Média ≥ 3,8 → Positivo; abaixo → Negativo.'],
  DN4: ['10 itens Sim (1) / Não (0) em 4 questões: Q1 (itens 1–3) e Q2 (4–7) entrevista; Q3 (8–9) e Q4 (10) exame físico.', 'Soma ≥ 4 → Dor neuropática; 0–3 → Dor nociceptiva.'],
  ODI: ['10 seções de 0 a 5 (a 1ª opção vale 0, a 6ª vale 5). Seção em branco fica fora do cálculo.',
    'Índice % = soma ÷ (5 × seções respondidas) × 100.',
    '0–20 mínima · 21–40 moderada · 41–60 intensa · 61–80 "aleijado" · 81–100 "inválido" (rótulos da validação).'],
  PSEQ: ['10 itens numa régua de 0 a 6 (texto só nas pontas). Total = soma (0–60).', 'Total < 40 → Baixa autoeficácia; ≥ 40 → Autoeficácia adequada.'],
  SBST: ['Itens 1–8: discordo (0) / concordo (1). Item 9: 5 opções; só as duas últimas valem 1.',
    'Total = soma dos 9 (0–9). Psicossocial = itens 5 a 9 (0–5).',
    'Total ≤ 3 → Baixo risco; senão, psicossocial ≥ 4 → Alto risco; senão Médio risco.'],
  SPADI: ['Dor: 5 itens e Incapacidade (função): 8 itens, numa régua de 0 a 10 (texto só nas pontas).', 'Cada subescala e o total em % (soma ÷ máximo possível dos itens respondidos × 100).'],
  FIBROMIALGIA: ['IDG = número de regiões marcadas no mapa (0–19).',
    'EGS = fadiga + sono + cognitivo (0–3 cada) + sintomas somáticos (0–3) = 0–12.',
    'Positivo se (IDG ≥ 7 e EGS ≥ 5) ou (IDG 3–6 e EGS ≥ 9), e sintomas há 3 meses ou mais.'],
  AOFAS: ['Dor (máx. 40) + Função (7 itens, máx. 50) + Alinhamento (máx. 10) = 0–100.', 'A 1ª opção de cada item é a melhor (vale mais).'],
  RAND36: ['36 itens. Cada resposta já é convertida para 0–100 pelo manual RAND.', '8 domínios = média dos itens do domínio (0–100, maior = melhor). Item 2 não entra em domínio.'],
  KOOS: ['42 itens de 0 a 4, na ordem do formulário: Sintomas S1–S5, Rigidez S6–S7, Dor P1–P9, AVD A1–A17, Esporte SP1–SP5, QV Q1–Q4.',
    'Subescalas: Sintomas (S1–S7), Dor, AVD, Esporte/Lazer, Qualidade de vida. A 1ª resposta de cada item vale 0, a 5ª vale 4.',
    'Cada subescala = 100 − (média × 25); precisa de metade dos itens respondidos.'],
  HOOS: ['40 itens de 0 a 4, na ordem do formulário: Sintomas S1–S3, Rigidez S4–S5, Dor P1–P10, AVD A1–A17, Esporte SP1–SP4, QV Q1–Q4.',
    'Subescalas: Sintomas (S1–S5), Dor, AVD, Esporte/Lazer, Qualidade de vida. A 1ª resposta de cada item vale 0, a 5ª vale 4.',
    'Cada subescala = 100 − (média × 25); precisa de metade dos itens respondidos.'],
};

const TIPO = { sim_nao: 'Sim/Não (não precisa colar opções)', mapa_corporal: 'Mapa do corpo (desenho do QueDor, só o enunciado)', texto: 'Texto livre', escala: 'Régua', escolha: 'Escolha' } as const;

function modelo(q: Questionario): string {
  const v = q.versoes[0];
  const l: string[] = [
    `# ===== ${q.nome} =====`,
    '#',
    '# COMO USAR',
    '#  1. Troque cada linha <...> pelo texto copiado do PDF (uma linha para cada). Pode colar com a numeração',
    '#     ("1.", "1-", "a)", "S1", "( )", "□"): o app tira sozinho. Linhas que começam com # são ignoradas.',
    '#  2. No QueDor: Questionários → "Texto oficial" deste questionário → cole o arquivo INTEIRO em',
    '#     "Colar o questionário inteiro" → "Distribuir nos campos" → confira → "Salvar texto".',
    '#  3. As instruções ao paciente (o texto de abertura do PDF) vão no campo "Instruções ao paciente" da tela.',
    '#  Se não souber alguma linha, deixe o <...>: o app mantém o que já estava e avisa.',
    '#',
    `# ONDE ESTÁ O TEXTO: ${FONTES[q.codigo] ?? '—'}`,
    `# REFERÊNCIA: ${q.referencia}`,
    '#',
    '# COMO O QUEDOR PONTUA (já está programado, não precisa fazer nada):',
    ...(COMO_PONTUA[q.codigo] ?? []).map((x) => `#  - ${x}`),
    `# RESULTADOS POSSÍVEIS: ${q.classificacoesPossiveis.length ? q.classificacoesPossiveis.join(' · ') : 'números por subescala (sem classificação)'}`,
  ];
  const corpo: string[] = [];
  const grupos = GRUPOS[q.codigo] ?? [];
  const nRot = (i: Item) => i.opcoes?.length ?? (i.tipo === 'escala' ? 2 : 0);
  const rotulos = (i: Item, quem: string, comValor: boolean) =>
    i.tipo === 'escala'
      ? [`<texto da ponta ${i.min} (mínimo) ${quem} — opcional>`, `<texto da ponta ${i.max} (máximo) ${quem} — opcional>`]
      : i.opcoes!.map((o, j) => `<resposta ${j + 1} ${quem}${comValor ? ` — vale ${o.valor}` : ''}>`);
  v.itens.forEach((i, k) => {
    const n = k + 1;
    const grupo = grupos.find(([a, b]) => n >= a && n <= b);
    if ((i.secao && i.secao !== v.itens[k - 1]?.secao) || CABECALHOS_EXTRAS[q.codigo]?.includes(n)) {
      corpo.push(`# >>> CABEÇALHO${i.secao ? ` da seção "${i.secao}"` : ''} (a frase que o PDF mostra antes da pergunta ${n}; se não houver, deixe o <...>)`,
        '@cabecalho', `<cabeçalho antes do item ${n}>`, '');
    }
    if (grupo && n === grupo[0] && nRot(i)) {
      const doGrupo = v.itens.slice(grupo[0] - 1, grupo[1]);
      const mesmosValores = !!i.opcoes && doGrupo.every((x) => x.opcoes?.every((o, j) => o.valor === i.opcoes![j].valor));
      corpo.push(
        i.tipo === 'escala'
          ? `# >>> PONTAS DA RÉGUA dos itens ${grupo[0]} a ${grupo[1]}: o texto que o PDF mostra no ${i.min} e no ${i.max} (uma vez só).`
          : `# >>> RESPOSTAS COMUNS dos itens ${grupo[0]} a ${grupo[1]}: cole as ${nRot(i)} respostas UMA vez só;`,
        '#     valem para todas as perguntas até o @fim. Se alguma pergunta do grupo for diferente, escreva @escala',
        '#     logo antes dela com as respostas dela, e outra @escala depois com as do grupo.',
        '@escala',
        ...rotulos(i, 'da escala', mesmosValores),
        '',
      );
    }
    const extra = [i.secao, i.subescala && i.subescala !== i.secao ? `subescala ${i.subescala}` : ''].filter(Boolean).join(' · ');
    const tipo = i.tipo === 'escala' ? `Régua ${i.min}–${i.max}` : i.opcoes ? `Escolha (${i.opcoes.length} opções)` : TIPO[i.tipo];
    corpo.push(`# --- Item ${n}${extra ? ` · ${extra}` : ''} · ${tipo}${grupo ? ' · usa as respostas comuns' : ''} ---`, `<enunciado do item ${n}>`);
    if (!grupo && nRot(i)) corpo.push(...rotulos(i, `do item ${n}`, true));
    if (grupo && n === grupo[1]) corpo.push('@fim');
    corpo.push('');
  });
  const aPreencher = corpo.filter((x) => x.startsWith('<')).length;
  return [...l, `# TOTAL: ${v.itens.length} itens · ${aPreencher} linhas para preencher`, '', ...corpo].join('\n');
}

const pasta = 'docs/modelos-questionarios';
mkdirSync(pasta, { recursive: true });
VALIDADOS.filter((q) => q.situacao !== 'requer_licenca').forEach((q, k) => {
  const nome = `${String(k + 1).padStart(2, '0')}-${q.codigo}.txt`;
  writeFileSync(`${pasta}/${nome}`, modelo(q), 'utf-8');
  console.log(nome);
});
