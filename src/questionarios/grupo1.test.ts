import { calcular, VALIDADOS, LICENCIADOS, porCodigo } from './index';
import type { Questionario, Respostas } from '../dominio/tipos';

const Q = (c: string): Questionario => porCodigo(c);
const itens = (q: Questionario) => q.versoes[0].itens;
const todos = (q: Questionario, v: number): Respostas => Object.fromEntries(itens(q).map((i) => [i.id, v]));
const r = (c: string, resp: Respostas) => calcular(Q(c), 1, resp);

describe('EPC (média 0–5, corte 3,8)', () => {
  it('estrutura: 9 itens 0–5', () => {
    expect(itens(Q('EPC'))).toHaveLength(9);
    // Como no artigo: escala 0–5 com rótulos só nas pontas (régua), sem rótulo por opção.
    expect(itens(Q('EPC'))[0]).toMatchObject({ tipo: 'escala', min: 0, max: 5, rotuloMin: 'quase nunca', rotuloMax: 'quase sempre' });
    expect(itens(Q('EPC'))[0].opcoes).toBeUndefined();
  });
  it('média 4 é Positivo', () => {
    expect(r('EPC', todos(Q('EPC'), 4)).total).toBe(4);
    expect(r('EPC', todos(Q('EPC'), 4)).classificacao).toBe('Positivo');
  });
  it('média 3 é Negativo', () => expect(r('EPC', todos(Q('EPC'), 3)).classificacao).toBe('Negativo'));
  it('3,8 exato é Positivo', () => {
    const resp = todos(Q('EPC'), 4); // 9 itens: 7×4 + 2×3 = 34 → 3,78 (Negativo); 8×4+1×2=34... usar 5 itens 4 e 4 itens 3.5? → montar 3,8 com 5 itens
    const cinco = Object.fromEntries(Object.keys(resp).slice(0, 5).map((k, i) => [k, i === 0 ? 3 : 4])); // (3+4*4)/5=3,8
    expect(r('EPC', cinco).total).toBe(3.8);
    expect(r('EPC', cinco).classificacao).toBe('Positivo');
  });
});

describe('DN4 (≥ 4 sim = neuropática)', () => {
  const simEm = (n: number) => Object.fromEntries(itens(Q('DN4')).map((i, k) => [i.id, k < n ? 1 : 0]));
  it('10 itens sim/não', () => expect(itens(Q('DN4')).every((i) => i.tipo === 'sim_nao')).toBe(true));
  it('4 sim = Dor neuropática', () => expect(r('DN4', simEm(4)).classificacao).toBe('Dor neuropática'));
  it('3 sim = Dor nociceptiva', () => expect(r('DN4', simEm(3)).classificacao).toBe('Dor nociceptiva'));
  it('total = número de sim', () => expect(r('DN4', simEm(7)).total).toBe(7));
});

describe('ODI (percentual, aceita seção pulada)', () => {
  it('10 seções 0–5, nenhuma obrigatória', () => {
    expect(itens(Q('ODI'))).toHaveLength(10);
    expect(itens(Q('ODI')).every((i) => !i.obrigatorio)).toBe(true);
  });
  it('todas 1 → 20%, mínima', () => {
    expect(r('ODI', todos(Q('ODI'), 1)).total).toBe(20);
    expect(r('ODI', todos(Q('ODI'), 1)).classificacao).toBe('Incapacidade mínima');
  });
  it('9 respondidas com 1 → 20% (seção pulada sai do denominador)', () => {
    const resp = todos(Q('ODI'), 1);
    resp[itens(Q('ODI'))[0].id] = null;
    expect(r('ODI', resp).total).toBe(20);
  });
  it('faixas', () => {
    expect(r('ODI', todos(Q('ODI'), 2)).classificacao).toBe('Incapacidade moderada'); // 40
    expect(r('ODI', todos(Q('ODI'), 3)).classificacao).toBe('Incapacidade intensa'); // 60
    expect(r('ODI', todos(Q('ODI'), 4)).classificacao).toBe('Aleijado'); // 80
    expect(r('ODI', todos(Q('ODI'), 5)).classificacao).toBe('Inválido'); // 100
  });
  it('arredonda para inteiro: 9 respondidas somando 10 → 22%', () => {
    const resp = todos(Q('ODI'), 1);
    resp[itens(Q('ODI'))[0].id] = null;
    resp[itens(Q('ODI'))[1].id] = 2;
    expect(r('ODI', resp).total).toBe(22);
    expect(r('ODI', resp).classificacao).toBe('Incapacidade moderada');
  });
});

describe('PSEQ (0–60, corte 40)', () => {
  it('todas 4 → 40, adequada', () => {
    expect(r('PSEQ', todos(Q('PSEQ'), 4)).total).toBe(40);
    expect(r('PSEQ', todos(Q('PSEQ'), 4)).classificacao).toBe('Autoeficácia adequada');
  });
  it('39 → baixa', () => {
    const resp = todos(Q('PSEQ'), 4);
    resp[itens(Q('PSEQ'))[0].id] = 3;
    expect(r('PSEQ', resp).classificacao).toBe('Baixa autoeficácia');
  });
});

