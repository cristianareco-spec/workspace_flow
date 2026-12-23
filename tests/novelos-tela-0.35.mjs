// Novelos na tela (0.35): contratar e personalizar, chamar no espaço, trabalho pela assinatura (Claude Code
// simulado, chamando as ferramentas pelo canal MCP com o token do trabalho) e pela chave de API (roteiro),
// trava (apagar negado e perguntado), prévia tracejada, aprovar e desfazer tudo.
// Uso: npm run build && npx vite preview --port 4173 &  node tests/novelos-tela-0.35.mjs [pasta para fotos]
import { createRequire } from 'node:module';
import { ateABarra } from './util-quadro.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2];
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const r = {};
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1600, height: 950 }, deviceScaleFactor: out && !process.env.GUIA ? 2 : 1, reducedMotion: 'reduce' });
ctx.setDefaultTimeout(40000);
const foto = async (p, n) => { if (!out) return; await p.waitForSelector('.abertura', { state: 'detached', timeout: 8000 }).catch(() => {}); await p.waitForTimeout(400); await p.screenshot({ path: `${out}/${n}.png` }); };

// A) Sem o app do computador: cria um espaço com pipes (fica no localStorage).
const p0 = await ctx.newPage();
await p0.goto('http://localhost:4173/');
await p0.waitForSelector('.abertura', { state: 'detached', timeout: 6000 }).catch(() => {});
await p0.getByRole('button', { name: 'Novo espaço', exact: true }).click();
const dlg = p0.getByRole('dialog', { name: 'Novo espaço' });
await dlg.getByRole('button', { name: /Processos e pipes/ }).first().click();
await dlg.getByText('Ver exemplos prontos').click(); // 0.37: os exemplos ficam atrás do montador
await dlg.getByRole('button', { name: 'Começar com Pipes ligados: vendas → implantação' }).click();
await p0.waitForTimeout(2000);
await p0.close();

// B) "App do computador" falso: ponte mínima, Claude Code logado e IA com roteiro.
const p = await ctx.newPage();
p.on('pageerror', (e) => erros.push('app: ' + e.message));
p.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) erros.push('console: ' + m.text().slice(0, 200)); });
await p.addInitScript(() => {
  const chave = Object.keys((dispatchEvent(new Event('trama:gravar')), localStorage)).find((k) => k.endsWith(':v1'));
  const w = window;
  localStorage.setItem('trama.integrar.visto', '1'); // a apresentação das integrações não cobre a tela
  w.__reqs = []; w.__chats = []; w.__mcp = null; w.__roteiro = null;
  const nada = () => () => {};
  const async0 = async () => undefined;
  const fixo = {
    platform: 'linux',
    win: { theme: () => {} },
    state: {
      load: () => { const s = chave && (dispatchEvent(new Event('trama:gravar')), localStorage).getItem(chave); if (!s) return null; const o = JSON.parse(s); o.state.welcomed = true; return JSON.stringify(o); },
      save: (j) => { if (chave) localStorage.setItem(chave, j); },
      saveNow: (j) => { if (chave) localStorage.setItem(chave, j); }, // 0.40: o que o app grava ao sair da página
    },
    ai: {
      status: async () => ({ anthropic: true, openai: false, gemini: false, encrypted: true }),
      chat: async (req) => { w.__chats.push(JSON.parse(JSON.stringify({ ferramentas: req.ferramentas, sistemaExtra: (req.sistemaExtra || '').slice(0, 200), n: req.messages.length }))); return w.__roteiro(req); },
      onDelta: nada, abort: () => {}, models: async () => [], setKey: async () => true,
    },
    agents: {
      status: async () => [{ id: 'claude', name: 'Claude', installed: true, loggedIn: true }, { id: 'codex', name: 'Codex', installed: true, loggedIn: false }, { id: 'gemini', name: 'Gemini', installed: false, loggedIn: false }],
      limites: async () => ({ claude: { usado: 42, janela: 'five_hour', renova: Date.now() + 2 * 3600e3, at: Date.now() } }),
      onDelta: nada, abort: () => {},
      // Claude Code simulado: chama as ferramentas pelo canal MCP, com o token do trabalho.
      run: async (req) => {
        w.__reqs.push(JSON.parse(JSON.stringify(req)));
        const esp = JSON.parse((dispatchEvent(new Event('trama:gravar')), localStorage).getItem(chave)).state.spaces[0].id;
        const call = async (tool, args, tok = req.novelo.token) => { try { return { ok: true, v: await w.__mcp(tool, args, tok) }; } catch (e) { return { ok: false, v: String(e.message || e) }; } };
        w.__res = [];
        w.__res.push(await call('ler_quadro', { espaco_id: esp }));
        w.__res.push(await call('criar_elementos', { espaco_id: esp, elementos: [{ tipo: 'nota', texto: 'Feito pelo novelo' }] }));
        w.__res.push(await call('excluir_elementos', { espaco_id: esp, ids: [w.__alvo] }));
        w.__res.push(await call('ler_quadro', { espaco_id: esp }, 'f'.repeat(32)));
        w.__res.push(await call('ler_quadro', { espaco_id: 'outro-espaco' }));
        return { text: 'Relatório: criei 1 nota.', tokens: 1234 };
      },
    },
    mcp: { onCall: (cb) => { w.__mcp = cb; return () => {}; }, installClaudeDesktop: async0 },
  };
  const prox = (base) => new Proxy(base, { get: (t, k) => (k in t ? t[k] : typeof k === 'string' && /^on[A-Z]/.test(k) ? nada : prox(async0)), apply: () => Promise.resolve(undefined) });
  w.trama = new Proxy(fixo, { get: (t, k) => (k in t ? (typeof t[k] === 'object' ? new Proxy(t[k], { get: (o, kk) => (kk in o ? o[kk] : /^on[A-Z]/.test(String(kk)) ? nada : async0) }) : t[k]) : prox(function () {})) });
});
await p.goto('http://localhost:4173/novelos');
await p.waitForSelector('.nv-oficios', { timeout: 8000 });
r.faixa = await p.locator('.nv-motor').first().innerText();
ok(/Claude Code/.test(r.faixa) && /resta 58%/.test(r.faixa), 'faixa do Claude com percentual: ' + r.faixa);
ok(/58/.test(await p.locator('.nv-anel').first().textContent()), 'anel com 58');
await foto(p, 'novelos-01-pagina');

