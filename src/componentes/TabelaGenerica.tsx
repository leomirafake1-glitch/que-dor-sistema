import { useState, type ReactNode } from 'react';
import {
  Checkbox, IconButton, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, Tooltip,
} from '@mui/material';
import VisibilityIcon from '@mui/icons-material/Visibility';
import DeleteIcon from '@mui/icons-material/Delete';

export interface Coluna<T> {
  id: string;
  rotulo: string;
  valor: (linha: T) => ReactNode;
  esconderNoCelular?: boolean;
}

interface Props<T> {
  colunas: Coluna<T>[];
  linhas: T[];
  chave: (linha: T) => string;
  nome: (linha: T) => string;
  aoVer?: (linha: T) => void;
  aoExcluir?: (linha: T) => void;
  vazio?: string;
  semCheckbox?: boolean;
}

export default function TabelaGenerica<T>({ colunas, linhas, chave, nome, aoVer, aoExcluir, vazio = 'Nenhum registro.', semCheckbox }: Props<T>) {
  const [pagina, setPagina] = useState(0);
  const [porPagina, setPorPagina] = useState(10);
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const visiveis = linhas.slice(pagina * porPagina, pagina * porPagina + porPagina);
  const temAcoes = !!(aoVer || aoExcluir);
  const esconde = { display: { xs: 'none', md: 'table-cell' } };

  return (
    <Paper variant="outlined">
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              {!semCheckbox && (
                <TableCell padding="checkbox" sx={esconde}>
                  <Checkbox
                    sx={{ color: '#fff', '&.Mui-checked': { color: '#fff' } }}
                    inputProps={{ 'aria-label': 'Selecionar todos' }}
                    checked={linhas.length > 0 && marcados.size === linhas.length}
                    onChange={(e) => setMarcados(e.target.checked ? new Set(linhas.map(chave)) : new Set())}
                  />
                </TableCell>
              )}
              {colunas.map((c) => <TableCell key={c.id} sx={c.esconderNoCelular ? esconde : undefined}>{c.rotulo}</TableCell>)}
              {temAcoes && <TableCell align="center">Detalhes</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {visiveis.length === 0 && (
              <TableRow><TableCell colSpan={colunas.length + 2} align="center" sx={{ py: 4, color: 'text.secondary' }}>{vazio}</TableCell></TableRow>
            )}
            {visiveis.map((l) => {
              const k = chave(l);
              return (
                <TableRow key={k} hover>
                  {!semCheckbox && (
                    <TableCell padding="checkbox" sx={esconde}>
                      <Checkbox
                        inputProps={{ 'aria-label': `Selecionar ${nome(l)}` }}
                        checked={marcados.has(k)}
                        onChange={(e) => {
                          const n = new Set(marcados);
                          if (e.target.checked) n.add(k); else n.delete(k);
                          setMarcados(n);
                        }}
                      />
                    </TableCell>
                  )}
                  {colunas.map((c) => <TableCell key={c.id} sx={c.esconderNoCelular ? esconde : undefined}>{c.valor(l)}</TableCell>)}
                  {temAcoes && (
                    <TableCell align="center" sx={{ whiteSpace: 'nowrap' }}>
                      {aoVer && <Tooltip title="Ver"><IconButton aria-label={`Ver ${nome(l)}`} onClick={() => aoVer(l)}><VisibilityIcon /></IconButton></Tooltip>}
                      {aoExcluir && <Tooltip title="Excluir"><IconButton aria-label={`Excluir ${nome(l)}`} onClick={() => aoExcluir(l)}><DeleteIcon /></IconButton></Tooltip>}
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
      <TablePagination
        component="div"
        count={linhas.length}
        page={Math.min(pagina, Math.max(0, Math.ceil(linhas.length / porPagina) - 1))}
        onPageChange={(_, p) => setPagina(p)}
        rowsPerPage={porPagina}
        onRowsPerPageChange={(e) => { setPorPagina(Number(e.target.value)); setPagina(0); }}
        rowsPerPageOptions={[10, 25, 50]}
        labelRowsPerPage="Linhas por página"
        labelDisplayedRows={({ from, to, count }) => `${from}-${to} de ${count}`}
      />
    </Paper>
  );
}
