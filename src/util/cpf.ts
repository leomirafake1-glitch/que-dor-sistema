const digitos = (v: string) => v.replace(/\D/g, '');

export function cpfValido(cpf: string): boolean {
  const d = digitos(cpf);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}

export function mascararCpf(v: string): string {
  return digitos(v).slice(0, 11)
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}

export function mascararTelefone(v: string): string {
  const d = digitos(v).slice(0, 11);
  if (d.length <= 2) return d;
  const meio = d.length === 11 ? 7 : 6;
  return `(${d.slice(0, 2)}) ${d.slice(2, meio)}${d.length > meio ? '-' + d.slice(meio) : ''}`;
}

/** dd/mm/aaaa a partir de 'aaaa-mm-dd' (data pura) ou de um ISO com hora (convertido para o fuso local). */
export function dataBr(iso: string): string {
  if (iso.length > 10) {
    const d = new Date(iso);
    if (!Number.isNaN(d.getTime())) return d.toLocaleDateString('pt-BR');
  }
  const [a, m, d] = iso.slice(0, 10).split('-');
  return a && m && d ? `${d}/${m}/${a}` : iso;
}

/** 'aaaa-mm-dd' no fuso local. */
export const diaLocal = (iso: string) => new Date(iso).toLocaleDateString('sv-SE');

/** Data digitada: põe as barras sozinho (dd/mm/aaaa). */
export function mascararData(v: string): string {
  return digitos(v).slice(0, 8)
    .replace(/(\d{2})(\d)/, '$1/$2')
    .replace(/(\d{2})(\d)/, '$1/$2');
}

/** 'dd/mm/aaaa' → 'aaaa-mm-dd', ou '' se não for uma data que existe. */
export function dataIso(br: string): string {
  const m = br.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return '';
  const [, d, mes, a] = m;
  const data = new Date(Number(a), Number(mes) - 1, Number(d));
  return data.getFullYear() === Number(a) && data.getMonth() === Number(mes) - 1 && data.getDate() === Number(d) ? `${a}-${mes}-${d}` : '';
}
