import { describe, expect, it } from 'vitest';
import type { Item } from '../dominio/tipos';
import { valorDoItem } from '../dominio/pontuacao';
import { textoDaResposta } from '../componentes/RespostaDetalhe';
import { validarRespostas } from './local';

const lista: Item = { id: 'trat', tipo: 'lista', enunciado: 'Tratamentos', campos: ['Nome', 'Início', 'Dose'], obrigatorio: false };
const escala: Item = { id: 'dor', tipo: 'escala', enunciado: 'Dor', min: 0, max: 10, obrigatorio: true };

describe('pergunta do tipo lista', () => {
  it('guarda as linhas preenchidas e descarta as vazias', () => {
    const r = validarRespostas([escala, lista], { dor: 3, trat: [['Dipirona', '2024', '1x/dia'], ['', ' ', ''], ['Fisioterapia', '', '']] });
    expect(r.trat).toEqual([['Dipirona', '2024', '1x/dia'], ['Fisioterapia', '', '']]);
  });

  it('lista vazia conta como em branco: obrigatória dá erro, opcional some', () => {
    expect(validarRespostas([escala, lista], { dor: 1, trat: [['', '', '']] })).toEqual({ dor: 1 });
    expect(() => validarRespostas([escala, { ...lista, obrigatorio: true }], { dor: 1, trat: [] })).toThrow(/obrigatória/);
  });

  it('recusa formato errado (linha com número de campos diferente ou não texto)', () => {
    expect(() => validarRespostas([escala, lista], { dor: 1, trat: [['a', 'b']] })).toThrow(/inválida/);
    expect(() => validarRespostas([escala, lista], { dor: 1, trat: [1, 2] as unknown as number[] })).toThrow(/inválida/);
  });

  it('não pontua e aparece legível nos resultados', () => {
    expect(valorDoItem(lista, [['a', 'b', 'c']])).toBeNull();
    expect(textoDaResposta(lista, [['Dipirona', '2024', '1x/dia'], ['Fisioterapia', '', '']]))
      .toBe('Nome: Dipirona · Início: 2024 · Dose: 1x/dia | Nome: Fisioterapia');
  });
});
