/**
 * Planos na tela (0.41): com o plano padrão não aparece nenhum cadeado; sem plano, cada lugar do mapa mostra a peça certa e o que já existe abre.
 * Precisa do servidor de desenvolvimento, porque troca a assinatura por dentro:
 *   npx vite --port 5199 &   →   BASE=http://localhost:5199 node tests/planos-tela-0.41.mjs [padrao|sem|semente] [pasta das fotos]
 */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.BASE || 'http://localhost:5199', [qual, pasta] = process.argv.slice(2), erros = [];
const ok = (v, o) => { if (!v) erros.push(o); }, espera = (ms) => new Promise((r) => setTimeout(r, ms));
const nav = await chromium.launch(), PECAS = '.kp-selo, .kp-cadeado, .kp-guarda, .kp-veu, .kp-card, .kp-limite, .kp-tela';
const abrir = async (plano, semPlaca) => {
  const c = await nav.newContext({ viewport: { width: 1440, height: 900 } }), p = await c.newPage(); p.setDefaultTimeout(9000);
  // sem placa de vídeo o guarda em 3D ocupa o processador inteiro: aqui ele aparece na foto dele (modo leve)
  await p.addInitScript((semPlaca) => {
    try { localStorage.setItem('trama-leve', semPlaca ? 'nunca' : 'sempre'); } catch { /* */ }
    if (semPlaca) for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) if (C) for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) if (C.prototype[f]) { const era = C.prototype[f]; C.prototype[f] = function (...a) { if (window.falhar) { window.falhou = (window.falhou ?? 0) + 1; throw new Error('a placa falhou'); } return era.apply(this, a); }; }
  }, semPlaca); p.on('pageerror', (e) => erros.push('erro na página: ' + String(e).slice(0, 200)));
  await p.goto(base + '/'); await p.locator('.sb-item').first().waitFor(); await espera(700); await p.keyboard.press('Escape'); await espera(300);
  const mudar = (x) => p.evaluate(async (v) => { const m = await import('/src/data/planos.ts'); m.definirAssinatura({ plano: v, situacao: 'ativa' }); m.fecharPlano(); }, x);
  if (plano !== 'padrao') await mudar(plano);
  return { p, mudar, fecha: () => c.close(), conta: (s) => p.locator(s).count(), foto: async (n) => { if (pasta) await p.screenshot({ path: `${pasta}/${n}.png` }); },
    ir: async (x) => { await p.locator('.sb-item', { hasText: x }).first().click(); await espera(700); }, janela: p.locator('dialog.kp-janela[open]'),
    menu: async () => { await p.locator('.react-flow__pane').click({ button: 'right', position: { x: 320, y: 120 } }); await espera(250); await p.getByText('Criar aqui…').first().click(); await p.locator('.qmenu').waitFor(); await espera(200); } };
};
const boas = (p) => p.evaluate(async () => { const m = await import('/src/screens/boasvindasLoja.ts'); m.abrirBoasvindas(); });
/** Entra no primeiro espaço que já existe. */
const quadro = async (t) => { await t.ir('Espaços'); await t.p.locator('.space-card, .sp-card, a[href*="/espacos/"], .card').first().click(); await t.p.locator('.react-flow__pane').waitFor(); await espera(900); };

