import type { Item, Pedido, Questionario, Respostas, Resposta } from '../dominio/tipos';
import { naoPontua } from '../dominio/tipos';
import { calcular } from '../questionarios';
import { REGIOES_FM } from '../questionarios/regioes';
import { preencherTextoDeTeste } from '../questionarios/texto';
import type { Autenticacao } from './autenticacao';
import { novoId, novoToken, type RepositorioLocal } from './local';
import { ErroDados } from './repositorio';

/** Credencial de teste dos dados de exemplo (documentada no README). */
export const SENHA_EXEMPLO = 'exemplo123';
const DIA = 864e5;

/** CPF fictício válido a partir de 9 dígitos-base. */
function cpfDe(base: string): string {
  const d = base.split('').map(Number);
  for (const n of [9, 10]) {
    const soma = d.slice(0, n).reduce((s, v, i) => s + v * (n + 1 - i), 0);
    const r = (soma * 10) % 11;
    d.push(r === 10 ? 0 : r);
  }
  const t = d.join('');
  return `${t.slice(0, 3)}.${t.slice(3, 6)}.${t.slice(6, 9)}-${t.slice(9)}`;
}

const PACIENTES: [string, 'M' | 'F', string][] = [
  ['Helena Duarte Ramos', 'F', '1979-03-14'], ['Rafael Moreira Costa', 'M', '1965-11-02'],
  ['Juliana Pires Nogueira', 'F', '1990-07-21'], ['Carlos Eduardo Lemos', 'M', '1958-01-30'],
  ['Patrícia Gomes Vieira', 'F', '1984-09-09'], ['Thiago Martins Rocha', 'M', '1996-05-17'],
  ['Simone Araújo Freitas', 'F', '1971-12-25'], ['Marcos Vinícius Teles', 'M', '1988-04-03'],
];

/** Questionário próprio, com texto original nosso, para demonstrar o fluxo completo de envio. */
export const PROPRIO_EXEMPLO: Questionario = {
  id: '', codigo: 'DOR-FUNCAO', nome: 'Dor e função hoje (exemplo da clínica)',
  descricao: 'Questionário curto criado pela clínica para acompanhar a evolução entre sessões.',
  referencia: '', validado: false, situacao: 'pronto', classificacoesPossiveis: ['Leve', 'Moderado', 'Intenso'],
  versoes: [{
    numero: 1, criadaEm: '', instrucoes: 'Responda pensando nos últimos 7 dias.',
    itens: [
      { id: 'df1', tipo: 'escala', enunciado: 'De 0 a 10, qual a intensidade da sua dor hoje?', min: 0, max: 10, rotuloMin: 'sem dor', rotuloMax: 'pior dor imaginável', obrigatorio: true, subescala: 'Total' },
      { id: 'df2', tipo: 'sim_nao', enunciado: 'A dor atrapalhou seu sono nesta semana?', obrigatorio: true, subescala: 'Total' },
      { id: 'df3', tipo: 'escolha', enunciado: 'Quanto a dor limitou suas atividades do dia a dia?', obrigatorio: true, subescala: 'Total',
        opcoes: [{ rotulo: 'Nada', valor: 0 }, { rotulo: 'Pouco', valor: 1 }, { rotulo: 'Moderadamente', valor: 2 }, { rotulo: 'Muito', valor: 3 }] },
      { id: 'df4', tipo: 'mapa_corporal', enunciado: 'Marque no desenho onde você sente dor.', regioes: REGIOES_FM, obrigatorio: false },
      { id: 'df5', tipo: 'texto', enunciado: 'Quer contar algo mais para a equipe?', obrigatorio: false },
    ],
    pontuacao: { tipo: 'configuravel', subescalas: [{ nome: 'Total', regra: 'soma', faixas: [
      { de: 0, ate: 4, rotulo: 'Leve' }, { de: 5, ate: 9, rotulo: 'Moderado' }, { de: 10, ate: 14, rotulo: 'Intenso' }] }] },
  }],
};

/** Resposta plausível para um item, dada uma gravidade de 0 (bem) a 1 (mal). */
function responderItem(i: Item, g: number, k: number): Respostas[string] {
  const var_ = ((k * 37) % 7) / 20 - 0.15; // variação determinística entre itens
  const x = Math.max(0, Math.min(1, g + var_));
  if (naoPontua(i.tipo)) return null;
  if (i.tipo === 'sim_nao') return x > 0.5 ? 1 : 0;
  if (i.tipo === 'escala') return Math.round((i.min ?? 0) + x * ((i.max ?? 10) - (i.min ?? 0)));
  if (i.tipo === 'mapa_corporal') return Array.from({ length: Math.round(x * (i.regioes?.length ?? 0)) }, (_, j) => j);
  const ops = i.opcoes ?? [];
  // Opções "boas" vêm primeiro na maioria dos instrumentos, exceto quando o primeiro valor é o maior (ex.: AOFAS, RAND).
  const crescente = (ops[0]?.valor ?? 0) <= (ops[ops.length - 1]?.valor ?? 0);
  const idx = Math.round(x * (ops.length - 1));
  return ops[crescente ? idx : ops.length - 1 - idx]?.valor ?? null;
}

