// Espaço de dev pronto (0.22): abrir o projeto monta Arquivos, Editor, Terminal, Interface e Raio-X já ligados.
// Uso: npm run build && npx vite preview --port 4173 & node tests/dev-pronto-0.22.mjs
import { createRequire } from 'node:module';
import { registerHooks } from 'node:module';
registerHooks({ resolve(spec, ctx, next) { try { return next(spec, ctx); } catch (e) { if (spec.startsWith('.') && !/\.[a-z]+$/.test(spec)) return next(spec + '.ts', ctx); throw e; } } });
const { chromium } = createRequire(import.meta.url)('playwright');
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };

// Regra pura: porta por tipo de projeto
const { portaDoProjeto } = await import('../src/data/projectBoard.ts');
const p = (framework, tec = [], extra = {}) => portaDoProjeto({ framework, mobile: false, tecnologias: tec.map((nome) => ({ nome, area: 'front', cor: '', onde: '' })), screens: [], scripts: [], ...extra });
ok(p('next-app') === 3000, 'porta do Next');
ok(p('react', ['Vite']) === 5173, 'porta do Vite');
ok(p('angular') === 4200, 'porta do Angular');
ok(p('desconhecido', ['Django']) === 8000, 'porta do Django');
ok(p('desconhecido') === 0, 'projeto sem interface não ganha card de interface');
ok(p('expo', [], { mobile: true }) === 0, 'app de celular não ganha card de interface web');
ok(p('api', [], { screens: [{}], scripts: ['dev'] }) === 3000, 'projeto com telas e script dev');

const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: 1600, height: 950 } });
page.on('pageerror', (e) => erros.push('erro na página: ' + e));
await page.goto('http://localhost:4173/');
await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.waitForTimeout(300);
await page.locator('.ns-area', { hasText: 'Dev e software' }).click(); await page.waitForTimeout(300);
await page.getByRole('button', { name: 'Começar mapeando meu projeto de código' }).click();
await page.waitForFunction(() => document.querySelectorAll('.react-flow__node').length > 10, null, { timeout: 20000 });
await page.waitForTimeout(1500);
const tem = (sel) => page.locator(sel).count();
ok(await tem('.react-flow__node-embed') === 1, 'faltou o card da Interface');
ok(await tem('.fx') >= 1, 'faltou o card de Arquivos');
ok(await page.getByText('Raio-X').count() >= 1, 'faltou o card Raio-X');
ok(await page.locator('.react-flow__edge').count() >= 3, 'os cards não nasceram ligados');
await page.screenshot({ path: 'shots/dev-pronto.png' });
await b.close();
if (erros.length) { console.log('FALHAS:\n- ' + erros.join('\n- ')); process.exit(1); }
console.log('dev-pronto-0.22: sem erros');
