/** Refaz os prints do guia que falam do tramapify. dev (0.41): o plano, a primeira preparação e os Jeitos de trabalhar. Precisa do build em 4173 ou em BASE.
 *   BASE=http://localhost:4173 node tests/guia-dev-0.41.mjs [pasta: public/guia] */
import { createRequire } from 'node:module';
const { chromium, abrirTela } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs');
const base = process.env.BASE || 'http://localhost:4173', pasta = process.argv[2] || 'public/guia', espera = (ms) => new Promise((r) => setTimeout(r, ms));
const nav = await chromium.launch(), p = await nav.newPage({ viewport: { width: 1440, height: 900 } }); p.setDefaultTimeout(9000);
await p.goto(base + '/'); await p.locator('.sb-item').first().waitFor(); await espera(700); await p.keyboard.press('Escape');
await p.locator('.sb-dev').click(); await p.locator('.td').waitFor(); await espera(2700);
// o cursor pisca: a foto espera ele aceso
await p.waitForFunction(() => +getComputedStyle(document.querySelector('.td-capa .ld-cursor')).opacity === 1); await p.screenshot({ path: `${pasta}/tramapify-dev.png` });
await p.getByRole('button', { name: 'Preparar os agentes' }).click(); await p.locator('.pr').waitFor(); await espera(3200);
await p.waitForFunction(() => +getComputedStyle(document.querySelector('.pr-marca .ld-cursor')).opacity === 1); await p.screenshot({ path: `${pasta}/primeira-abertura.png` });
// com um agente pronto, o fio aparece esticado até o segundo passo
const PC = ['git', 'gh', 'claude', 'codex', 'cursor', 'antigravity', 'copilot', 'opencode', 'aider', 'gemini'].map((id) => ({ id, estado: id === 'git' || id === 'claude' ? 'pronto' : 'falta' }));
const j = await abrirTela(nav, { montar: (F) => { F.lista = []; }, h: 940, onde: '/ajuda#jeito-primeira-tarefa', cfg: { programas: PC } }); await j.p.locator('.jt-passo.agora').waitFor(); await espera(2600); await j.p.screenshot({ path: `${pasta}/jeitos.png` });
await nav.close(); console.log('guia-dev: 3 prints'); process.exit(0);
