import { cpfValido, dataBr, dataIso, diaLocal, mascararCpf, mascararData, mascararTelefone } from './cpf';

it('aceita CPF com dígitos verificadores corretos', () => {
  expect(cpfValido('529.982.247-25')).toBe(true);
});
it('recusa CPF com todos os dígitos iguais', () => {
  expect(cpfValido('111.111.111-11')).toBe(false);
});
it('recusa CPF com dígito verificador errado', () => {
  expect(cpfValido('529.982.247-24')).toBe(false);
  expect(cpfValido('123')).toBe(false);
});
it('mascara CPF e telefone', () => {
  expect(mascararCpf('52998224725')).toBe('529.982.247-25');
  expect(mascararCpf('5299')).toBe('529.9');
  expect(mascararTelefone('67999991234')).toBe('(67) 99999-1234');
  expect(mascararTelefone('6733334444')).toBe('(67) 3333-4444');
});

it('dataBr usa o fuso local para datas com hora e mantém datas puras', () => {
  expect(dataBr('1990-05-10')).toBe('10/05/1990');
  const iso = new Date(2026, 10, 27, 23, 30).toISOString(); // 23h30 local
  expect(dataBr(iso)).toBe('27/11/2026');
  expect(diaLocal(iso)).toBe('2026-11-27');
});

it('mascararData põe as barras enquanto digita e dataIso só aceita data real', () => {
  expect(mascararData('2')).toBe('2');
  expect(mascararData('251')).toBe('25/1');
  expect(mascararData('25121990')).toBe('25/12/1990');
  expect(mascararData('25/12/19901')).toBe('25/12/1990');
  expect(dataIso('25/12/1990')).toBe('1990-12-25');
  expect(dataIso('31/02/1990')).toBe('');
  expect(dataIso('25/12/90')).toBe('');
  expect(dataIso('')).toBe('');
});
