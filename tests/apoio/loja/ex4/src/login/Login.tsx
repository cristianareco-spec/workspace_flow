import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Botao } from '../ui/Botao';
import { Campo } from '../ui/Campo';
import { conferirCodigo, pedirCodigo } from './codigo';

export function Login() {
  const [email, setEmail] = useState('');
  const [numero, setNumero] = useState('');
  const [mandou, setMandou] = useState(false);
  const vai = useNavigate();

  async function seguir(e: React.FormEvent) {
    e.preventDefault();
    if (mandou) { await conferirCodigo(email, numero); vai('/'); } else { await pedirCodigo(email); setMandou(true); }
  }
  return (
    <main>
      <h1>Entrar na loja</h1>
      <form onSubmit={seguir}>
        {mandou ? <Campo nome="Código que chegou no e-mail" inputMode="numeric" autoFocus value={numero} onChange={(e) => setNumero(e.target.value)} />
          : <Campo nome="E-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />}
        <Botao forte>{mandou ? 'Entrar' : 'Receber o código'}</Botao>
      </form>
    </main>
  );
}