describe('SBST (risco)', () => {
  const ids = () => itens(Q('SBST')).map((i) => i.id);
  // pontos por item: itens 1–8 sim=1; item 9: opções 4 e 5 valem 1
  const marcar = (pontuados: number[]) =>
    Object.fromEntries(ids().map((id, k) => [id, pontuados.includes(k + 1) ? 1 : 0]));
  it('9 itens; psicossocial = 5 a 9 (Keele / Pilz 2014)', () => {
    expect(ids()).toHaveLength(9);
    expect(itens(Q('SBST')).filter((i) => i.subescala === 'Psicossocial').map((i) => i.id)).toEqual(
      ['5', '6', '7', '8', '9'].map((n) => `sbst${n}`),
    );
  });
  it('itens 1–8 são escolha 0/1 (rótulos Concordo/Discordo colados pela clínica)', () => {
    for (const i of itens(Q('SBST')).slice(0, 8)) {
      expect(i.tipo).toBe('escolha');
      expect(i.opcoes!.map((o) => o.valor)).toEqual([0, 1]);
    }
  });
  it('total ≤ 3 → Baixo risco', () => expect(r('SBST', marcar([1, 2, 4])).classificacao).toBe('Baixo risco'));
  it('total 5 e psicossocial 4 (com o item 6) → Alto risco', () => {
    const res = r('SBST', marcar([1, 5, 6, 7, 8]));
    expect(res.total).toBe(5);
    expect(res.subescalas.Psicossocial).toBe(4);
    expect(res.classificacao).toBe('Alto risco');
  });
  it('item 4 (vestir-se) é físico: total 5 e psicossocial 3 → Médio risco', () => {
    const res = r('SBST', marcar([1, 4, 5, 6, 7]));
    expect(res.subescalas.Psicossocial).toBe(3);
    expect(res.classificacao).toBe('Médio risco');
  });
  it('item 9 pontua só nas duas últimas opções', () => {
    expect(itens(Q('SBST'))[8].opcoes!.map((o) => o.valor)).toEqual([0, 0, 0, 1, 1]);
  });
});

describe('SPADI (percentuais)', () => {
  it('dor 5 itens e incapacidade 8 itens, 0–10', () => {
    expect(itens(Q('SPADI')).filter((i) => i.subescala === 'Dor')).toHaveLength(5);
    expect(itens(Q('SPADI')).filter((i) => i.subescala === 'Incapacidade')).toHaveLength(8);
  });
  it('tudo 10 → 100/100/100', () => {
    const res = r('SPADI', todos(Q('SPADI'), 10));
    expect(res.subescalas).toEqual({ Dor: 100, Incapacidade: 100 });
    expect(res.total).toBe(100);
  });
  it('tudo 5 → 50', () => expect(r('SPADI', todos(Q('SPADI'), 5)).total).toBe(50));
});

describe('catálogo', () => {
  it('validados travados, com referência e sem texto copiado (requer_texto)', () => {
    for (const q of VALIDADOS) {
      expect(q.validado).toBe(true);
      expect(q.referencia.length).toBeGreaterThan(10);
      expect(q.situacao).toBe('requer_texto');
      expect(q.versoes[0].itens.length).toBeGreaterThan(0);
      expect(q.classificacoesPossiveis).toBeDefined();
    }
  });
  it('licenciados não têm versões', () => {
    expect(LICENCIADOS.map((q) => q.codigo).sort()).toEqual(['BPI', 'HAD', 'IAD', 'SF36', 'WOMAC']);
    expect(LICENCIADOS.every((q) => q.situacao === 'requer_licenca' && q.versoes.length === 0 && !!q.detentor)).toBe(true);
  });
  it('ids de item são únicos dentro de cada questionário', () => {
    for (const q of VALIDADOS) {
      const ids = q.versoes[0].itens.map((i) => i.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});

describe('estrutura conferida com as fontes (2026-11-28)', () => {
  it('DN4: 4 questões como no PDF (3 + 4 + 2 + 1)', () => {
    const secoes = itens(Q('DN4')).map((i) => i.secao);
    expect(secoes).toEqual(['Questão 1', 'Questão 1', 'Questão 1', 'Questão 2', 'Questão 2', 'Questão 2', 'Questão 2', 'Questão 3', 'Questão 3', 'Questão 4']);
  });
  it('PSEQ: régua 0–6 com rótulos só nas pontas', () => {
    expect(itens(Q('PSEQ'))).toHaveLength(10);
    expect(itens(Q('PSEQ')).every((i) => i.tipo === 'escala' && i.min === 0 && i.max === 6 && !i.opcoes)).toBe(true);
  });
  it('SPADI: régua 0–10 em Dor (5) e Incapacidade (8)', () => {
    expect(itens(Q('SPADI')).every((i) => i.tipo === 'escala' && i.min === 0 && i.max === 10 && !i.opcoes)).toBe(true);
    expect(itens(Q('SPADI')).map((i) => i.secao)).toEqual([...Array(5).fill('Dor'), ...Array(8).fill('Incapacidade')]);
  });
});
