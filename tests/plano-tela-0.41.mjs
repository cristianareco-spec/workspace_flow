// 0.41: o kit de planos em cada lugar do mapa (docs/PLANOS.md), nos três casos: plano padrão, grátis e sem plano.
// Sobe o Vite de desenvolvimento só para poder trocar o plano, como o kit manda (definirAssinatura).
// Uso: node tests/plano-tela-0.41.mjs [pasta para fotos]
// Com VITE_URL=http://localhost:5174 usa um `npm run dev` já aberto.
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pasta = process.argv[2];
const PORTA = 5189, URL0 = process.env.VITE_URL || `http://localhost:${PORTA}`;
const erros = [];
const srv = process.env.VITE_URL ? { exitCode: null, kill() {} } : spawn(process.execPath, [path.join(raiz, 'node_modules/vite/bin/vite.js'), '--port', String(PORTA), '--strictPort'], { cwd: raiz, stdio: 'ignore' });
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
let subiu = false;
for (let i = 0; i < 60 && !subiu && srv.exitCode === null; i++) { try { subiu = (await fetch(URL0)).ok; } catch { /* subindo */ } if (!subiu) await espera(300); }
if (!subiu) { console.log('plano-tela: o Vite não subiu. Feche outro `npm run dev` aberto neste projeto e rode de novo.'); srv.kill(); process.exit(1); }
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });

