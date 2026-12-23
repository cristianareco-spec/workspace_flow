import type { ComponentProps } from 'react';

/** O rótulo fica sempre à vista, mesmo com o campo cheio. */
export function Campo({ nome, ...p }: ComponentProps<'input'> & { nome: string }) {
  return <label className="campo"><span>{nome}</span><input aria-label={nome} {...p} /></label>;
}
