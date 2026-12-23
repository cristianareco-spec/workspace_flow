import { useEffect, useState } from 'react';
import { Botao } from '../ui/Botao';
import { lerClientes, lerMes, type Linha } from './dados';
import { salvarPdf } from './pdf';

export function Mensal() {
  const [mes, setMes] = useState('2026-12');
  const [linhas, setLinhas] = useState<Linha[]>([]);
  useEffect(() => { lerMes(mes).then(setLinhas); }, [mes]);
  const emPdf = async () => salvarPdf(mes, linhas, await lerClientes());
  return (
    <main>
      <h1>Relatório mensal</h1>
      <input type="month" value={mes} onChange={(e) => setMes(e.target.value)} />
      <Botao forte onClick={emPdf}>Salvar em PDF</Botao>
      <table><tbody>{linhas.map((l) => <tr key={l.dia}><td>{l.dia}</td><td>{l.pedidos}</td><td>{l.total}</td></tr>)}</tbody></table>
    </main>
  );
}
