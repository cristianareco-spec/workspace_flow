/**
 * Configuração de marca e de conteúdo. Nada aqui é específico de uma empresa:
 * cada instalação define o próprio nome, cores, equipe e fases pelo arquivo .env
 * (veja .env.example). Sem .env, vale o padrão neutro abaixo.
 */
import { T_SIMBOLO } from './components/tramaPaths';

const env = import.meta.env;

/** Endereço de um arquivo de public/ que vale no navegador (/x) e no app instalado (file://…/dist/x). */
export const asset = (p: string) => (/^(https?:|data:|blob:|trama:)/.test(p) ? p : (typeof window !== 'undefined' && window.location.protocol === 'file:' ? './' : '/') + p.replace(/^\.?\//, ''));

const list = (v: string | undefined) => v?.split(',').map((s) => s.trim()).filter(Boolean);

const name = env.VITE_APP_NAME || 'trama';
/** Verdadeiro quando a instalação não trocou a marca: vale o logo e as animações do trama. */
export const marcaPadrao = !env.VITE_APP_NAME && !env.VITE_BRAND_LOGO;

export const config = {
  /** Nome do produto (aba do navegador e marca na barra lateral). */
  name,
  /** Logo (barra lateral, tela de entrada). Troque public/brand/logo.svg ou aponte VITE_BRAND_LOGO para outro arquivo. */
  logo: asset(env.VITE_BRAND_LOGO || 'brand/logo.svg'),
  /** Letra ou sigla curta mostrada no quadrado da marca. */
  mark: env.VITE_APP_MARK || name.charAt(0).toUpperCase(),
  /** Nome da equipe ou organização acima do título "Espaços". */
  team: env.VITE_TEAM_NAME || '',
  /** Cor de acento: botões primários, seleção, etapas, conexões ativas. */
  accent: env.VITE_BRAND_ACCENT || '#D93A17',
  /** Cor de tinta: texto, bordas e sombras são derivados dela. */
  ink: env.VITE_BRAND_INK || '#0A0A0A',
  /** Fases padrão de um espaço novo, na ordem. */
  phases: list(env.VITE_PHASES) ?? ['Descoberta', 'Kickoff', 'Configuração', 'Validação', 'Treinamento', 'Go-live', 'Hypercare'],
  /** Conteúdo de exemplo na primeira abertura. O app instalado começa vazio, como produto de verdade; a versão web de demonstração traz os exemplos. VITE_DEMO força um ou outro. */
  demo: env.VITE_DEMO ? env.VITE_DEMO !== 'false' : !(typeof window !== 'undefined' && window.location.protocol === 'file:'),
  /** Pessoa usando o app até o login entrar. */
  user: { name: env.VITE_USER_NAME || 'Você' },
};

/** Símbolo "t." da marca, usado como ícone da aba. */
const SIMBOLO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="116" fill="#FF5A36"/><g transform="translate(110.83 394.99) scale(1.6890)"><path fill="#fff" d="${T_SIMBOLO}"/><circle cx="146.76" cy="-28" r="28" fill="#0A0A0A"/></g></svg>`;

/** Aplica a marca. Sem .env valem os tokens do tema (src/styles/tokens.css), que trocam o acento entre claro e escuro;
 *  uma instalação white-label fixa a própria cor de acento e de tinta. */
export function applyBrand() {
  const root = document.documentElement.style;
  if (env.VITE_BRAND_ACCENT) {
    root.setProperty('--accent', config.accent);
    root.setProperty('--accent-fg', claro(config.accent) ? '#0A0A0A' : '#FFFFFF');
    root.setProperty('--brand', config.accent);
  }
  if (env.VITE_BRAND_INK) {
    root.setProperty('--ink', config.ink);
    root.setProperty('--ink-rgb', hexToRgb(config.ink));
  }
  document.title = config.name;
  const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (icon) {
    const svg = marcaPadrao ? SIMBOLO : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${config.ink}"/><text x="16" y="21.5" text-anchor="middle" font-family="system-ui,sans-serif" font-size="${config.mark.length > 1 ? 12 : 15}" font-weight="600" fill="#fff">${escapeXml(config.mark)}</text></svg>`;
    icon.href = 'data:image/svg+xml,' + encodeURIComponent(svg);
  }
}

/** Cor clara o bastante para pedir texto escuro por cima. */
function claro(hex: string) {
  const [r, g, b] = hexToRgb(hex).split(' ').map(Number);
  return (0.299 * r + 0.587 * g + 0.114 * b) > 150;
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : parts[0]?.[1] ?? '')).toUpperCase();
}

function hexToRgb(hex: string) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}
function escapeXml(s: string) {
  return s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
