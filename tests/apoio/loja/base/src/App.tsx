import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './Layout';
import { Inicio } from './inicio/Inicio';
import { Lista } from './clientes/Lista';
import { Checkout } from './checkout/Checkout';
import { Mensal } from './relatorio/Mensal';
import { Login } from './login/Login';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/entrar" element={<Login />} />
        <Route element={<Layout />}>
          <Route path="/" element={<Inicio />} />
          <Route path="/clientes" element={<Lista />} />
          <Route path="/checkout/:id" element={<Checkout />} />
          <Route path="/relatorio" element={<Mensal />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
