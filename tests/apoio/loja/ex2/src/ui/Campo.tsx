import type { ComponentProps } from 'react';

export function Campo({ nome, icone, ...p }: ComponentProps<'input'> & { nome: string; icone?: 'lupa' }) {
  return <label className={icone ? `campo com-${icone}` : 'campo'}><span>{nome}</span><input {...p} /></label>;
}