// Criar numa tela só: sem nome não cria; os poderes mudam o guia e o nível; fechar não salva nada
await p.getByRole('button', { name: 'Criar novelo' }).first().click();
const z = p.getByRole('dialog', { name: 'Criar um novelo' });
ok(await z.getByRole('button', { name: 'Criar novelo', exact: true }).isDisabled(), 'sem nome não cria');
await z.getByLabel(/^Nome/).fill('Bolota');
await z.getByRole('button', { name: 'Azul', exact: true }).click();
await z.getByRole('button', { name: 'Formato 5' }).click();
await foto(p, 'novelos-02-criar');
await z.getByRole('button', { name: /^Poderes: Construtor/ }).click();
await z.getByRole('checkbox', { name: /^Criar no quadro/ }).uncheck();
await z.getByRole('checkbox', { name: /^Editar e mover/ }).uncheck();
r.nivel0 = await z.locator('.nv-guia header b').innerText();
await z.getByRole('checkbox', { name: /^Criar no quadro/ }).check();
r.nivel1 = await z.locator('.nv-guia header b').innerText();
await z.getByRole('checkbox', { name: /^Ler páginas e telas/ }).check();
r.nivel2 = await z.locator('.nv-guia header b').innerText();
r.guiaPede = await z.locator('.nv-guia .pede').innerText();
ok(r.nivel0 === 'Observador' && r.nivel1 === 'Construtor' && r.nivel2 === 'Operador', `níveis ${r.nivel0}/${r.nivel1}/${r.nivel2}`);
ok(/Ler páginas e telas/.test(r.guiaPede), 'guia diz que web pede confirmação');
ok(await z.getByRole('checkbox', { name: /^Ler o trama/ }).isDisabled(), 'ler é fixo');
await foto(p, 'novelos-03-poderes');
await z.getByRole('button', { name: 'Fechar' }).click();
await p.waitForTimeout(300);
ok(!(await p.locator('.nv-membro').count()), 'fechar não cria');

