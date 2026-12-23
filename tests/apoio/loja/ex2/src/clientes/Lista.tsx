import { useEffect, useMemo, useState } from 'react';
import { chama } from '../api';
import { Botao } from '../ui/Botao';
import { Campo } from '../ui/Campo';

type Cliente = { id: string; nome: string; email: string };

export function Lista() {
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [busca, setBusca] = useState('');
  const achados = useMemo(() => clientes.filter((c) => c.nome.toLowerCase().includes(busca.trim().toLowerCase())), [clientes, busca]);
  const buscar = () => chama('GET', '/api/clientes').then(setClientes);
  useEffect(() => { buscar(); }, []);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    await chama('POST', '/api/clientes', { nome, email });
    buscar();
  }
  return (
    <main>
      <h1>Clientes</h1>
      <form onSubmit={salvar}>
        <Campo nome="Nome" value={nome} onChange={(e) => setNome(e.target.value)} />
        <Campo nome="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Botao forte>Salvar cliente</Botao>
      </form>
      <Campo nome="Buscar pelo nome" icone="lupa" value={busca} onChange={(e) => setBusca(e.target.value)} />
      <ul>{achados.map((c) => <li key={c.id}>{c.nome} <small>{c.email}</small></li>)}</ul>
    </main>
  );
}
