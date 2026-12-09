import { describe, expect, it } from 'vitest';
import type { Item } from '../dominio/tipos';
import { paginar } from './FluxoQuestionario';

const r = (id: string, grupo?: string): Item => ({ id, tipo: 'escala', enunciado: id, min: 0, max: 10, obrigatorio: true, grupo });

describe('pergunta com várias réguas', () => {
  it('réguas do mesmo grupo ficam na mesma tela', () => {
    const telas = paginar([r('dor'), r('ativ', 'g1'), r('humor', 'g1'), r('sono', 'g1'), r('fim')]);
    expect(telas.map((t) => t.map((i) => i.id))).toEqual([['dor'], ['ativ', 'humor', 'sono'], ['fim']]);
  });
});
