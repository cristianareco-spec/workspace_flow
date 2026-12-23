import type { ComponentProps } from 'react';

export function Campo({ nome, copiar, ...p }: ComponentProps<'input'> & { nome: string; copiar?: boolean }) {
  return (
    <label className="campo">
      <span>{nome}</span>
      <input {...p} />
      {copiar && <button type="button" onClick={() => navigator.clipboard.writeText(String(p.value))}>Copiar</button>}
    </label>
  );
}
