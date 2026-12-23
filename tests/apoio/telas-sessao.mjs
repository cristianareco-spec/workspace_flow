/**
 * Editor de telas (0.42) sem o app: um projeto de verdade no servidor de desenvolvimento dele, um navegador de verdade
 * no lugar da janela, e o disco no lugar da ponte do Electron. A sessão é a mesma que roda dentro do trama.
 */
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { Sessao } from '../../src/data/telas/sessao.ts';

export const { chromium } = createRequire(import.meta.url)('playwright');
const { atalhoDeTelas } = createRequire(import.meta.url)('../../electron/browser.cjs');
export const espera = (ms) => new Promise((r) => setTimeout(r, ms));
export async function ate(f, ms = 15000, cada = 60) { const t = Date.now(); for (;;) { const v = await f(); if (v) return v; if (Date.now() - t > ms) return v; await espera(cada); } }

const PULA = new Set(['node_modules', '.git', '.next', 'dist', 'build', '.vite']);
const andar = (d, out = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.isDirectory()) { if (!PULA.has(e.name)) andar(path.join(d, e.name), out); } else out.push(path.join(d, e.name)); } return out; };
/** A mesma conversa que a ponte do Electron tem com a tela (electron/projeto.cjs): ler, procurar e gravar com hora. */
export function ioDoDisco(root, conta = {}) {
  const cheio = (f) => path.join(root, f);
  return {
    root,
    ler: async (f) => { conta.ler = (conta.ler ?? 0) + 1; try { const st = fs.statSync(cheio(f)); return st.isFile() && st.size < 2e6 ? { texto: fs.readFileSync(cheio(f), 'utf8'), mtime: st.mtimeMs } : null; } catch { return null; } },
    buscar: async (t) => {
      conta.buscar = (conta.buscar ?? 0) + 1; const q = t.trim().toLowerCase(), out = []; if (q.length < 2) return out;
      for (const f of andar(root)) { if (out.length >= 120) break; const r = path.relative(root, f).split(path.sep).join('/'); if (r.toLowerCase().includes(q)) out.push({ arquivo: r, linha: 0 }); if (!/\.(tsx?|jsx?|mjs|cjs|css|scss|html|vue|svelte|json|md)$/.test(f)) continue; const l = fs.readFileSync(f, 'utf8').split('\n'); for (let n = 0, c = 0; n < l.length && c < 3; n++) if (l[n].toLowerCase().includes(q)) { out.push({ arquivo: r, linha: n + 1 }); c++; } }
      return out;
    },
    daPasta: async (f) => { try { const r = path.relative(fs.realpathSync(root), fs.realpathSync(f)); return r && !r.startsWith('..') ? r.split(path.sep).join('/') : ''; } catch { return null; } },
    gravar: async (f, texto, mtime) => { conta.gravar = (conta.gravar ?? 0) + 1; const st = fs.statSync(cheio(f)); if (Math.abs(st.mtimeMs - mtime) > 2) throw new Error('O arquivo mudou no disco desde que você abriu. Recarregue antes de salvar.'); fs.writeFileSync(cheio(f), texto, 'utf8'); return { mtime: fs.statSync(cheio(f)).mtimeMs }; },
  };
}
/** Sobe o servidor do projeto e espera ele responder. */
export async function servir(pasta, comando, url) {
  const p = spawn(comando[0], comando.slice(1), { cwd: pasta, env: { ...process.env, BROWSER: 'none', NEXT_TELEMETRY_DISABLED: '1' }, detached: true }); let saida = ''; p.stdout.on('data', (d) => { saida += d; }); p.stderr.on('data', (d) => { saida += d; });
  const pronto = await ate(() => fetch(url).then((r) => r.status < 500, () => false), 60000, 200); if (!pronto) { try { process.kill(-p.pid); } catch { /* já caiu */ } throw new Error(`O servidor de ${pasta} não respondeu:\n${saida.slice(-800)}`); }
  return { parar: () => { try { process.kill(-p.pid); } catch { /* já caiu */ } }, saida: () => saida };
}
const SESSOES = [];
/** Quantos avisos da página o editor jogou fora, em todas as telas abertas pelo teste. No uso normal é zero. */
export const recusados = () => SESSOES.reduce((n, s) => n + s.recusados, 0);
/** Uma tela do projeto com a sessão do editor ligada. */
export async function abrirTela(nav, { pasta, url, w = 1180, h = 800, op, io }) {
  const page = await nav.newPage({ viewport: { width: w, height: h } }), conta = {}, avisos = [], erros = [];
  const s = new Sessao(io ?? ioDoDisco(pasta, conta), op); SESSOES.push(s); page.on('pageerror', (e) => erros.push(String(e)));
  page.on('console', (m) => { const t = m.text(); if (t.startsWith('__TELAS__')) { const o = JSON.parse(t.slice(9)); avisos.push(o); s.aviso(o); } });
  page.on('domcontentloaded', () => { void s.carregou(); });
  s.ligar({ rodar: (c) => page.evaluate(c), url: () => page.url(), recarregar: () => { void page.reload().catch(() => {}); } });
  await page.goto(url); await ate(() => s.vista().fase === 'pronta');
  const caixa = async (l) => (await l.first().boundingBox()), v = () => s.vista();
  return {
    s, page, avisos, erros, conta, v, ler: (f) => fs.readFileSync(path.join(pasta, f), 'utf8'),
    /** Clica num elemento como a pessoa faz, e espera a sessão achar o código dele. */
    clicar: async (sel, i = 0) => { const l = page.locator(sel).nth(i), b = await caixa(l), n = v().el?.n ?? -1; await page.mouse.click(b.x + Math.min(b.width / 2, b.width - 3), b.y + Math.min(b.height / 2, b.height - 3)); await ate(() => v().el && (v().el.n !== n || n < 0) && !v().achando, 12000); return v(); },
    /** Escolhe sem o mouse, para os que ficam cobertos por um filho. */
    escolher: async (sel, i = 0) => { const lugar = await page.locator(sel).nth(i).evaluate((x) => { const l = []; for (let e = x; e !== document.documentElement; e = e.parentElement) l.unshift([...e.parentElement.children].indexOf(e)); return l; }), n = v().el?.n ?? -1; await page.evaluate((l2) => window.__telas.escolher(l2), lugar); await ate(() => v().el && v().el.n !== n && !v().achando, 12000); return v(); },
    puxar: async (de, dx, dy, tecla) => { if (tecla) await page.keyboard.down(tecla); await page.mouse.move(de.x, de.y); await page.mouse.down(); await page.mouse.move(de.x + dx / 2, de.y + dy / 2, { steps: 4 }); await page.mouse.move(de.x + dx, de.y + dy, { steps: 4 }); await espera(60); await page.mouse.up(); if (tecla) await page.keyboard.up(tecla); await espera(120); return v(); },
    css: (sel, p, i = 0) => page.locator(sel).nth(i).evaluate((e, q) => getComputedStyle(e)[q], p),
    /** Uma tecla dentro da página, como no app: a página recebe, e quem conta Ctrl+S, Ctrl+Z e Ctrl+Y é o trama, que vê o teclado antes dela. */
    tecla: async (combo) => { const l = combo.split('+'), key = l.pop(), k = atalhoDeTelas({ type: 'keyDown', key, control: l.includes('Control'), meta: l.includes('Meta'), shift: l.includes('Shift'), alt: l.includes('Alt') }); await page.keyboard.press(combo); if (k) await s.atalho(k); },
    calma: async () => { await ate(() => v().fase === 'pronta' && !v().achando); await espera(250); await ate(() => !v().achando); return v(); },
  };
}
