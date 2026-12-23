/** Valores de estilo do Editor de telas (0.42): cores, sombras, degradês e a pergunta "ficou como a pessoa pediu?". */

/** Separa por vírgula ou espaço, sem entrar em parênteses. */
export function separar(t: string, por: ',' | ' '): string[] {
  const out: string[] = []; let n = 0, p = '';
  for (const c of t) { if (c === '(') n++; if (c === ')') n--; if (!n && (por === ',' ? c === ',' : /\s/.test(c))) { if (p.trim()) out.push(p.trim()); p = ''; } else p += c; }
  if (p.trim()) out.push(p.trim()); return out;
}
export const num = (n: number) => String(Math.round(n * 1000) / 1000);
export const px = (v: string | undefined) => { const n = parseFloat(v ?? ''); return Number.isFinite(n) ? n : 0; };

/** #rrggbb, ou #rrggbbaa quando é transparente. Vazio se não for uma cor que dê para ler sem a página. */
export function hex(c: string): string {
  const t = c.trim().toLowerCase(), dois = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  const h = /^#([\da-f]{3,8})$/.exec(t)?.[1];
  if (h) { const cheio = h.length < 5 ? [...h].map((x) => x + x).join('') : h; return `#${cheio.length === 8 && cheio.endsWith('ff') ? cheio.slice(0, 6) : cheio}`; }
  if (t === 'transparent') return '#00000000'; if (t === 'white') return '#ffffff'; if (t === 'black') return '#000000';
  const m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+)(%?))?\s*\)$/.exec(t); if (!m) return '';
  const a = m[4] === undefined ? 1 : Number(m[4]) / (m[5] ? 100 : 1);
  return `#${dois(+m[1])}${dois(+m[2])}${dois(+m[3])}${a >= 1 ? '' : dois(a * 255)}`;
}
export const alfa = (h: string) => (h.length === 9 ? parseInt(h.slice(7), 16) / 255 : 1);
export const comAlfa = (h: string, a: number) => { const b = hex(h).slice(0, 7) || '#000000'; return a >= 1 ? b : b + Math.max(0, Math.round(a * 255)).toString(16).padStart(2, '0'); };
/** A cor como se escreve num arquivo: #rrggbb, ou rgba() quando é transparente. */
export const corEscrita = (h: string) => { const c = hex(h); if (c.length !== 9) return c || h; const v = (i: number) => parseInt(c.slice(i, i + 2), 16); return `rgba(${v(1)}, ${v(3)}, ${v(5)}, ${num(Math.round(alfa(c) * 100) / 100)})`; };
const perto = (a: string, b: string, t = 3) => { const x = hex(a), y = hex(b); if (!x || !y) return a.trim() === b.trim(); if (alfa(x) < 0.01 && alfa(y) < 0.01) return true; for (let i = 1; i < 9; i += 2) if (Math.abs(parseInt(x.slice(i, i + 2) || 'ff', 16) - parseInt(y.slice(i, i + 2) || 'ff', 16)) > t) return false; return true; };

export type Camada = { x: number; y: number; borrao: number; abre: number; cor: string; dentro: boolean };
/** As sombras de um elemento. As camadas transparentes, que o Tailwind sempre põe, ficam de fora. */
export function lerSombra(css: string | undefined): Camada[] {
  if (!css || css === 'none') return [];
  return separar(css, ',').map((c) => {
    const p = separar(c, ' '), n = p.filter((x) => /^-?[\d.]+(px|rem|em)?$/.test(x)).map((x) => px(x) * (/r?em$/.test(x) ? 16 : 1)), cor = p.find((x) => !/^-?[\d.]+(px|rem|em)?$|^inset$/.test(x)) ?? '#000000';
    return { x: n[0] ?? 0, y: n[1] ?? 0, borrao: n[2] ?? 0, abre: n[3] ?? 0, cor: hex(cor) || cor, dentro: p.includes('inset') };
  }).filter((c) => alfa(c.cor) > 0.003 && (c.x || c.y || c.borrao || c.abre));
}
/** Um anel (ring) é uma sombra sem borrão nem deslocamento: ele não é a sombra que a pessoa vê e fica como está. */
export const ehAnel = (c: Camada) => !c.x && !c.y && !c.borrao && c.abre > 0;
const p = (n: number) => (n ? `${num(n)}px` : '0');
export const sombraCss = (l: Camada[]) => l.map((c) => `${c.dentro ? 'inset ' : ''}${p(c.x)} ${p(c.y)} ${p(c.borrao)} ${p(c.abre)} ${corEscrita(c.cor)}`).join(', ') || 'none';