const casos = {
  async padrao() {
    const t = await abrir('padrao'); const limpo = async (onde) => ok(await t.conta(PECAS) === 0, `plano padrão: nenhum cadeado em ${onde}`);
    await limpo('Espaços'); for (const x of ['Trilhas', 'Materiais', 'Novelos', 'Frota', 'Pessoas']) { await t.ir(x); await limpo(x); }
    await t.p.locator('.sb-item', { hasText: 'Integrações' }).click(); await t.p.locator('.itg').waitFor(); await espera(500); await limpo('Integrações'); await t.p.keyboard.press('Escape'); await espera(400);
    await boas(t.p); await t.p.locator('.bv-fundo').waitFor(); await limpo('Boas-vindas'); await t.p.keyboard.press('Escape'); await espera(400);
    await quadro(t); await t.menu(); await limpo('Criar aqui'); await t.fecha();
  },
  async sem() {
    const t = await abrir(null), { p, janela } = t;
    ok(await t.conta('.kp-card') === 1, 'Espaços: um card trancado no fim da grade'); ok(await p.locator('.sb-item', { hasText: 'Novelos' }).locator('.kp-selo').count() === 1, 'menu: selo em Novelos'); await t.foto('sem-espacos');
    await p.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await janela.waitFor(); ok(await janela.getByText('Abra quantos espaços quiser.').isVisible(), 'criar espaço abre o bloqueio certo'); await espera(1200); await t.foto('sem-janela');
    await janela.getByRole('button', { name: 'Ver o plano trama' }).click(); await espera(500); ok(/39,90/.test(await janela.innerText()) && /197,90/.test(await janela.innerText()) && /Em breve/.test(await janela.innerText()), 'a janela mostra os dois planos à venda e o que vem depois'); await espera(900); await t.foto('sem-planos'); await p.keyboard.press('Escape'); await espera(300); ok(await janela.count() === 0, 'Esc fecha');
    await t.ir('Novelos'); ok(await p.getByText('Os novelos estão esperando por você.').isVisible() && await t.conta('.kp-guarda') === 1, 'Novelos: tela trancada com o guarda'); ok(await t.conta('.sb-item') > 5, 'a barra lateral continua'); await espera(1500); await t.foto('sem-novelos'); await p.getByRole('button', { name: 'Agora não' }).click(); await espera(400); ok(new URL(p.url()).pathname === '/', '"Agora não" volta para Espaços');
    await p.locator('.sb-item', { hasText: 'Integrações' }).click(); await p.locator('.itg').waitFor(); await espera(500); ok(await p.locator('[data-ligar=n8n] .kp-selo').count() === 1 && await p.locator('[data-ligar=github] .kp-selo').count() === 1 && await p.locator('.itg .kp-selo').count() === 2, 'Integrações: selo no n8n e no GitHub'); await p.locator('[data-ligar=n8n]').scrollIntoViewIfNeeded(); await t.foto('sem-integracoes'); await p.keyboard.press('Escape'); await espera(400);
    await boas(p); await p.locator('.bv-fundo').waitFor(); await p.locator('.bv-passos, .pr-passos').getByRole('button', { name: /Novelo/ }).click(); await espera(500); // no passo Ferramentas, os passos viram uma linha no alto
    ok(await t.conta('.kp-veu') === 1 && await p.locator('.kp-veu-fundo[inert]').count() === 1, 'Boas-vindas: o primeiro Novelo aparece atrás do véu'); await t.foto('sem-boasvindas'); await p.locator('.kp-veu').getByRole('button', { name: 'Desbloquear' }).click(); await janela.waitFor(); await espera(300); ok(await janela.getByRole('button', { name: 'Fechar' }).isVisible(), 'o bloqueio abre por cima das boas-vindas'); await p.keyboard.press('Escape'); await espera(300); await p.keyboard.press('Escape'); await espera(500);
    // o que já existe abre, edita e exporta; só criar é travado
    await quadro(t); const nos = await t.conta('.react-flow__node'); ok(nos > 0, 'o quadro que já existe abre'); await t.menu(); const selos = await p.locator('.qmenu-h .kp-selo').count(); ok(selos === 5, `Criar aqui: selo nos 5 grupos pagos (${selos})`); ok(await p.locator('.qmenu .kp-selo').count() === 5, 'e em nenhuma linha'); await t.foto('sem-menu');
    await p.locator('.qmenu .qm-i[data-k="dev-raiox"]').first().click(); await janela.waitFor(); ok(await janela.locator('.td').isVisible() && /197,90/.test(await janela.innerText()), 'card de desenvolvimento abre o tramapify. dev'); await p.keyboard.press('Escape'); await espera(400); ok(await t.conta('.react-flow__node') === nos, 'e nada foi criado');
    const ia = await p.evaluate(async () => { const { runTool } = await import('/src/ai/tools.ts'), { useTrama } = await import('/src/data/store.ts'), { useJanelaPlano } = await import('/src/data/planos.ts'); const id = useTrama.getState().spaces[0].id, conta = () => useTrama.getState().boards[id].nodes.length, a = conta(), r = {}; try { await runTool('criar_elementos', { espaco_id: id, elementos: [{ tipo: 'pipe', titulo: 'Vendas' }] }); r.pipe = 'criou'; } catch (e) { r.pipe = e.message; } r.igual = conta() === a; try { await runTool('criar_espaco', { nome: 'X' }); r.espaco = 'criou'; } catch (e) { r.espaco = e.message; } await runTool('criar_elementos', { espaco_id: id, elementos: [{ tipo: 'nota', texto: 'oi' }] }); r.nota = conta() === a + 1; r.janela = useJanelaPlano.getState().janela; return r; });
    ok(/plano trama/.test(ia.pipe) && ia.igual && /plano trama/.test(ia.espaco), 'a IA não cria o que o plano não cobre: ' + JSON.stringify(ia)); ok(ia.nota && ia.janela === null, 'a IA continua criando o que é livre, sem abrir janela'); await t.fecha();
  },
  /** A placa de vídeo abre o 3D e falha logo no primeiro desenho do guarda: fica a foto dele, e nunca um quadrado vazio. */
  async placa() {
    const t = await abrir('padrao', true), { p } = t;
    await p.evaluate(async () => { (await import('/src/three/pelo.ts')).abrirPalco(); window.falhar = true; }); await t.mudar(null); await t.ir('Novelos'); await p.locator('.kp-guarda').waitFor(); await p.waitForFunction(() => window.falhou > 0); await espera(500);
    ok(await t.conta('.kp-guarda.em3d') === 0 && await p.locator('.kp-guarda img:visible').count() > 0, 'sem a placa de vídeo, o guarda fica na foto'); await t.foto('placa'); await t.fecha();
  },
  async semente() {
    const t = await abrir('semente'); ok(await t.conta('.kp-limite') === 1 && /de 1/.test(await t.p.locator('.kp-limite').innerText()), 'grátis: medidor de espaços'); ok(await t.conta('.kp-card') === 0, 'grátis: sem card trancado na grade'); await t.foto('semente-espacos');
    await t.p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await espera(500); await t.foto('semente-escuro'); await t.mudar('trama'); await espera(300); ok(await t.conta(PECAS) === 0, 'assinou: tudo some na hora'); await t.fecha();
  },
};
for (const [n, f] of Object.entries(casos)) if (!qual || qual === n) try { await f(); } catch (e) { erros.push(`${n}: ${String(e).split('\n').slice(0, 4).join(' ').slice(0, 300)}`); }
await nav.close(); console.log(erros.length ? 'FALHOU\n- ' + erros.join('\n- ') : 'planos-tela: tudo certo'); process.exit(erros.length ? 1 : 0);
