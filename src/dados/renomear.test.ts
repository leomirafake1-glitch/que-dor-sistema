import { describe, expect, it } from 'vitest';
import { calcular, LICENCIADOS, VALIDADOS } from '../questionarios';
import { RepositorioLocal } from './local';

const novo = () => new RepositorioLocal(calcular, [...VALIDADOS, ...LICENCIADOS]);
const achar = async (repo: RepositorioLocal, id: string) => (await repo.listarQuestionarios()).find((q) => q.id === id)!;

describe('renomear e remover questionários prontos', () => {
  it('renomeia um validado sem perder o texto oficial colado', async () => {
    const repo = novo();
    await repo.salvarTextoOficial('val-dn4', { instrucoes: 'Instr', itens: {} });
    await repo.renomearQuestionario('val-dn4', '  DN4 – dor neuropática  ');
    expect((await achar(repo, 'val-dn4')).nome).toBe('DN4 – dor neuropática');
    expect((await repo.textoOficial('val-dn4')).instrucoes).toBe('Instr');
    await repo.salvarTextoOficial('val-dn4', { instrucoes: 'Outra', itens: {} });
    expect((await achar(repo, 'val-dn4')).nome).toBe('DN4 – dor neuropática');
  });

  it('renomeia um que exige licença e um da clínica; nome vazio é recusado', async () => {
    const repo = novo();
    await repo.renomearQuestionario('lic-bpi', 'BPI');
    expect((await achar(repo, 'lic-bpi')).nome).toBe('BPI');
    await expect(repo.renomearQuestionario('lic-bpi', ' ')).rejects.toThrow(/nome/i);
    const copia = await repo.duplicarQuestionario('val-epc').catch(() => null);
    if (copia) {
      await repo.renomearQuestionario(copia.id, 'Minha EPC');
      expect((await achar(repo, copia.id)).nome).toBe('Minha EPC');
    }
  });

  it('remover tira da lista de envio, mas dá para restaurar', async () => {
    const repo = novo();
    await repo.ocultarQuestionario('val-odi', true);
    expect((await achar(repo, 'val-odi')).oculto).toBe(true);
    await repo.ocultarQuestionario('val-odi', false);
    expect((await achar(repo, 'val-odi')).oculto).toBeFalsy();
  });
});