const PECAS = ['kp-selo', 'kp-card', 'kp-limite', 'kp-veu', 'kp-tela', 'kp-guarda'];
async function caso(plano, tema = 'light', largura = 1360) {
  const nome = `${plano ?? 'sem-plano'}${tema === 'dark' ? '-escuro' : ''}${largura < 1000 ? '-estreito' : ''}`;
  const ok = (c, m) => { if (!c) erros.push(`${nome}: ${m}`); };
  const ctx = await b.newContext({ viewport: { width: largura, height: 860 } });
  const p = await ctx.newPage(); p.setDefaultTimeout(12000);
  p.on('pageerror', (e) => erros.push(`${nome}: erro na página: ${e}`));
  try {
    // Modo leve: o guarda aparece como foto (o 3D dele é conferido à parte, em guarda-0.41).
    await p.addInitScript(() => { localStorage.setItem('trama.integrar.visto', '1'); localStorage.setItem('trama-leve', 'sempre'); });
    await p.goto(URL0); await p.waitForSelector('.pg-title, h1', { timeout: 40000 });
    await p.waitForTimeout(1200);
    await p.evaluate(async ({ plano, tema }) => {
      const m = await import('/src/data/planos.ts'); window.__pl = m;
      if (plano !== 'padrao') m.definirAssinatura({ plano, situacao: 'ativa' });
      if (tema === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
    }, { plano, tema });
    await p.waitForTimeout(400);
    const conta = () => p.evaluate((ks) => Object.fromEntries(ks.map((k) => [k.slice(3), document.querySelectorAll('.' + k).length])), PECAS);
    const foto = async (n) => { if (pasta) { await p.waitForTimeout(250); await p.screenshot({ path: path.join(pasta, `${nome}-${n}.png`) }); } };
    const janela = () => p.locator('dialog.kp-janela[open] .kp-titulo').textContent({ timeout: 6000 }).catch(() => null);
    const fechar = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(250); };
    const travado = plano === null || plano === 'semente';
    const nada = async (onde) => { const c = await conta(); ok(Object.values(c).every((n) => !n), `${onde}: com o plano padrão não pode aparecer peça de bloqueio: ${JSON.stringify(c)}`); };

    // Espaços
    let c = await conta();
    if (!travado) await nada('Espaços');
    else {
      if (largura >= 1000) ok(c.selo === 1, 'selo no item Novelos do menu: ' + c.selo);
      ok(c.card === (plano === null ? 1 : 0), 'card trancado no fim da grade só para quem está sem plano: ' + c.card);
      ok(c.limite === (plano === 'semente' ? 1 : 0), 'medidor de espaços só no grátis: ' + c.limite);
      await foto('espacos');
      const n0 = await p.evaluate(async () => (await import('/src/data/store.ts')).useTrama.getState().spaces.length);
      await p.getByRole('button', { name: 'Nova trilha' }).click();
      ok(/quantos espaços quiser/.test(await janela() ?? ''), 'Nova trilha devia abrir o bloqueio de espaços');
      ok(n0 === await p.evaluate(async () => (await import('/src/data/store.ts')).useTrama.getState().spaces.length), 'não pode criar espaço por trás do aviso');
      await foto('bloqueio'); await fechar();
      ok(!(await p.locator('dialog.kp-janela[open]').count()), 'Esc fecha a janela');
    }

    // Novelos: a tela inteira
    const ir = (r) => p.evaluate((x) => { history.pushState({}, '', x); dispatchEvent(new PopStateEvent('popstate')); }, r);
    await ir('/novelos'); await p.waitForTimeout(1200);
    if (!travado) { await nada('Novelos'); ok(await p.locator('.nv-pg').count() === 1, 'Novelos abre inteira'); }
    else {
      c = await conta();
      ok(c.tela === 1 && c.guarda === 1 && !c.veu && !c.card, 'Novelos: um guarda e mais nada por cima: ' + JSON.stringify(c));
      ok(!(await p.locator('.nv-pg').count()), 'a tela de Novelos não aparece por baixo');
      await foto('novelos');
      await p.getByRole('button', { name: 'Ver o plano trama' }).click(); await p.waitForTimeout(500);
      ok(/R\$\s*39,90/.test((await p.locator('.kp-plano.principal .kp-preco').textContent()) ?? ''), 'a janela mostra o preço');
      ok(!/semente/.test((await p.locator('.kp-planos').textContent()) ?? ''), 'o grátis continua escondido (OFERTA)');
      await foto('planos'); await fechar();
    }

    // Integrações: selo só no n8n (automação) e no GitHub (código)
    await p.evaluate(async () => (await import('/src/data/ferramentasStore.ts')).useIntegrar.getState().show());
    await p.waitForSelector('.itg [data-ligar]'); await p.waitForTimeout(500);
    const selos = await p.evaluate(() => [...document.querySelectorAll('.itg .kp-selo')].map((x) => x.closest('[data-ligar]')?.dataset.ligar ?? 'solto').sort().join());
    ok(selos === (travado ? 'github,n8n' : ''), 'Integrações: selo só no n8n e no GitHub: ' + selos);
    await foto('integracoes');
    await p.evaluate(async () => (await import('/src/data/ferramentasStore.ts')).useIntegrar.getState().hide()); await p.waitForTimeout(400);

    // Boas-vindas, passo do primeiro novelo
    await p.evaluate(async () => (await import('/src/screens/boasvindasLoja.ts')).abrirBoasvindas('novelo')); await p.waitForTimeout(700);
    c = await conta();
    ok(c.veu === (travado ? 1 : 0), 'boas-vindas: véu nos novelos: ' + c.veu);
    if (travado) ok(await p.locator('.kp-veu-fundo[inert]').count() === 1, 'por baixo do véu nada recebe clique nem foco');
    await foto('boasvindas');
    await p.evaluate(async () => (await import('/src/screens/boasvindasLoja.ts')).useBoasvindas.getState().fechar()); await p.waitForTimeout(400);

    // Quadro que já existe abre; criar coisa paga pede o plano; o que é livre cria
    const id = await p.evaluate(async () => (await import('/src/data/store.ts')).useTrama.getState().spaces[0].id);
    await ir('/espacos/' + id); await p.waitForSelector('.react-flow__node'); await p.waitForTimeout(900);
    const menu = async () => {
      for (const [x, y] of [[270, 300], [280, 420], [270, 500], [500, 390]]) {
        await p.mouse.click(x, y, { button: 'right' }); await p.waitForTimeout(250);
        const it = p.getByRole('menuitem', { name: /Criar aqui/ });
        if (await it.count()) { await it.first().click(); await p.waitForSelector('.qmenu'); return true; }
        await p.keyboard.press('Escape'); await p.waitForTimeout(150);
      }
      return false;
    };
    const total = () => p.evaluate(async (i) => (await import('/src/data/store.ts')).useTrama.getState().boards[i].nodes.length, id);
    if (await menu()) {
      const g = await p.evaluate(() => [...document.querySelectorAll('.qmenu-h')].filter((h) => h.querySelector('.kp-selo')).map((h) => h.querySelector('h3').textContent.trim()));
      const linhas = await p.locator('.qmenu .qm-i .kp-selo').count();
      ok(g.join() === (travado ? 'Novelos,Vendas,Dev,Automação,3D e orçamento' : ''), 'selo no título dos grupos pagos: ' + g.join());
      ok(!linhas, 'nenhum selo nas linhas do menu: ' + linhas);
      await foto('criar-aqui');
      const antes = await p.locator('.react-flow__node').count();
      if (travado) {
        await p.locator('.qmenu-busca').fill('Pipe'); await p.keyboard.press('Enter');
        ok(/Suas vendas/.test(await janela() ?? ''), 'criar pipe devia abrir o bloqueio');
        ok(await p.locator('.react-flow__node').count() === antes && !(await p.locator('.qmenu').count()), 'nada criado e o menu fecha');
        await foto('bloqueio-quadro'); await fechar();
        if (await menu()) { await p.locator('.qmenu-busca').fill('Checklist'); await p.keyboard.press('Enter'); await p.waitForTimeout(600); ok(await p.locator('dialog.kp-janela[open]').count() === 0, 'card livre não abre bloqueio'); }
      }
    } else ok(false, 'não achei lugar vazio para o menu "Criar aqui"');
    await p.keyboard.press('Escape');

    // A IA também: recusa em texto, sem janela
    const ia = await p.evaluate(async (i) => {
      const { runTool } = await import('/src/ai/tools.ts'); const { useTrama } = await import('/src/data/store.ts');
      const t = async (n, a) => { try { const r = await runTool(n, a); return 'ok ' + r.summary; } catch (e) { return String(e.message); } };
      const n0 = useTrama.getState().boards[i].nodes.length, e0 = useTrama.getState().spaces.length;
      const pipe = await t('criar_elementos', { espaco_id: i, elementos: [{ tipo: 'nota', texto: 'oi' }, { tipo: 'fase_pipe', pipe: 'Vendas', titulo: 'Lead' }] });
      const espaco = await t('criar_espaco', { nome: 'Da IA' });
      const criou = useTrama.getState().boards[i].nodes.length - n0;
      const nota = await t('criar_elementos', { espaco_id: i, elementos: [{ tipo: 'nota', texto: 'só uma nota' }] });
      return { pipe, espaco, nota, criou, espacos: useTrama.getState().spaces.length - e0 };
    }, id);
    if (travado) {
      ok(/plano trama/.test(ia.pipe) && ia.criou === 0, 'IA: pipe recusado em texto, nada pela metade: ' + JSON.stringify(ia));
      ok(/plano trama/.test(ia.espaco) && ia.espacos === 0, 'IA: espaço recusado em texto: ' + ia.espaco);
      ok(!(await p.locator('dialog.kp-janela[open]').count()), 'IA: nenhuma janela no meio da conversa');
    } else ok(/^ok/.test(ia.pipe) && /^ok/.test(ia.espaco), 'IA: com o plano, cria: ' + JSON.stringify(ia));
    ok(/^ok/.test(ia.nota), 'IA: o que é livre continua: ' + ia.nota);

    // Exportar continua de graça
    if (travado) {
      const exp = await p.evaluate(async (i) => { const { montarPacote } = await import('/src/components/TrocaEspaco.tsx'); const sp = (await import('/src/data/store.ts')).useTrama.getState().spaces.find((x) => x.id === i); return (await montarPacote(sp)).pacote.board.nodes.length; }, id);
      ok(exp > 5, 'exportar um espaço que já existe não passa pela trava: ' + exp);
      ok(await total() > 5, 'o quadro que já existe continua inteiro');
    }

    // O primeiro espaço do grátis cabe
    if (plano === 'semente') {
      const r = await p.evaluate(async () => {
        const { comEspaco } = await import('/src/data/travas.ts'); const { useJanelaPlano, fecharPlano } = await import('/src/data/planos.ts');
        let n = 0; comEspaco(0, () => { n++; }); const j1 = useJanelaPlano.getState().janela; comEspaco(1, () => { n++; }); const j2 = useJanelaPlano.getState().janela; fecharPlano(); return { n, j1, j2 };
      });
      ok(r.n === 1 && r.j1 === null && r.j2?.recurso === 'espacos', 'grátis: 1 espaço cabe, o 2º pede o plano: ' + JSON.stringify(r));
    }
  } catch (e) { erros.push(`${nome}: ${String(e).slice(0, 400)}`); }
  await ctx.close();
}

await Promise.all([caso('padrao'), caso(null), caso('semente')]);
if (pasta) await Promise.all([caso(null, 'dark'), caso('semente', 'light', 820)]);
await b.close();
srv.kill();
if (erros.length) { console.log(erros.map((e) => '- ' + e).join('\n')); console.log(`plano-tela: ${erros.length} falha(s)`); process.exit(1); }
console.log('plano-tela: sem erros');
