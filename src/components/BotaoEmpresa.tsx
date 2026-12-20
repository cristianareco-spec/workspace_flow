import type { SsoProvedor } from '../platform';
import { asset } from '../config';

/** Textos e logos oficiais de cada provedor (diretrizes de marca do Google e da Microsoft). */
export const PROVEDOR_SSO: Record<SsoProvedor, { nome: string; logo: string; texto: string }> = {
  google: { nome: 'Google Workspace', logo: '/marcas/google.svg', texto: 'Fazer login com o Google' },
  microsoft: { nome: 'Microsoft Entra ID (365)', logo: '/marcas/microsoft.svg', texto: 'Entrar com a Microsoft' },
  keycloak: { nome: 'Keycloak', logo: '/marcas/keycloak.svg', texto: 'Entrar com Keycloak' },
};

export function LogoProvedor({ p, size = 20 }: { p: SsoProvedor; size?: number }) {
  return <img src={asset(PROVEDOR_SSO[p].logo)} alt="" width={size} height={size} style={{ display: 'block', objectFit: 'contain', flex: 'none' }} draggable={false} />;
}

/** Botão de login da empresa, no padrão visual de cada provedor (fundo neutro, logo sem alteração). */
export function BotaoEmpresa({ p, onClick, busy, texto }: { p: SsoProvedor; onClick: () => void; busy?: boolean; texto?: string }) {
  return (
    <button type="button" className={`sso-btn sso-${p}`} onClick={onClick} disabled={busy} aria-busy={busy || undefined}>
      <LogoProvedor p={p} />
      <span>{busy ? 'Continue no navegador…' : texto ?? PROVEDOR_SSO[p].texto}</span>
    </button>
  );
}
