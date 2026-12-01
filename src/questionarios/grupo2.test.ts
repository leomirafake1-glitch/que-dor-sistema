import { calcular, porCodigo, VALIDADOS } from './index';
import { REGIOES_FM } from './regioes';
import type { Questionario, Respostas } from '../dominio/tipos';

const Q = (c: string): Questionario => porCodigo(c);
const itens = (c: string) => Q(c).versoes[0].itens;
const r = (c: string, resp: Respostas) => calcular(Q(c), 1, resp);

describe('Fibromialgia (ACR 2010)', () => {
  const fm = (regioes: number, egs: [number, number, number, number], tresMeses: 0 | 1): Respostas => ({
    fm_mapa: Array.from({ length: regioes }, (_, k) => k),
    fm_fadiga: egs[0], fm_sono: egs[1], fm_cognitivo: egs[2], fm_somaticos: egs[3],
    fm_3meses: tresMeses,
  });
  it('19 regiões e mapa corporal', () => {
    expect(REGIOES_FM).toHaveLength(19);
    expect(itens('FIBROMIALGIA').find((i) => i.id === 'fm_mapa')!.regioes).toEqual(REGIOES_FM);
  });
  it('IDG 7 e EGS 5 → Positivo', () => {
    const res = r('FIBROMIALGIA', fm(7, [2, 2, 1, 0], 1));
    expect(res.subescalas).toEqual({ IDG: 7, EGS: 5 });
    expect(res.classificacao).toBe('Positivo');
  });
  it('IDG 6 e EGS 8 → Negativo', () => expect(r('FIBROMIALGIA', fm(6, [2, 2, 2, 2], 1)).classificacao).toBe('Negativo'));
  it('IDG 4 e EGS 9 → Positivo', () => expect(r('FIBROMIALGIA', fm(4, [3, 3, 2, 1], 1)).classificacao).toBe('Positivo'));
  it('IDG 2 e EGS 12 → Negativo', () => expect(r('FIBROMIALGIA', fm(2, [3, 3, 3, 3], 1)).classificacao).toBe('Negativo'));
  it('sem 3 meses de sintomas → Negativo', () => expect(r('FIBROMIALGIA', fm(10, [3, 3, 2, 2], 0)).classificacao).toBe('Negativo'));
});

describe('AOFAS tornozelo/retropé', () => {
  const maximos = () => Object.fromEntries(itens('AOFAS').map((i) => [i.id, Math.max(...i.opcoes!.map((o) => o.valor))]));
  it('máximos 40/50/10 = 100', () => {
    const res = r('AOFAS', maximos());
    expect(res.subescalas).toEqual({ Dor: 40, Funcao: 50, Alinhamento: 10 });
    expect(res.total).toBe(100);
    expect(res.detalhes).toMatch(/profissional/);
  });
  it('mínimos = 0', () => {
    const min = Object.fromEntries(itens('AOFAS').map((i) => [i.id, 0]));
    expect(r('AOFAS', min).total).toBe(0);
  });
});

describe('RAND-36', () => {
  const extremo = (fn: (vals: number[]) => number) =>
    Object.fromEntries(itens('RAND36').map((i) => [i.id, fn(i.opcoes!.map((o) => o.valor))]));
  const DOMINIOS = ['Capacidade funcional', 'Limitação física', 'Limitação emocional', 'Vitalidade',
    'Saúde mental', 'Aspectos sociais', 'Dor', 'Saúde geral'];
  it('36 itens, 8 domínios', () => {
    expect(itens('RAND36')).toHaveLength(36);
    expect(new Set(itens('RAND36').map((i) => i.subescala).filter(Boolean))).toEqual(new Set(DOMINIOS));
  });
  it('melhor estado → todos 100; pior → todos 0', () => {
    const melhor = r('RAND36', extremo((v) => Math.max(...v)));
    const pior = r('RAND36', extremo((v) => Math.min(...v)));
    for (const d of DOMINIOS) {
      expect(melhor.subescalas[d]).toBe(100);
      expect(pior.subescalas[d]).toBe(0);
    }
  });
  it('recodificação: capacidade funcional 0/50/100 e item 21 com 6 níveis', () => {
    expect(itens('RAND36').find((i) => i.id === 'rand3')!.opcoes!.map((o) => o.valor)).toEqual([0, 50, 100]);
    expect(itens('RAND36').find((i) => i.id === 'rand21')!.opcoes!.map((o) => o.valor)).toEqual([100, 80, 60, 40, 20, 0]);
    expect(itens('RAND36').find((i) => i.id === 'rand24')!.opcoes!.map((o) => o.valor)).toEqual([0, 20, 40, 60, 80, 100]);
    expect(itens('RAND36').find((i) => i.id === 'rand2')!.subescala).toBeUndefined();
  });
});

