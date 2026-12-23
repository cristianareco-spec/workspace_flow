import type { ComponentProps } from 'react';

export function Campo({ nome, ...p }: ComponentProps<'input'> & { nome: string }) {
  return <label className="campo"><span>{nome}</span><input {...p} /></label>;
}
