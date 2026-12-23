import type { ComponentProps } from 'react';

export function Botao({ forte, ...p }: ComponentProps<'button'> & { forte?: boolean }) {
  return <button {...p} className={forte ? 'botao forte' : 'botao'} />;
}
