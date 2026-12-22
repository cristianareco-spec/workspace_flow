// Teste do modo desenvolvedor ao vivo (0.14) no navegador, com a ponte do Electron simulada:
// terminal com saída, projeto ao vivo recebendo uma tela nova e GitHub com PRs desenhados no fluxo.
// Sem argumento, usa a loja de tests/util-projeto.mjs.
// Uso: npm run build && npx vite preview --port 4173 & node tests/devlive-0.14.mjs [scan.json] [pasta]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { gravarProjeto, lerProjeto } from './util-projeto.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.BASE || 'http://localhost:4173';
const scan = process.argv[2] ? JSON.parse(fs.readFileSync(process.argv[2], 'utf8')) : lerProjeto(gravarProjeto());
const out = process.argv[3] || 'shots';

const mock = (scan) => {
  const ESC = '\u001b[';
  const term = `${ESC}38;5;209m✻${ESC}0m Welcome to ${ESC}1mClaude Code${ESC}0m\r\n\r\n  /help para ajuda · cwd: ~/projetos/loja\r\n\r\n${ESC}2m>${ESC}0m Crie a tela de configurações com nome e botão salvar\r\n\r\n${ESC}38;5;209m●${ESC}0m Vou criar ${ESC}36mapp/configuracoes/page.tsx${ESC}0m com o formulário.\r\n\r\n  ${ESC}32m✓${ESC}0m Write(app/configuracoes/page.tsx)\r\n    ${ESC}2m⎿  Wrote 18 lines${ESC}0m\r\n  ${ESC}32m✓${ESC}0m Edit(app/page.tsx) ${ESC}2mlink para /configuracoes${ESC}0m\r\n\r\n${ESC}38;5;209m●${ESC}0m Pronto: a tela abre em /configuracoes e já aparece no fluxo.\r\n\r\n${ESC}2m╭──────────────────────────────────────────╮${ESC}0m\r\n${ESC}2m│${ESC}0m > ${ESC}7m ${ESC}0m\r\n`;
  const changeCbs = [];
  window.__fireChange = (ch) => changeCbs.forEach((cb) => cb(scan.root, ch));
  const prs = [
    { number: 42, title: 'Tela de pedidos com filtro por status', state: 'open', draft: false, author: 'ana', branch: 'feat/pedidos-filtro', base: 'main', updated: '', url: 'https://github.com/', checks: { total: 5, fail: 0, pend: 0, pass: 5 }, review: 'aprovado' },
    { number: 41, title: 'Login com código por SMS', state: 'open', draft: false, author: 'rafa', branch: 'feat/login-sms', base: 'main', updated: '', url: 'https://github.com/', checks: { total: 5, fail: 1, pend: 0, pass: 4 }, review: 'mudancas' },
    { number: 40, title: 'API de pedidos paginada', state: 'open', draft: true, author: 'ana', branch: 'feat/api-paginacao', base: 'main', updated: '', url: 'https://github.com/', checks: { total: 3, fail: 0, pend: 2, pass: 1 }, review: 'aguardando' },
    { number: 39, title: 'Corrige total do carrinho', state: 'merged', draft: false, author: 'leo', branch: 'fix/total', base: 'main', updated: '', url: 'https://github.com/', checks: null, review: null },
  ];
  const files = { 42: [{ file: 'app/pedidos/page.tsx', status: 'modified', add: 64, del: 12 }, { file: 'app/pedidos/[id]/page.tsx', status: 'modified', add: 8, del: 2 }], 41: [{ file: 'app/login/page.tsx', status: 'modified', add: 41, del: 9 }, { file: 'lib/sms.ts', status: 'added', add: 37, del: 0 }], 40: [{ file: 'app/api/pedidos/route.ts', status: 'modified', add: 22, del: 5 }] };
  const fns = {
    'state.load': () => null,
    'dev.pick': () => scan.root,
    'dev.scan': () => scan,
    'dev.watch': () => ({ scan, git: { branch: 'main', changed: [{ st: 'M', file: 'app/page.tsx' }], commits: [{ hash: 'a1b2c3d', author: 'ana', when: 'agora', msg: 'Tela inicial' }], remote: 'https://github.com/voce/loja.git' } }),
    'dev.git': () => ({ branch: 'main', changed: [], commits: [], remote: 'https://github.com/voce/loja.git' }),
    'dev.onChange': (cb) => { changeCbs.push(cb); return () => {}; },
    'term.attach': () => ({ buffer: term, running: true, preset: 'claude' }),
    'term.presets': () => [{ id: 'shell', installed: true }, { id: 'claude', installed: true }, { id: 'codex', installed: true }],
    'term.onData': () => () => {}, 'term.onExit': () => () => {},
    'github.status': () => ({ cli: true, token: false, user: 'voce' }),
    'github.prs': () => ({ repo: 'voce/loja', prs, at: Date.now() }),
    'github.files': (_o, _r, n) => files[n] ?? [],
  };
  const make = (path) => new Proxy(function () {}, {
    get(_t, k) {
      if (k === 'then') return undefined;
      if (path === '' && k === 'desktop') return true;
      if (path === '' && k === 'platform') return 'win32';
      return make(path ? `${path}.${String(k)}` : String(k));
    },
    apply(_t, _this, args) {
      const last = path.split('.').pop();
      if (fns[path]) { const r = fns[path](...args); return /^on[A-Z]/.test(last) || path.endsWith('.write') ? r : Promise.resolve(r); }
      if (/^on[A-Z]/.test(last)) return () => {};
      if (/\.(write|resize)$/.test(path)) return undefined;
      return Promise.resolve(null);
    },
  });
  window.trama = make('');
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: Number(process.env.DSF || 1) });
await page.addInitScript(mock, scan);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(base + '/');
// 0.15: no app de desktop o primeiro uso abre a tela de entrada (conta do dono).
const dono = page.getByRole('button', { name: 'Criar conta do dono e entrar' });
await dono.waitFor({ timeout: 6000 }).catch(() => {});
if (await dono.isVisible().catch(() => false)) await dono.click();
await page.getByRole('button', { name: 'Continuar depois' }).click({ timeout: 4000 }).catch(() => {}); await page.locator('.itg-back').waitFor({ timeout: 3000 }).catch(() => {});
await page.waitForTimeout(600); if (await page.locator('.itg-back').count()) { await page.keyboard.press('Escape'); await page.waitForTimeout(400); if (await page.locator('.itg-back').count()) await page.locator('.itg-back').click({ position: { x: 4, y: 4 } }).catch(() => {}); await page.waitForTimeout(400); }
await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.getByRole('button', { name: 'Começar em branco' }).click();
await page.waitForTimeout(800);
await page.getByRole('button', { name: 'Recolher painel' }).click().catch(() => {});
await page.mouse.click(700, 250); await page.keyboard.press('m'); await page.waitForTimeout(400);
await page.locator('.tpl-cats button', { hasText: 'Dev e produto' }).first().click();
await page.getByRole('button', { name: 'Mapear projeto de código de uma pasta' }).click();
await page.waitForTimeout(1200);
await page.mouse.click(1560, 140); await page.keyboard.press('m'); await page.waitForTimeout(400);
await page.locator('.tpl-cats button', { hasText: 'Dev e produto' }).first().click();
await page.getByRole('button', { name: 'Inserir modelo Estação de desenvolvimento ao vivo' }).click();
await page.waitForTimeout(1200);
await page.keyboard.press('Escape');
// terminal
await page.keyboard.press('Shift+1'); await page.waitForTimeout(600);
const t = page.locator('.dv-terminal').first();
await t.scrollIntoViewIfNeeded();
// GitHub: repositório lido do git, PRs e desenho no fluxo
const gh = page.locator('.dv-github').first();
await page.waitForTimeout(500);
const inp = gh.locator('.gh-repo input');
if (await inp.count()) { await inp.fill('voce/loja'); await inp.press('Enter'); }
await page.waitForTimeout(800);
const prCount = await page.locator('.gh-pr').count();
await gh.getByRole('button', { name: /Desenhar PRs abertos/ }).click();
await page.waitForTimeout(1200);
// ao vivo
const live = page.locator('.dv-aovivo').first();
await live.getByRole('button', { name: /Escolher pasta/ }).click(); await page.waitForTimeout(300);
await live.getByRole('button', { name: 'Pausar' }).waitFor({ timeout: 4000 }); // escolher a pasta já começa a acompanhar
await page.waitForTimeout(500);
const scan2 = { ...scan, screens: [...scan.screens, { route: '/configuracoes', file: 'app/configuracoes/page.tsx', title: 'Configurações', blocks: ['barra: Configurações', 'campo: Nome', 'campo: E-mail', 'botao: Salvar'], links: [] }] };
await page.evaluate((s2) => window.__fireChange({ files: [{ file: 'app/configuracoes/page.tsx', kind: 'mudou' }, { file: 'app/page.tsx', kind: 'mudou' }], scan: s2, git: { branch: 'main', changed: [{ st: '??', file: 'app/configuracoes/page.tsx' }], commits: [{ hash: 'e4f5a6b', author: 'claude', when: 'agora', msg: 'Tela de configurações' }], remote: '' }, at: Date.now() }), scan2);
await page.waitForTimeout(900);
const feed = await page.locator('.live-it').allInnerTexts();
const edges = await page.locator('.react-flow__edge').count();
await page.keyboard.press('Escape'); await page.mouse.click(1590, 600); await page.keyboard.press('Shift+1'); await page.waitForTimeout(700);
await page.mouse.move(1590, 990);
await page.screenshot({ path: `${out}/live-geral.png` });
// recortes para o Guia
await t.screenshot({ path: `${out}/live-terminal.png` });
await gh.screenshot({ path: `${out}/live-github.png` });
await live.screenshot({ path: `${out}/live-aovivo.png` });
const r = { errors, prCount, feed, edges, prNodes: await page.locator('.dv-pr').count(), altera: await page.getByText('ALTERA', { exact: true }).count() };
console.log(JSON.stringify(r));
await browser.close();
// os PRs entram no fluxo e a tela nova (Configurações) aparece nas novidades
process.exit(errors.length || prCount < 1 || r.prNodes < 1 || !feed.some((t) => /Configura/.test(t)) ? 1 : 0);
