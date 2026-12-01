import { juntarQuebras, limparLinhas, linhasDoPdf } from './importar';

/**
 * Lê no próprio navegador (nada é enviado) um .docx, .pdf ou .txt e devolve as linhas limpas.
 * Os leitores de Word e PDF só são carregados quando usados.
 */
export async function lerArquivo(arquivo: File): Promise<string[]> {
  const nome = arquivo.name.toLowerCase();
  if (nome.endsWith('.docx')) {
    const mammoth = (await import('mammoth')).default;
    const r = await mammoth.extractRawText({ arrayBuffer: await arquivo.arrayBuffer() });
    return limparLinhas(r.value);
  }
  if (nome.endsWith('.pdf')) {
    const pdfjs = await import('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await arquivo.arrayBuffer()) }).promise;
    const paginas: { str: string; x: number; y: number; w: number }[][] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const conteudo = await (await doc.getPage(n)).getTextContent();
      paginas.push(conteudo.items.flatMap((i) => ('str' in i ? [{ str: i.str, x: i.transform[4], y: i.transform[5], w: i.width }] : [])));
    }
    return juntarQuebras(limparLinhas(linhasDoPdf(paginas).join('\n')));
  }
  if (nome.endsWith('.doc')) throw new Error('Arquivo .doc antigo: abra no Word e salve como .docx (ou PDF).');
  return limparLinhas(await arquivo.text());
}