describe('KOOS e HOOS: ordem das seções como no formulário', () => {
  const ordem = (c: string) => [...new Set(itens(c).map((i) => i.secao))];
  it('KOOS: Sintomas, Rigidez, Dor, AVD, Esporte/Lazer, Qualidade de vida', () => {
    expect(ordem('KOOS')).toEqual(['Sintomas', 'Rigidez', 'Dor', 'AVD', 'Esporte/Lazer', 'Qualidade de vida']);
    expect(itens('KOOS').filter((i) => i.secao === 'Rigidez').every((i) => i.subescala === 'Sintomas')).toBe(true);
    expect(itens('KOOS').slice(0, 7).map((i) => i.id)).toEqual(['koos_s1', 'koos_s2', 'koos_s3', 'koos_s4', 'koos_s5', 'koos_s6', 'koos_s7']);
  });
  it('HOOS: Sintomas (3), Rigidez (2), Dor (10), AVD, Esporte/Lazer, Qualidade de vida', () => {
    expect(ordem('HOOS')).toEqual(['Sintomas', 'Rigidez', 'Dor', 'AVD', 'Esporte/Lazer', 'Qualidade de vida']);
    expect(itens('HOOS').filter((i) => i.secao === 'Rigidez').map((i) => i.id)).toEqual(['hoos_s4', 'hoos_s5']);
  });
});

describe('KOOS e HOOS (100 − média × 25)', () => {
  const todos = (c: string, v: number): Respostas => Object.fromEntries(itens(c).map((i) => [i.id, v]));
  it('KOOS tem 42 itens em 5 subescalas', () => {
    const cont = (s: string) => itens('KOOS').filter((i) => i.subescala === s).length;
    expect([cont('Dor'), cont('Sintomas'), cont('AVD'), cont('Esporte/Lazer'), cont('Qualidade de vida')]).toEqual([9, 7, 17, 5, 4]);
  });
  it('HOOS tem 40 itens', () => {
    const cont = (s: string) => itens('HOOS').filter((i) => i.subescala === s).length;
    expect([cont('Dor'), cont('Sintomas'), cont('AVD'), cont('Esporte/Lazer'), cont('Qualidade de vida')]).toEqual([10, 5, 17, 4, 4]);
  });
  it('0 → 100 e 4 → 0', () => {
    expect(r('KOOS', todos('KOOS', 0)).subescalas.Dor).toBe(100);
    expect(r('KOOS', todos('KOOS', 4)).subescalas.Dor).toBe(0);
    expect(r('HOOS', todos('HOOS', 2)).subescalas.AVD).toBe(50);
  });
  it('subescala com menos da metade respondida não é calculada', () => {
    const resp = todos('KOOS', 1);
    itens('KOOS').filter((i) => i.subescala === 'Qualidade de vida').slice(0, 3).forEach((i) => { resp[i.id] = null; });
    const res = r('KOOS', resp);
    expect(res.subescalas['Qualidade de vida']).toBeUndefined();
    expect(res.detalhes).toMatch(/Qualidade de vida/);
  });
});

it('catálogo inclui os 11 validados', () => {
  expect(VALIDADOS.map((q) => q.codigo)).toEqual(
    ['EPC', 'DN4', 'ODI', 'PSEQ', 'SBST', 'SPADI', 'FIBROMIALGIA', 'AOFAS', 'RAND36', 'KOOS', 'HOOS'],
  );
});