// Criar a partir da sugestão Despachante e personalizar
await p.getByRole('button', { name: 'Usar o modelo Despachante' }).click();
const jan = p.getByRole('dialog', { name: 'Criar um novelo' });
await jan.getByRole('button', { name: 'Verde', exact: true }).click();
await jan.getByLabel(/^Nome/).fill('Zé do Pipe');
await jan.getByRole('button', { name: 'Aparência completa' }).click();
await jan.locator('.nv-ac-bt', { hasText: 'Óculos' }).click();
await jan.getByRole('radio', { name: 'Peludão' }).click();
await jan.getByRole('button', { name: /Poderes/ }).first().click();
r.permApagar = await jan.getByRole('checkbox', { name: /^Apagar/ }).isChecked();
ok(!r.permApagar, 'modelo começa sem apagar');
ok(/Apagar/.test(await jan.locator('.nv-guia .nunca').innerText()), 'guia lista apagar em Nunca faz');
await jan.getByRole('button', { name: /Pronto/ }).click();
await foto(p, 'novelos-04-pronto');
await jan.getByRole('button', { name: 'Criar novelo', exact: true }).click();
await p.waitForTimeout(300);
r.membro = await p.locator('.nv-membro b').first().innerText();
ok(r.membro === 'Zé do Pipe', 'membro na equipe: ' + r.membro);
ok(await p.locator('.nv-membro .nv-av.pc-verde').count() === 1, 'avatar verde');

// Chamar num espaço
await p.getByRole('button', { name: 'Chamar num espaço' }).click();
await p.locator('.nv-esp').first().click();
await p.waitForSelector('.nv-el', { timeout: 8000 });
await p.waitForTimeout(800);
r.nos0 = await p.locator('.react-flow__node').count();
// alvo para a tentativa de apagar: um card de pipe qualquer
await p.evaluate(() => { window.__alvo = document.querySelector('.react-flow__node-pipecard')?.getAttribute('data-id'); });