export type Degrade = { /** Para onde vai: t, tr, r, br, b, bl, l, tl, ou o ângulo em graus. */ para: string; cores: { cor: string; pos: string }[] };
const LADOS: Record<string, string> = { t: 'to top', tr: 'to top right', r: 'to right', br: 'to bottom right', b: 'to bottom', bl: 'to bottom left', l: 'to left', tl: 'to top left' };
const RETO: Record<string, string> = { 0: 't', 90: 'r', 180: 'b', 270: 'l', 360: 't' };
/** Só degradê em linha reta, com as cores à vista. O resto (círculo, imagem junto) a pessoa pede à IA. */
export function lerDegrade(css: string | undefined): Degrade | null {
  const m = /^linear-gradient\(([\s\S]*)\)$/.exec((css ?? '').trim()); if (!m) return null;
  const l = separar(m[1], ','); let para = 'b';
  const d = l[0].replace(/\s*\bin [\w-]+(?: \w+ hue)?/g, '').trim();
  if (/^to /.test(d)) { const s = d.slice(3).split(/\s+/).sort((a) => (/top|bottom/.test(a) ? -1 : 1)).join(' '); para = Object.keys(LADOS).find((k) => LADOS[k] === `to ${s}`) ?? 'b'; l.shift(); }
  else if (/^-?[\d.]+deg$/.test(d)) { const g = ((parseFloat(d) % 360) + 360) % 360; para = RETO[g] ?? num(g); l.shift(); }
  else if (!d || d !== l[0].trim()) l.shift();
  const cores = l.map((x) => { const q = separar(x, ' '); return { cor: hex(q[0]) || q[0], pos: q[1] ?? '' }; });
  if (cores.length < 2 || cores.some((c) => !hex(c.cor))) return null;
  const u = cores.length - 1; return { para, cores: cores.map((c, i) => ({ ...c, pos: (i === 0 && c.pos === '0%') || (i === u && c.pos === '100%') || (u === 2 && i === 1 && c.pos === '50%') ? '' : c.pos })) };
}
export const degradeCss = (d: Degrade, espaco = '') => `linear-gradient(${LADOS[d.para] ?? `${d.para}deg`}${espaco && ` ${espaco}`}, ${d.cores.map((c) => corEscrita(c.cor) + (c.pos && ` ${c.pos}`)).join(', ')})`;

/** O estilo que a página mostra é o que foi pedido? As cores já chegam em #rrggbb. */
export function mesmoValor(prop: string, a: string | undefined, b: string | undefined): boolean {
  const x = (a ?? '').trim(), y = (b ?? '').trim(); if (x === y) return true;
  if (/color$/.test(prop)) return perto(x, y);
  if (prop === 'box-shadow') { const s = lerSombra(x), t = lerSombra(y); return s.length === t.length && s.every((c, i) => { const d = t[i]; return Math.abs(c.x - d.x) + Math.abs(c.y - d.y) + Math.abs(c.borrao - d.borrao) + Math.abs(c.abre - d.abre) < 0.6 && c.dentro === d.dentro && perto(c.cor, d.cor); }); }
  if (prop === 'background-image') { const s = lerDegrade(x), t = lerDegrade(y); return !!s && !!t && s.para === t.para && s.cores.length === t.cores.length && s.cores.every((c, i) => perto(c.cor, t.cores[i].cor) && c.pos === t.cores[i].pos); }
  if (/^(justify|align)-/.test(prop)) return x.replace('flex-', '') === y.replace('flex-', '');
  if (prop === 'text-align') return x.replace('start', 'left') === y.replace('start', 'left');
  if (prop === 'line-height' && (x === 'normal') !== (y === 'normal')) return false;
  if (/^-?[\d.]+(px)?$/.test(x) && /^-?[\d.]+(px)?$/.test(y)) return Math.abs(parseFloat(x) - parseFloat(y)) <= (prop === 'opacity' ? 0.006 : prop === 'letter-spacing' ? 0.06 : 0.6);
  if (prop === 'letter-spacing') return px(x) === px(y) && /^(normal|0px)$/.test(x) && /^(normal|0px)$/.test(y);
  return false;
}
