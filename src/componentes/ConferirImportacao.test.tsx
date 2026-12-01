import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ConferirImportacao from './ConferirImportacao';
import { porCodigo } from '../questionarios';
import type { TextoOficial } from '../dados/local';

const abrir = (linhas: string[], aoAplicar = vi.fn()) => {
  render(<ConferirImportacao aberto q={porCodigo('EPC')} base={{ instrucoes: '', itens: {} }} linhas={linhas} aoFechar={() => {}} aoAplicar={aoAplicar} />);
  return aoAplicar;
};

it('já abre com as linhas encaixadas e aplica no texto oficial', async () => {
  const user = userEvent.setup();
  const aoAplicar = abrir(Array.from({ length: 9 }, (_, k) => `Frase ${k + 1}`));
  expect(screen.getByLabelText('Item 1 · pergunta')).toHaveValue('Frase 1');
  expect(screen.getByLabelText('Item 9 · pergunta')).toHaveValue('Frase 9');
  expect(screen.getByText(/9 de 11 campos preenchidos/)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /aplicar nos campos/i }));
  const t: TextoOficial = aoAplicar.mock.calls[0][0];
  expect(t.itens.epc1.enunciado).toBe('Frase 1');
  expect(t.itens.epc9.enunciado).toBe('Frase 9');
});

it('começar de outra linha e clicar numa linha para preencher o campo escolhido', async () => {
  const user = userEvent.setup();
  abrir(['Título do artigo', 'F1', 'F2']);
  expect(screen.getByLabelText('Item 1 · pergunta')).toHaveValue('Título do artigo');
  const linhas = screen.getByRole('list', { name: /linhas do arquivo/i });
  await user.click(within(linhas).getByRole('button', { name: /começar daqui: F1/i }));
  expect(screen.getByLabelText('Item 1 · pergunta')).toHaveValue('F1');
  expect(screen.getByLabelText('Item 2 · pergunta')).toHaveValue('F2');
  await user.click(screen.getByLabelText('Item 3 · pergunta'));
  await user.click(within(linhas).getByRole('button', { name: /usar: Título do artigo/i }));
  expect(screen.getByLabelText('Item 3 · pergunta')).toHaveValue('Título do artigo');
  expect(screen.getByLabelText('Item 4 · pergunta')).toHaveFocus();
});

it('empurrar para baixo e puxar para cima a partir de um campo', async () => {
  const user = userEvent.setup();
  abrir(['A', 'B', 'C']);
  await user.click(screen.getByRole('button', { name: /empurrar para baixo a partir de Item 2 · pergunta/i }));
  expect(screen.getByLabelText('Item 2 · pergunta')).toHaveValue('');
  expect(screen.getByLabelText('Item 3 · pergunta')).toHaveValue('B');
  await user.click(screen.getByRole('button', { name: /puxar para cima a partir de Item 1 · pergunta/i }));
  expect(screen.getByLabelText('Item 1 · pergunta')).toHaveValue('');
  expect(screen.getByLabelText('Item 2 · pergunta')).toHaveValue('B');
});

it('tabela colada: escolher a coluna do português refaz o encaixe', async () => {
  const user = userEvent.setup();
  abrir(['Item\tEnglish\tPortuguês', ...Array.from({ length: 9 }, (_, k) => `${k + 1}\tI can ${k + 1}\tEu consigo ${k + 1}`)]);
  await user.click(screen.getByRole('button', { name: 'Coluna 3' }));
  expect(screen.getByLabelText('Item 1 · pergunta')).toHaveValue('Eu consigo 1');
  expect(screen.getByLabelText('Item 9 · pergunta')).toHaveValue('Eu consigo 9');
});