// Trabalho 1: pela assinatura (Claude Code), depois desfazer tudo
const card = p.locator('.nv-el');
await card.getByLabel(/Pedido para/).fill('Revise o pipe e deixe uma nota');
await card.getByLabel(/Pedido para/).press('Enter');
await p.waitForSelector('.nv-el .nv-st.st-revisao', { timeout: 10000 });
const req = await p.evaluate(() => window.__reqs[0]);
ok(req.agent === 'claude' && /^[a-f0-9]{32}$/.test(req.novelo.token), 'rodou pela assinatura com token');
ok(!req.novelo.ferramentas.includes('excluir_elementos') && req.novelo.ferramentas.includes('criar_elementos'), 'ferramentas do contrato: ' + req.novelo.ferramentas);
ok(/Zé do Pipe/.test(req.sistema), 'instruções do novelo vão junto');
const res = await p.evaluate(() => window.__res);
ok(res[0].ok && res[1].ok, 'ler e criar rodaram');
ok(!res[2].ok && /contrato/.test(res[2].v), 'apagar sem permissão negado: ' + res[2].v);
ok(!res[3].ok && /terminou ou não existe/.test(res[3].v), 'token falso recusado: ' + res[3].v);
ok(!res[4].ok && /fora do contrato/.test(res[4].v), 'outro espaço negado: ' + res[4].v);
r.nos1 = await p.locator('.react-flow__node').count();
ok(r.nos1 === r.nos0 + 1, `nota criada: ${r.nos0} → ${r.nos1}`);
r.css = await p.locator('style[data-novelos]').textContent();
ok(/dashed/.test(r.css), 'prévia tracejada');
r.tracejado = await p.evaluate(() => { const st = document.querySelector('style[data-novelos]').textContent; const id = st.match(/data-id="([^"]+)"/)[1]; return getComputedStyle(document.querySelector(`.react-flow__node[data-id="${id}"]`)).outlineStyle; });
ok(r.tracejado === 'dashed', 'nó tracejado de verdade: ' + r.tracejado);
ok(await card.getByRole('button', { name: 'Aprovar' }).isVisible() && !(await p.locator('.ag-revisa').count()), 'com o card à vista, a decisão fica só nele');
// Longe do card, a barra assume: embaixo e no meio, com os mesmos botões.
let barra = await ateABarra(p);
ok(/deixou 1 mudança tracejada/.test(barra.texto), 'longe do card, a barra de revisão aparece: ' + barra.texto.replace(/\s+/g, ' '));
await foto(p, 'novelos-05b-barra');
await barra.voltar();
ok(/Relatório/.test(await card.locator('.nv-relatorio').innerText()), 'relatório no card');
await foto(p, 'novelos-05-revisar');
await card.getByRole('button', { name: 'Desfazer tudo' }).click();
await p.waitForTimeout(500);
r.nos2 = await p.locator('.react-flow__node').count();
ok(r.nos2 === r.nos0, `desfazer tirou a nota: ${r.nos2}`);
ok(await card.locator('.nv-st.st-desfeito').count() === 1, 'status desfeito');
ok(!(await p.locator('style[data-novelos]').count()), 'prévia some depois de desfazer');

// Trabalho 2: liberar apagar (pergunta), aprovar
await p.goto('http://localhost:4173/novelos');
await p.getByRole('button', { name: 'Personalizar' }).click();
const jan2 = p.getByRole('dialog', { name: /Personalizar/ });
await jan2.getByRole('button', { name: /Poderes/ }).first().click();
await jan2.getByRole('checkbox', { name: /^Apagar/ }).check();
await jan2.getByRole('button', { name: 'Salvar' }).click();
await p.getByRole('button', { name: 'Abrir', exact: true }).first().click();
await p.waitForSelector('.nv-el', { timeout: 8000 });
await p.waitForTimeout(800);
await p.evaluate(() => { window.__alvo = document.querySelector('.react-flow__node-pipecard')?.getAttribute('data-id'); });
const nosA = await p.locator('.react-flow__node').count();
await p.locator('.nv-el').getByLabel(/Pedido para/).fill('De novo, e apague o card de teste');
await p.locator('.nv-el').getByLabel(/Pedido para/).press('Enter');
await p.waitForSelector('.nv-pergunta', { timeout: 10000 });
r.pergunta = await p.locator('.nv-pergunta').innerText();
ok(/apagar 1 elemento/.test(r.pergunta), 'pergunta antes de apagar: ' + r.pergunta);
await foto(p, 'novelos-06-pergunta');
await p.locator('.nv-pergunta').getByRole('button', { name: 'Permitir' }).click();
await p.waitForSelector('.nv-el .nv-st.st-revisao', { timeout: 10000 });
const reqB = await p.evaluate(() => window.__reqs.at(-1));
ok(reqB.novelo.ferramentas.includes('excluir_elementos'), 'com permissão, apagar aparece');
r.nosB = await p.locator('.react-flow__node').count();
ok(r.nosB === nosA, `criou 1 e apagou 1: ${nosA} → ${r.nosB}`);
barra = await ateABarra(p);
await p.locator('.ag-revisa').getByRole('button', { name: 'Aprovar' }).click();
await p.waitForTimeout(400);
ok(!(await p.locator('.ag-revisa').count()), 'aprovou pela barra e ela saiu');
await barra.voltar();
ok(await p.locator('.nv-el .nv-st.st-aprovado').count() === 1, 'aprovado');
ok(!(await p.locator('style[data-novelos]').count()), 'tracejado some ao aprovar');

// Trabalho 3: pela chave de API (roteiro), com motor trocado
await p.goto('http://localhost:4173/novelos');
await p.getByRole('button', { name: 'Personalizar' }).click();
const jan3 = p.getByRole('dialog', { name: /Personalizar/ });
await jan3.getByRole('button', { name: /Onde e quanto/ }).first().click();
await jan3.getByRole('radio', { name: /Chave de API/ }).click();
await jan3.getByRole('button', { name: 'Salvar' }).click();
await p.evaluate(() => {
  const esp = JSON.parse((dispatchEvent(new Event('trama:gravar')), localStorage).getItem(Object.keys((dispatchEvent(new Event('trama:gravar')), localStorage)).find((k) => k.endsWith(':v1')))).state.spaces[0].id;
  let i = 0;
  window.__roteiro = () => {
    i++;
    if (i === 1) return { text: 'Vou ler o quadro.', calls: [{ id: 'c1', name: 'ler_quadro', input: { espaco_id: esp } }], note: '', raw: null, model: 'x', usage: { input: 1000, output: 100 } };
    if (i === 2) return { text: '', calls: [{ id: 'c2', name: 'criar_elementos', input: { espaco_id: esp, elementos: [{ tipo: 'nota', texto: 'Pela chave' }] } }, { id: 'c3', name: 'rodar_projeto', input: {} }], note: '', raw: null, model: 'x', usage: { input: 1000, output: 100 } };
    return { text: 'Pronto: 1 nota criada.', calls: [], note: '', raw: null, model: 'x', usage: { input: 500, output: 50 } };
  };
});
await p.getByRole('button', { name: 'Abrir', exact: true }).first().click();
await p.waitForSelector('.nv-el', { timeout: 8000 });
await p.locator('.nv-el').getByLabel(/Pedido para/).fill('Crie uma nota pela chave');
await p.locator('.nv-el').getByLabel(/Pedido para/).press('Enter');
await p.waitForSelector('.nv-el .nv-st.st-revisao', { timeout: 10000 });
const chats = await p.evaluate(() => window.__chats);
ok(chats.length === 3, 'três rodadas com a IA: ' + chats.length);
ok(chats[0].ferramentas.includes('criar_elementos') && !chats[0].ferramentas.includes('rodar_projeto'), 'API: só as ferramentas do contrato');
r.passos = await p.locator('.nv-passos li').allInnerTexts();
ok(r.passos.some((x) => /não libera "rodar_projeto"/.test(x)), 'rodar projeto negado: ' + r.passos.join(' | '));
// 0.40.1: o texto dos passos usa a largura do card (nada de uma palavra por linha) e o chip tem altura de texto.
const medida = await p.evaluate(() => {
  const card = document.querySelector('.nv-el').offsetWidth;
  const passos = [...document.querySelectorAll('.nv-el .nv-passos li > span')].map((s) => s.offsetWidth);
  const chip = document.querySelector('.nv-el .nv-st').offsetHeight;
  return { card, menor: Math.min(...passos), chip };
});
ok(medida.menor > medida.card * 0.6, 'passos estreitos demais: ' + JSON.stringify(medida));
ok(medida.chip >= 16, 'chip de status achatado: ' + JSON.stringify(medida));
await foto(p, 'novelos-07-chave');

// Ficha
await p.goto('http://localhost:4173/novelos');
r.ficha = await p.locator('.nv-ficha').innerText();
ok(/Trabalhos\s*3/i.test(r.ficha) && /50%/.test(r.ficha), 'ficha: ' + r.ficha.replace(/\s+/g, ' '));
await foto(p, 'novelos-08-ficha');

// 0.40.1: sessão vencida no Claude Code. O erro cabe no card e o botão "Entrar de novo" fica ali mesmo.
await p.evaluate(() => {
  dispatchEvent(new Event('trama:gravar'));
  const k = Object.keys(localStorage).find((x) => x.endsWith(':v1'));
  const o = JSON.parse(localStorage.getItem(k));
  const t = o.state.trabalhos[0];
  const msg = 'Claude (Claude Code): a sua sessão venceu. Clique em Entrar de novo e tente outra vez.';
  o.state.trabalhos[0] = { ...t, status: 'falhou', motor: 'claude', resposta: msg, passos: [...(t.passos || []), { tipo: 'erro', texto: msg, em: Date.now() }] };
  window.__login = [];
  localStorage.setItem(k, JSON.stringify(o));
});
await p.goto('http://localhost:4173/novelos');
await p.getByRole('button', { name: 'Abrir', exact: true }).first().click();
await p.waitForSelector('.nv-el .nv-st.st-falhou', { timeout: 8000 });
const venceu = await p.evaluate(() => {
  const el = document.querySelector('.nv-el');
  const erro = [...el.querySelectorAll('.nv-passos li.p-erro > span')].at(-1);
  const bt = el.querySelector('.nv-entrar');
  return { card: el.offsetWidth, erro: erro?.offsetWidth ?? 0, linhas: erro ? Math.round(erro.offsetHeight / parseFloat(getComputedStyle(erro).lineHeight)) : 99, botao: bt?.textContent ?? '' };
});
ok(venceu.erro > venceu.card * 0.6 && venceu.linhas <= 4, 'erro de login espremido no card: ' + JSON.stringify(venceu));
ok(/Entrar de novo/.test(venceu.botao), 'sem o botão Entrar de novo no card: ' + JSON.stringify(venceu));
await foto(p, 'novelos-09-sessao-venceu');

console.log(JSON.stringify(r));
await b.close();
if (erros.length) { console.log(erros.map((e) => '- ' + e).join('\n')); process.exit(1); }
console.log('novelos-tela: sem erros');
