import { calcularConfiguravel, faixaDe } from './pontuacao';
import type { Item, PontuacaoConfiguravel } from './tipos';

const escala = (id: string, subescala = 'A', max = 4): Item => ({
  id, tipo: 'escala', enunciado: id, min: 0, max, obrigatorio: true, subescala,
});

describe('calcularConfiguravel', () => {
  it('soma por subescala e classifica pela faixa', () => {
    const p: PontuacaoConfiguravel = {
      tipo: 'configuravel',
      subescalas: [{ nome: 'A', regra: 'soma', faixas: [{ de: 0, ate: 4, rotulo: 'Leve' }, { de: 5, ate: 8, rotulo: 'Moderado' }] }],
    };
    const r = calcularConfiguravel([escala('a'), escala('b'), escala('c')], p, { a: 1, b: 2, c: 3 });
    expect(r.subescalas.A).toBe(6);
    expect(r.classificacoes!.A).toBe('Moderado');
  });

  it('media ignora itens em branco', () => {
    const p: PontuacaoConfiguravel = { tipo: 'configuravel', subescalas: [{ nome: 'A', regra: 'media' }] };
    const r = calcularConfiguravel([escala('a'), escala('b'), escala('c')], p, { a: 2, b: null, c: 4 });
    expect(r.subescalas.A).toBe(3);
  });

  it('percentual usa só os máximos dos itens respondidos', () => {
    const p: PontuacaoConfiguravel = { tipo: 'configuravel', subescalas: [{ nome: 'A', regra: 'percentual' }] };
    const r = calcularConfiguravel([escala('a', 'A', 5), escala('b', 'A', 5)], p, { a: 5, b: null });
    expect(r.subescalas.A).toBe(100);
  });

  it('percentual usa o maior valor das opções de itens de escolha', () => {
    const itens: Item[] = [{ id: 'a', tipo: 'escolha', enunciado: 'a', obrigatorio: true, subescala: 'A',
      opcoes: [{ rotulo: 'x', valor: 0 }, { rotulo: 'y', valor: 3 }] }];
    const p: PontuacaoConfiguravel = { tipo: 'configuravel', subescalas: [{ nome: 'A', regra: 'percentual' }] };
    expect(calcularConfiguravel(itens, p, { a: 1.5 }).subescalas.A).toBe(50);
  });

  it('total soma todas as subescalas e classifica', () => {
    const p: PontuacaoConfiguravel = {
      tipo: 'configuravel',
      subescalas: [{ nome: 'A', regra: 'soma' }, { nome: 'B', regra: 'soma' }],
      total: { regra: 'soma', faixas: [{ de: 0, ate: 3, rotulo: 'Baixo' }, { de: 4, ate: 99, rotulo: 'Alto' }] },
    };
    const r = calcularConfiguravel([escala('a', 'A'), escala('b', 'B')], p, { a: 2, b: 3 });
    expect(r.total).toBe(5);
    expect(r.classificacao).toBe('Alto');
  });

  it('item texto não entra na conta', () => {
    const itens: Item[] = [escala('a'), { id: 't', tipo: 'texto', enunciado: 't', obrigatorio: false, subescala: 'A' }];
    const p: PontuacaoConfiguravel = { tipo: 'configuravel', subescalas: [{ nome: 'A', regra: 'soma' }] };
    expect(calcularConfiguravel(itens, p, { a: 2, t: 'qualquer' }).subescalas.A).toBe(2);
  });

  it('sim_nao vale 1 para sim', () => {
    const itens: Item[] = [{ id: 's', tipo: 'sim_nao', enunciado: 's', obrigatorio: true, subescala: 'A' }];
    const p: PontuacaoConfiguravel = { tipo: 'configuravel', subescalas: [{ nome: 'A', regra: 'percentual' }] };
    expect(calcularConfiguravel(itens, p, { s: 1 }).subescalas.A).toBe(100);
  });
});

describe('faixaDe', () => {
  it('inclui os dois limites', () => {
    const f = [{ de: 0, ate: 20, rotulo: 'X' }, { de: 21, ate: 40, rotulo: 'Y' }];
    expect(faixaDe(20, f)).toBe('X');
    expect(faixaDe(21, f)).toBe('Y');
    expect(faixaDe(41, f)).toBeUndefined();
  });
});
