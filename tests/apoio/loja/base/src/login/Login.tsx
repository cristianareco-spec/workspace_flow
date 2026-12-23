import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { chama } from '../api';
import { Botao } from '../ui/Botao';
import { Campo } from '../ui/Campo';
import { pedirCodigo } from './codigo';

export function Login() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const vai = useNavigate();

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    await chama('POST', '/api/entrar', { email, senha });
    vai('/');
  }
  return (
    <main>
      <h1>Entrar na loja</h1>
      <form onSubmit={entrar}>
        <Campo nome="E-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Campo nome="Senha" type="password" value={senha} onChange={(e) => setSenha(e.target.value)} />
        <Botao forte>Entrar</Botao>
      </form>
      <Botao onClick={() => pedirCodigo(email)}>Esqueci a senha</Botao>
    </main>
  );
}
