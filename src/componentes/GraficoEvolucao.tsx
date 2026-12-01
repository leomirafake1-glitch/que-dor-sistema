import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts';
import type { Resposta } from '../dominio/tipos';
import { dataBr } from '../util/cpf';

const CORES = ['#0f766e', '#b45309', '#1d4ed8', '#be123c', '#6d28d9', '#15803d', '#a16207', '#0e7490'];

/** Linha por série (total, ou cada subescala), uma ponto por resposta, em ordem de data. */
export default function GraficoEvolucao({ respostas, largura = 340 }: { respostas: Resposta[]; largura?: number }) {
  const temTotal = respostas.some((r) => r.resultado.total !== undefined);
  const series = temTotal ? ['Total'] : [...new Set(respostas.flatMap((r) => Object.keys(r.resultado.subescalas)))];
  const dados = respostas.map((r) => ({
    data: dataBr(r.respondidoEm),
    ...(temTotal ? { Total: r.resultado.total } : r.resultado.subescalas),
  }));
  return (
    <LineChart width={largura} height={170} data={dados} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
      <CartesianGrid strokeDasharray="3 3" />
      <XAxis dataKey="data" fontSize={11} />
      <YAxis fontSize={11} />
      <Tooltip />
      {series.map((s, k) => (
        <Line key={s} type="monotone" dataKey={s} stroke={CORES[k % CORES.length]} strokeWidth={2} dot isAnimationActive={false} />
      ))}
    </LineChart>
  );
}
