import { useEffect, useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { chama } from './api';
import { MENU } from './menu';
import { Botao } from './ui/Botao';

export function Layout() {
  const [eu, setEu] = useState<{ nome: string }>();
  useEffect(() => { chama('GET', '/api/eu').then(setEu); }, []);
  return (
    <div className="app">
      <nav>{MENU.map((m) => <Link key={m.para} to={m.para}>{m.nome}</Link>)}</nav>
      <header>{eu?.nome}<Botao onClick={() => chama('POST', '/api/sair')}>Sair</Botao></header>
      <Outlet />
    </div>
  );
}