export async function carregarExemplo(repo: RepositorioLocal, auth: Autenticacao): Promise<void> {
  if ((await repo.listarPacientes()).length > 0) throw new ErroDados('Já há pacientes cadastrados; o exemplo só pode ser carregado num navegador vazio.');

  const base = { telefone: '(67) 99999-0000', cep: '79000-000', endereco: 'Rua Exemplo, 100', cidade: 'Campo Grande', uf: 'MS' };
  if (await auth.precisaPrimeiroAcesso()) {
    await auth.criarAdmin({ ...base, nome: 'Administrador Exemplo', cpf: cpfDe('100200300'), email: 'admin@exemplo.com', conselho: '' }, SENHA_EXEMPLO);
  }
  const profs = [
    await repo.salvarProfissional({ ...base, nome: 'Dra. Laura Exemplo', cpf: cpfDe('200300400'), email: 'laura@exemplo.com', conselho: 'CREFITO 00001-F', senha: SENHA_EXEMPLO }),
    await repo.salvarProfissional({ ...base, nome: 'Dr. Pedro Exemplo', cpf: cpfDe('300400500'), email: 'pedro@exemplo.com', conselho: 'CREFITO 00002-F', senha: SENHA_EXEMPLO }),
  ];

  await preencherTextoDeTeste(repo);
  const proprio = await repo.salvarQuestionario(structuredClone(PROPRIO_EXEMPLO));
  const catalogo = (await repo.listarQuestionarios()).filter((q) => q.versoes.length > 0);
  const porCod = (c: string) => catalogo.find((q) => q.codigo === c)!;
  const odi = porCod('ODI');
  const outros = ['DN4', 'EPC', 'PSEQ', 'SBST', 'FIBROMIALGIA', 'RAND36'].map(porCod);
  const odiValor = [1, 2, 3, 4, 5, 0, 1, 2];

  const pedidos: Pedido[] = [];
  const respostas: Resposta[] = [];
  const agora = Date.now();

  for (const [n, [nome, sexo, nascimento]] of PACIENTES.entries()) {
    const p = await repo.salvarPaciente({
      nome, sexo, nascimento, cpf: cpfDe(String(400000001 + n * 1111)),
      email: `${nome.split(' ')[0].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')}@exemplo.com`,
      telefone: `(67) 9${String(8000 + n)}-${String(1000 + n * 7)}`, profissionalId: profs[n % 2].id,
    });
    // Duas consultas: há ~55 dias e há ~10 dias; a gravidade melhora entre elas.
    for (const [c, diasAtras] of [[0, 55 - n * 3], [1, 10 - (n % 5)]] as const) {
      const quando = new Date(agora - diasAtras * DIA - n * 3600e3);
      const gravidade = Math.max(0, (0.25 + (n % 4) * 0.18) - c * 0.2);
      const escolhidos = [odi, proprio, outros[(n + c) % outros.length], outros[(n + c + 3) % outros.length]];
      const pedido: Pedido = {
        id: novoId(), token: novoToken(), pacienteId: p.id, criadoEm: quando.toISOString(),
        expiraEm: new Date(quando.getTime() + 7 * DIA).toISOString(), itens: [],
      };
      for (const q of escolhidos) {
        const v = q.versoes[q.versoes.length - 1];
        const r: Respostas = q.id === odi.id
          ? Object.fromEntries(v.itens.map((i) => [i.id, c === 1 ? odiValor[n] : Math.min(5, odiValor[n] + 1)]))
          : Object.fromEntries(v.itens.map((i, k) => [i.id, responderItem(i, gravidade, k + n)]).filter(([, x]) => x !== null));
        const resposta: Resposta = {
          id: novoId(), pedidoId: pedido.id, pacienteId: p.id, questionarioId: q.id, versao: v.numero, respostas: r,
          resultado: calcular(q, v.numero, r), respondidoEm: new Date(quando.getTime() + 20 * 60e3).toISOString(),
        };
        pedido.itens.push({ questionarioId: q.id, versao: v.numero, respostaId: resposta.id });
        respostas.push(resposta);
      }
      pedidos.push(pedido);
    }
  }
  await repo.anexarHistorico(pedidos, respostas);
}
