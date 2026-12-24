// Um projeto da Frota por dentro (0.43), na tela: o mapa de quem chama quem, os dados, o que mudou, a cópia de cada agente e a
// leitura que se refaz sozinha. O caso `exemplo` roda na versão web; os outros, com uma ponte de mentira no lugar do Electron.
// Uso: npm run build && npx vite preview --port 4173 & node tests/por-dentro-tela-0.43.mjs [caso ...] [--fotos pasta]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const exige = createRequire(import.meta.url), { chromium, espera, abrirTela } = exige('./apoio/ponte-tela.cjs'), { montarLoja } = exige('./apoio/loja.cjs'), { ler: leDeVerdade } = exige('../electron/sistema/leitor.cjs'), LOJA = exige('../src/data/porDentroExemplo.json');
let n = 0; const erros = [], ok = (c, m) => { n++; if (!c) erros.push(m); }, igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: veio ${JSON.stringify(a)?.slice(0, 260)}`);
const pasta = process.argv.includes('--fotos') ? process.argv[process.argv.indexOf('--fotos') + 1] : ''; if (pasta) fs.mkdirSync(pasta, { recursive: true });
const nav = await chromium.launch(), abrir = async (nome, o) => { const x = await abrirTela(nav, { reducedMotion: 'reduce', ...o }); return { ...x, foto: async (f) => { if (pasta) await x.p.screenshot({ path: `${pasta}/${nome}-${f}.png` }); }, fecha: async () => { erros.push(...x.erros.map((e) => `${nome}: ${e}`)); await x.fecha(); } }; };
const onde = (p) => p.evaluate(() => Object.fromEntries(new URLSearchParams(location.search)));
const ate = async (f, m, ms = 6000) => { const fim = Date.now() + ms; let v; while (Date.now() < fim) { v = await f().catch(() => undefined); if (v) { n++; return v; } await espera(50); } ok(false, `${m} (esperei ${ms / 1000} s)`); return v; };
const aba = (p, t) => p.getByRole('tab', { name: new RegExp(`^${t}`) }), linha = (p, t) => p.locator('.pd-mapa .pd-l', { hasText: t }).first(), ficha = (p) => p.locator('.pd-lado'), caixa = (p) => p.locator('.fr-comando textarea');
const nomes = (p) => p.locator('.pd-mapa .pd-nome').evaluateAll((l) => l.map((x) => x.textContent));

/** A Frota com duas tarefas no projeto `/p/loja`, e a leitura respondendo com o que o leitor achou de verdade na loja. */
const comLeitor = (F, cfg) => {
  const n = Date.now(), P = window.trama.proj, sai = (ms) => new Promise((r) => setTimeout(r, ms)); F.atraso = 60; F.mexeu = new Set(); F.andou = new Set(); F.vigia = true; F.dono = 'projeto';
  P.sistema = async (r, antes) => { F.reg('sistema', r, antes ?? null); for (const cb of F.andou) cb(r, { fase: 'lendo', feito: 12, total: 40 }); await Promise.race([sai(F.atraso), new Promise((r2) => { F.corta = r2; })]); if (F.parou) { F.parou = false; throw new Error('Leitura parada.'); } if (F.falha) throw new Error(F.falha);
    const l = cfg.loja[r.startsWith('frota:') ? { a: 'ex1', b: 'ex3' }[r.slice(6)] : F.dono], igual = { arquivos: 0, antigas: [], semDestino: [], fios: { entrou: [], saiu: [] }, pecas: { entrou: [], saiu: [], mudou: [] } };
    return JSON.parse(JSON.stringify({ ...l, ms: 40, quando: Date.now(), git: { ramo: 'main', base: null, commits: [{ sha: 'c2', quando: n - 3600000, titulo: 'Segundo' }, { sha: 'c1', quando: n - 7200000, titulo: 'Primeiro' }] }, mudou: antes ? { ...(antes === 'origem' ? l.mudou : cfg.loja.ex3.mudou) ?? igual, desde: antes } : null })); };
  P.pararSistema = async (r) => { F.reg('pararSistema', r); F.parou = true; F.corta?.(); }; P.onSistema = (cb) => { F.andou.add(cb); return () => F.andou.delete(cb); };
  P.vigiar = async (r) => { F.reg('vigiar', r); await sai(10); return F.vigia; }; P.desvigiar = async (r) => { F.reg('desvigiar', r); }; P.onMexeu = (cb) => { F.mexeu.add(cb); return () => F.mexeu.delete(cb); };
  F.mexe = (r = '/p/loja') => { F.k = (F.k ?? 0) + 1; for (const cb of F.mexeu) cb(r, F.k); };
  F.lista = [
    F.tarefa('a', { titulo: 'Pagamento por Pix', criada: n - 100000, ...F.com([{ arquivo: 'src/checkout/Pix.tsx', mais: 84, menos: 0, novo: true }, { arquivo: 'src/checkout/Checkout.tsx', mais: 27, menos: 14, novo: false }]), fazendo: 'Editando src/checkout/Checkout.tsx', passos: [{ n: 1, tipo: 'editou', alvo: 'src/checkout/Checkout.tsx', em: n - 5000 }] }),
    F.tarefa('b', { titulo: 'Relatório mensal', agente: 'codex', atividade: 'parado', resposta: 'Pronto.', criada: n - 200000, ...F.com([{ arquivo: 'src/relatorio/Relatorio.tsx', mais: 9, menos: 2, novo: false }]) }),
  ];
};
const ler = (nome, o = {}) => abrir(nome, { montar: comLeitor, onde: '/frota?dentro=p:/p/loja&ver=mapa', w: 1440, h: 900, ...o, cfg: { loja: LOJA, tema: process.env.TEMA, ...o.cfg } }); // TEMA=dark fotografa e confere no escuro

const CASOS = {
  /** A versão web: um projetinho de exemplo, marcado como exemplo, do começo ao fim. */
  async exemplo() {
    const { p, fecha, foto } = await abrir('exemplo', { onde: '/frota?dentro=p:exemplo', w: 1440, h: 900 });
    igual(await p.locator('.tt-abas button span').allInnerTexts(), ['Pastas', 'Telas', 'Mapa', 'Dados', 'O que mudou'], 'as cinco vistas');
    igual(await aba(p, 'Pastas').getAttribute('aria-selected'), 'true', 'começa nas pastas'); await ate(async () => (await p.locator('.react-flow__node').count()) > 5, 'as pastas continuam ali', 12000); // com o servidor frio, os cartões das pastas demoram a aparecer
    await aba(p, 'Mapa').click(); await linha(p, 'Checkout').waitFor(); igual(await onde(p), { dentro: 'p:exemplo', ver: 'mapa' }, 'o mapa fica no endereço');
    ok(await p.locator('.fr-exemplo').isVisible(), 'o exemplo está marcado como exemplo'); igual(await p.locator('.tt-leu').count(), 0, 'sem pasta de verdade, nada de "Ao vivo"');
    const l = await nomes(p); ok(['Início', 'Checkout (detalhe)', '/api/pedidos', 'Pedido', 'Mercado Pago'].every((x) => l.includes(x)), `o mapa tem telas, APIs, dados e serviços: ${l.slice(0, 6)}`); await foto('mapa');
    // tocar numa tela: só o caminho dela, com quem mexe ali agora
    await linha(p, 'Checkout').click(); await ficha(p).getByRole('heading', { name: /Checkout/ }).waitFor(); igual((await onde(p)).foco, 'tela:/checkout/:id', 'a peça fica no endereço');
    ok((await nomes(p)).length < l.length / 2, 'só o caminho desta tela fica à vista'); ok(await ficha(p).getByText(/^(?:Mexendo aqui agora|Quem mexeu aqui)$/).isVisible(), 'diz quem mexe aqui');
    // a cópia do agente: o que ele muda aparece no mapa e na ficha
    await ficha(p).locator('.pd-agente').click(); await ficha(p).getByText('O que mudou aqui').waitFor(); igual((await onde(p)).lente, 'ex1', 'a cópia fica no endereço');
    ok(/Cópia do Claude Code/.test(await p.locator('.tt-lente > button').innerText()), 'o alto diz de quem é o código'); ok(await p.locator('.pd-mapa .pd-novo path[d^="M"]').count() > 0, 'as ligações novas se destacam');
    igual(await ficha(p).locator('.pd-novas > li').count(), 2, 'as duas novidades desta tela'); await foto('copia');
    // o que mudou, na cópia; e daí para a tarefa, e de volta
    await aba(p, 'O que mudou').click(); await ficha(p).getByText(/4 arquivos mudaram/).waitFor(); igual(await aba(p, 'O que mudou').locator('em').innerText(), '2', 'a aba conta as novidades'); await foto('mudou');
    ok(/Pix\.tsx:11/.test(await ficha(p).innerText()), 'a prova aponta para a linha que faz a chamada');
    await ficha(p).getByRole('button', { name: 'Ver a tarefa' }).click(); const cartao = p.locator('.dt-func'); await cartao.locator('li').first().waitFor(); igual(await onde(p), { dentro: 't:ex1' }, 'vai para a tarefa');
    igual(await cartao.locator('li').count(), 2, 'a tarefa diz o que muda no funcionamento'); await foto('tarefa');
    await cartao.getByRole('button', { name: 'Ver no mapa' }).click(); await ficha(p).getByText(/4 arquivos mudaram/).waitFor(); igual(await onde(p), { dentro: 'p:exemplo', ver: 'mudou', lente: 'ex1' }, 'e o cartão leva de volta ao mapa');
    // o menu da cópia volta para o projeto
    await p.locator('.tt-lente > button').click(); igual(await p.getByRole('menuitemradio').count(), 5, 'o projeto e as quatro cópias'); await p.getByRole('menuitemradio', { name: /já foi aprovado/ }).click(); await ate(async () => !(await onde(p)).lente, 'escolher o projeto tira a cópia');
    // os dados: tocar num nó mostra por onde passa
    await aba(p, 'Dados').click(); await p.locator('.pd-grade').waitFor(); igual(await p.locator('.pd-grade tbody tr').count(), 6, 'os dados que as telas usam'); await foto('dados');
    await p.locator('.pd-grade td button').first().click(); ok(await ficha(p).locator('.pd-lugar').count() > 0, 'o nó diz em que arquivo e linha'); await fecha();
  },

  /** Passo a passo, pedir mudança, busca e voltar: pelo mouse e pelo teclado. */
  async usar() {
    const { p, fecha, foto } = await abrir('usar', { onde: '/frota?dentro=p:exemplo&ver=mapa', w: 1440, h: 900 }); await linha(p, 'Checkout').waitFor();
    // a barra abre a busca, a seta escolhe e o Enter vai
    await p.locator('body').press('/'); ok(await p.locator('.tt-busca input').evaluate((e) => e === document.activeElement), 'a barra põe o cursor na busca'); await p.keyboard.type('pagamentos'); await p.locator('.tt-achou button').first().waitFor(); const achou = await p.locator('.tt-achou button').count(); ok(achou >= 3, `a busca acha as APIs de pagamento: ${achou}`); await foto('busca');
    await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await ate(async () => /pagamentos/.test((await onde(p)).foco ?? ''), 'o Enter leva à peça escolhida'); igual(await p.locator('.tt-achou').count(), 0, 'e a busca fecha');
    // o botão voltar do sistema volta ao mapa inteiro
    await p.goBack(); await ate(async () => !(await onde(p)).foco, 'voltar sai da peça'); ok(await p.locator('.pd-lado.geral').isVisible(), 'e a explicação geral volta');
    // pedir mudança: a caixa recebe o arquivo e a linha, sem apagar o que já estava escrito
    await caixa(p).fill('Deixe o botão maior.'); await linha(p, 'Checkout').click(); await ficha(p).getByRole('button', { name: 'Pedir mudança aqui' }).click(); await ate(async () => /^Deixe o botão maior\.\nOnde: tela Checkout .*Checkout\.tsx:\d+\)$/.test(await caixa(p).inputValue()), 'o que a pessoa escreveu fica, e o lugar vai embaixo'); await ate(() => caixa(p).evaluate((e) => e === document.activeElement), 'o cursor vai para a caixa'); /* ele chega um quadro depois do clique (uns 10 ms): digitar antes disso cairia no botão */ await p.keyboard.type(' Verde.'); const pedido = await caixa(p).inputValue(); ok(/^Deixe o botão maior\. Verde\.\nOnde: /.test(pedido), 'e ela continua a escrever de onde parou');
    ok(/Deixe o botão maior\./.test(pedido), 'o que já estava escrito continua'); igual(await caixa(p).evaluate((e) => e === document.activeElement && e.value.slice(0, e.selectionStart)), 'Deixe o botão maior. Verde.', 'e o cursor espera no fim do que ela escreveu');
    // percorrer: um passo por vez, e a caixa volta com o texto
    await ficha(p).getByRole('button', { name: 'Percorrer', exact: true }).click(); const perc = p.locator('.pd-percurso'); await perc.waitFor(); igual(await p.locator('.fr-comando').count(), 0, 'o passo a passo fica no lugar da caixa'); ok(/1 de 5/.test(await perc.innerText()), 'conta os passos'); await foto('percurso');
    await p.keyboard.press('ArrowRight'); await ate(async () => /2 de 5/.test(await perc.innerText()), 'a seta anda'); await p.keyboard.press('ArrowLeft'); await ate(async () => /1 de 5/.test(await perc.innerText()), 'e volta');
    await p.keyboard.press('Escape'); await caixa(p).waitFor(); igual(await caixa(p).inputValue(), pedido, 'Esc sai do passo a passo e o texto continua lá'); ok((await onde(p)).foco, 'o primeiro Esc não perde a peça');
    await p.locator('.pd-frota').focus(); await p.keyboard.press('Escape'); await ate(async () => !(await onde(p)).foco, 'o segundo volta ao mapa inteiro');
    // a ficha se esconde e volta
    await ficha(p).getByRole('button', { name: 'Esconder a ficha' }).click(); ok(!await ficha(p).isVisible(), 'a ficha se esconde'); const largo = await p.locator('.pd-mapa').evaluate((e) => e.clientWidth); await p.getByRole('button', { name: 'Ficha', exact: true }).click(); ok(await ficha(p).isVisible() && largo > await p.locator('.pd-mapa').evaluate((e) => e.clientWidth) + 200, 'o mapa usa o lugar dela, e ela volta');
    // teclas de tamanho só valem aqui, e não dentro da caixa
    const tam = () => p.locator('.tt-zoom .mono').innerText(), antes = await tam(); await p.locator('.pd-frota').focus(); await p.keyboard.press('Control+='); await ate(async () => (await tam()) !== antes, 'Ctrl e + aumenta'); await p.keyboard.press('Control+0'); await ate(async () => (await tam()) === antes, 'Ctrl e 0 volta'); await caixa(p).focus(); await p.keyboard.press('Control+End'); await p.keyboard.press('/'); ok(/\/$/.test(await caixa(p).inputValue()), 'na caixa, a barra é só uma barra');
    await fecha();
  },

  /** O código muda enquanto a pessoa olha: o mapa se refaz sozinho, no mesmo lugar. */
  async vivo() {
    const { p, chamadas, fecha, foto } = await ler('vivo'); await linha(p, 'Checkout').waitFor();
    const leu = async () => (await chamadas('sistema')).filter((a) => a[0] === '/p/loja').length; igual([(await chamadas('vigiar')).at(-1), await leu()], [['/p/loja'], 1], 'lê uma vez e fica de olho na pasta'); await ate(() => p.locator('.tt-leu.vivo', { hasText: 'Ao vivo' }).isVisible(), 'e diz que está ao vivo');
    await linha(p, 'Checkout').click(); await ficha(p).getByRole('heading', { name: /Checkout/ }).waitFor(); ok(!(await nomes(p)).some((x) => /pix/.test(x)), 'o Pix ainda não está no projeto'); ok(await ficha(p).getByText('Mexendo aqui agora').isVisible(), 'diz quem está mexendo aqui agora');
    // três mudanças seguidas: uma leitura só
    await p.evaluate(() => { window.__f.dono = 'ex1'; window.__f.mexe(); setTimeout(() => window.__f.mexe(), 150); setTimeout(() => window.__f.mexe(), 300); }); await ate(async () => (await nomes(p)).some((x) => /pix/.test(x)), 'a API nova aparece sozinha'); igual(await leu(), 2, 'três mudanças seguidas são uma leitura só');
    ok((await onde(p)).foco === 'tela:/checkout/:id' && /Checkout/.test(await ficha(p).innerText()), 'a pessoa continua na mesma peça'); await foto('depois');
    // falhou: o mapa de antes fica, e o botão conta
    await p.evaluate(() => { window.__f.falha = 'O disco não respondeu.'; window.__f.mexe(); }); const bot = p.locator('.tt-leu'); await ate(async () => /Não atualizou/.test(await bot.innerText()), 'a leitura falhou e o botão diz', 9000); ok((await nomes(p)).length > 3, 'o mapa que já estava ali continua'); await foto('falhou');
    await p.evaluate(() => { window.__f.falha = ''; }); await bot.click(); await ate(async () => /Ao vivo/.test(await bot.innerText()), 'tocar tenta de novo');
    // sair larga a pasta
    const largou = (await chamadas('desvigiar')).length; await p.locator('.tt-onde button').first().click(); await ate(async () => (await chamadas('desvigiar')).length > largou, 'sair do projeto larga a pasta'); const fim = await leu(); await p.evaluate(() => window.__f.mexe()); await espera(1500); igual(await leu(), fim, 'fora da tela não lê'); await fecha();
  },

  /** A cópia de um agente: lê a cópia, acompanha pelo retrato, e volta ao projeto quando ela entra nele. */
  async copia() {
    const { p, chamadas, muda, fecha } = await ler('copia', { onde: '/frota?dentro=p:/p/loja&ver=mudou&lente=a' }); await ficha(p).getByText(/4 arquivos mudaram/).waitFor();
    const deA = async () => (await chamadas('sistema')).filter((a) => a[0] === 'frota:a'); igual(await deA(), [['frota:a', 'origem']], 'lê a cópia, comparando com o ponto de onde ela saiu'); ok(!(await chamadas('vigiar')).some((a) => /frota:/.test(a[0])), 'a cópia não passa pelo vigia: a Frota já acompanha');
    await muda((F) => { F.lista[0].retrato = 'r1'; }); await ate(async () => (await deA()).length === 2, 'o agente mexeu na cópia e o mapa leu de novo', 8000);
    // outro sinal da mesma tarefa, sem mudar arquivo, não relê
    await muda((F) => { F.lista[0].ultimoSinal = Date.now(); F.lista[0].passos = [...F.lista[0].passos, { n: 9, tipo: 'ler', alvo: 'x.ts', em: Date.now() }]; }); await espera(1300); igual((await deA()).length, 2, 'um passo do agente que não mexe em arquivo não relê');
    // a caixa de baixo fala com o agente daquela cópia
    ok(/ajuste/i.test(await p.locator('.fr-comando').innerText()), 'a caixa pede um ajuste a este agente');
    await muda((F) => { Object.assign(F.lista[0], { juntada: { em: Date.now(), commit: 'x' }, viva: false, atividade: 'parado' }); }); await ate(async () => !(await onde(p)).lente, 'a tarefa entrou no projeto: a tela volta para o projeto'); await ate(() => p.locator('.tt-lente > button', { hasText: 'Código do projeto' }).isVisible(), 'e o alto diz isso');
    igual(await p.getByText('Não li').count(), 0, 'sem erro no caminho'); await fecha();
  },

  /** O agente tirou uma API que uma tela continua chamando, e pôs uma chamada para outra que não existe: é o primeiro aviso, em todo lugar. */
  async destino() {
    const topo = fs.mkdtempSync(path.join(os.tmpdir(), 'destino-')), base = montarLoja(topo), troca = (arq, de, para) => { const f = path.join(base, arq), s = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'); if (!s.includes(de)) throw new Error(`a loja mudou: ${arq}`); fs.writeFileSync(f, s.replace(de, para)); };
    troca('server/rotas/pedidos.ts', "pedidos.post('/', async (req, res) => {", "const fecharPedido = (async (req, res) => {"); troca('src/checkout/Checkout.tsx', '<h1>Fechar o pedido</h1>', "<h1>Fechar o pedido</h1>\n      <Botao onClick={() => chama('GET', '/api/frete')}>Calcular frete</Botao>");
    const quebrada = await leDeVerdade(base, { antes: 'HEAD' }); fs.rmSync(topo, { recursive: true, force: true });
    const { p, fecha, foto } = await ler('destino', { onde: '/frota?dentro=p:/p/loja&ver=mudou&lente=a', cfg: { loja: { ...LOJA, ex1: { ...quebrada, mudou: { ...quebrada.mudou, desde: 'origem' } } } } }), novas = ficha(p).locator('.pd-novas > li'); await novas.first().waitFor(); await foto('mudou');
    const t = await novas.locator(':scope > div > p').allInnerTexts(); igual(t.slice(0, 2), ['Checkout (detalhe) ainda chama POST /api/pedidos, que não achei mais.', 'Checkout (detalhe) agora chama GET /api/frete, que não achei neste projeto.'], 'os dois avisos vêm primeiro');
    ok(!t.some((x) => /Checkout.*não chama mais/.test(x)), `e nenhuma frase diz que a tela parou de chamar: ${t}`); igual([await novas.nth(0).locator(':scope > i').innerText(), await novas.nth(1).locator(':scope > i').innerText()], ['!', '!'], 'com o sinal de conferir'); ok(await novas.nth(0).locator('button.pd-lugar', { hasText: 'Checkout.tsx' }).isVisible(), 'e o lugar da chamada abre o arquivo');
    ok(/2 chamadas ficaram sem destino/.test(await ficha(p).innerText()), 'o resumo conta as duas'); igual(await linha(p, 'Checkout').locator('u').innerText(), 'Conferir', 'no mapa, a tela pede para conferir');
    // o que saiu é contado no passado: o lugar é de antes, e o nome não leva a lugar nenhum
    const saiu = novas.filter({ hasText: 'Saiu POST /api/pedidos.' }); ok(/estava em pedidos\.ts:10/.test((await saiu.innerText()).replace(/\s+/g, ' ')), `o lugar é de antes: ${await saiu.innerText()}`); igual(await saiu.locator('button').count(), 0, 'e nada ali finge que abre');
    // o nó da ligação: a chamada que continua no código
    const nos = await p.locator('.pd-mapa .pd-velho').evaluate((g) => [...g.querySelectorAll('.vazado, .cheio, .ponto')].flatMap((c) => { const m = c.getScreenCTM(); return [...(c.getAttribute('d') ?? '').matchAll(/M\s*([\d.-]+)[ ,]([\d.-]+)/g)].map((x) => { const q = new DOMPoint(+x[1], +x[2]).matrixTransform(m); return [q.x, q.y]; }); })); let achou = '', vistos = '';
    for (const [x, y] of nos) { await p.mouse.click(x + 2, y); await espera(80); achou = await ficha(p).innerText(); vistos += `${achou.replace(/\s+/g, ' ')} | `; if (/Chamada sem destino/.test(achou)) break; const v = ficha(p).getByRole('button', { name: 'Voltar' }); if (await v.count()) await v.click(); }
    ok(/Checkout \(detalhe\) ainda chama POST \/api\/pedidos, que não achei mais\./.test(achou.replace(/\s+/g, ' ')) && /chama\('POST', '\/api\/pedidos'/.test(achou), `o nó mostra a linha que ainda chama: ${achou.slice(0, 200)}`); igual(await p.locator('.pd-dica p').innerText(), 'Checkout (detalhe) ainda chama POST /api/pedidos', 'e a dica do mouse diz o mesmo'); await foto('no');
    ok(/POST \/api\/pedidos gravava em (?:Item|Pedido)/.test(vistos), `uma ligação que saiu é contada no passado: ${vistos.slice(0, 300)}`);
    // na ficha da tela: o que ela chama e não existe, com o momento
    await p.evaluate(() => { history.pushState({}, '', '/frota?dentro=p:/p/loja&ver=mapa&lente=a&foco=tela:/checkout/:id'); dispatchEvent(new PopStateEvent('popstate')); }); const sec = ficha(p).locator('.pd-sem'); await sec.waitFor(); const s = (await sec.innerText()).replace(/\s+/g, ' '); await sec.scrollIntoViewIfNeeded(); await foto('ficha');
    ok(/Sem destino/.test(s) && /POST ?\/api\/pedidos/.test(s) && /GET ?\/api\/frete/.test(s) && /Ao clicar em “Fechar pedido”/.test(s) && /Ao clicar em “Calcular frete”/.test(s), `a ficha diz o que a tela chama e não existe: ${s}`); ok(/ainda chama/.test(await ficha(p).locator('.pd-novas').innerText()), 'e o que mudou nesta tela começa pelo aviso');
    igual(await ficha(p).evaluate((e) => [...e.querySelectorAll('.pd-novas p, .pd-sem p, .pd-sem .pd-ir, .pd-estava')].filter((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== 'inline').map((x) => x.textContent)), [], 'nenhum texto cortado');
    // e no cartão da tarefa
    await p.evaluate(() => { history.pushState({}, '', '/frota?dentro=t:a'); dispatchEvent(new PopStateEvent('popstate')); }); const li = p.locator('.dt-func li').first(); await li.waitFor(); igual((await li.innerText()).replace(/\s+/g, ' ').trim(), '! Checkout (detalhe) ainda chama POST /api/pedidos, que não achei mais.', 'o cartão da tarefa também avisa'); await foto('tarefa'); await fecha();
  },

  /** Computador fraco: nada de ler sozinho. O trama avisa que mudou e espera a pessoa. */
  async leve() {
    const { p, chamadas, fecha, foto } = await ler('leve', { ls: { 'trama-leve': 'sempre' } }); await linha(p, 'Checkout').waitFor(); const leu = async () => (await chamadas('sistema')).length; igual(await leu(), 1, 'a primeira leitura a pessoa pediu ao abrir');
    await p.evaluate(() => { window.__f.dono = 'ex1'; window.__f.mexe(); }); const bot = p.locator('.tt-leu'); await ate(async () => /O código mudou/.test(await bot.innerText()), 'avisa que o código mudou'); await espera(1500); igual(await leu(), 1, 'e não lê sozinho'); await foto('mudou');
    await bot.click(); await ate(async () => /^Lido agora/.test(await bot.innerText()), 'tocar lê, e o botão diz quando'); igual(await leu(), 2, 'uma leitura por toque');
    // a caixa de pedir tem uma linha, e cresce só com o que está escrito nela
    const alta = () => caixa(p).evaluate((e) => e.clientHeight); igual(await alta(), 24, 'a caixa de pedir tem a altura de uma linha');
    // na tarefa, também não lê sem pedir
    await p.goto(`${new URL(p.url()).origin}/frota?dentro=t:a`); await p.locator('.dt-func').waitFor(); await espera(700); igual(await leu(), 0, 'o cartão da tarefa não lê sozinho'); ok(await p.locator('.dt-func').getByRole('button', { name: 'Ver no mapa' }).isVisible(), 'mas leva ao mapa'); await fecha();
  },

  /** Esperar, parar, falhar e projeto sem nada para mostrar. */
  async estados() {
    const { p, chamadas, fecha, foto } = await ler('estados', { montar: `(F, cfg) => { (${comLeitor})(F, cfg); F.atraso = 60000; }` }); await p.getByText('12 de 40').waitFor(); await foto('lendo'); ok(await p.getByText('Lendo os arquivos').isVisible(), 'diz o que está fazendo, com a conta de verdade');
    await p.getByRole('button', { name: 'Parar' }).click(); await p.getByText('A leitura parou.').waitFor(); igual((await chamadas('pararSistema')).length, 1, 'parar para de verdade'); await espera(800); igual((await chamadas('sistema')).length, 1, 'e não recomeça sozinha'); await foto('parada');
    await p.evaluate(() => { window.__f.atraso = 60; window.__f.falha = 'O disco não respondeu.'; }); await p.getByRole('button', { name: 'Ler o projeto' }).click(); await p.getByText('Não li este projeto.').waitFor(); await foto('erro');
    await p.evaluate(() => { window.__f.falha = ''; }); await p.getByRole('button', { name: 'Tentar de novo' }).click(); await linha(p, 'Checkout').waitFor(); await fecha();
  },

  /** Nada fica em cima de nada, nada é cortado e nada sai da tela, da menor janela à maior, com e sem a conversa. */
  async medidas() {
    const vistas = { pastas: '', mapa: '&ver=mapa', foco: '&ver=mapa&foco=tela:/checkout/:id', dados: '&ver=dados', mudou: '&ver=mudou&lente=a', percurso: '&ver=mapa&foco=tela:/checkout/:id' }, telas = [[1024, 640, 0], [1024, 640, 1], [1280, 720, 1], [1366, 768, 0], [1600, 950, 0]];
    const conta = async ([w, h, conversa], tema) => {
      const { p, fecha, foto } = await ler('medidas', { onde: '/frota?dentro=p:/p/loja', w, h, cfg: { tema } }); if (conversa) { await p.locator('.page-hd .tpo-ia').click(); await p.locator('.chat-dock').waitFor(); await espera(500); }
      for (const [v, q] of Object.entries(vistas)) {
        await p.evaluate((u) => { history.pushState({}, '', u); dispatchEvent(new PopStateEvent('popstate')); }, `/frota?dentro=p:/p/loja${q}`); await p.locator(v === 'pastas' ? '.react-flow__node' : v === 'dados' ? '.pd-grade' : '.pd-mapa .pd-l').first().waitFor(); if (v === 'percurso') { const b = p.locator('.pd-lado-b'); if (await b.isVisible()) await b.click(); await ficha(p).getByRole('button', { name: 'Percorrer', exact: true }).click(); await p.locator('.pd-percurso').waitFor(); } await espera(500); const em = `${v} em ${w}x${h}${conversa ? ' com a conversa' : ''}, ${tema}`; await foto(`${v}-${w}${conversa ? 'c' : ''}-${tema}`);
        const r = await p.evaluate(() => {
          const ve = (e) => { const b = e.getBoundingClientRect(), s = getComputedStyle(e); return b.width > 1 && b.height > 1 && s.visibility !== 'hidden' && s.display !== 'none'; }, cx = (e) => { const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, r: b.right, b: b.bottom, nome: e.className.toString().replace('float cv-float ', '').split(' ').slice(0, 3).join('.') }; };
          const area = document.querySelector('.fr-area'), a = cx(area), chat = document.querySelector('.chat-dock'), dir = chat && ve(chat) ? Math.min(a.r, chat.getBoundingClientRect().left) : a.r, sel = '.tt-onde, .tt-abas, .tt-topo .tt-ir, .tt-lente > button, .tt-busca > label, .tt-leu, .tt-avisos > *, .tt-zoom, .fr-comando, .pd-percurso, .pd-lado, .pd-lado-b', l = [...area.querySelectorAll(sel)].filter(ve).map(cx);
          const cima = []; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (Math.min(l[i].r, l[j].r) - Math.max(l[i].x, l[j].x) > 1 && Math.min(l[i].b, l[j].b) - Math.max(l[i].y, l[j].y) > 1) cima.push(`${l[i].nome} × ${l[j].nome}`);
          const saiu = l.filter((x) => x.x < a.x - 1 || x.r > dir + 1 || x.y < a.y - 1 || x.b > a.b + 1).map((x) => x.nome), corta = [...area.querySelectorAll('.pd-mapa .pd-nome > *, .pd-mapa .pd-txt small, .pd-mapa .pd-tit span, .tt-topo button span:not(.tt-onde *), .pd-bt, .pd-lado .tit-l, .pd-percurso p')].filter((e) => ve(e) && (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline')).map((e) => `${e.textContent.slice(0, 40)} (${e.clientWidth} de ${e.scrollWidth})`);
          const campo = [...area.querySelectorAll('.fr-comando textarea')].filter(ve).filter((e) => e.clientWidth < 150 || e.scrollHeight > e.clientHeight + 1 || e.clientHeight > 66).map((e) => `campo com ${e.clientWidth}x${e.clientHeight}, e o texto pede ${e.scrollHeight}`), linhas = new Set([...area.querySelectorAll('.tt-topo > *')].filter(ve).map((e) => Math.round(e.getBoundingClientRect().top / 8))).size;
          const mapa = area.querySelector('.pd-mapa, .pd-grade'), tampas = [...area.querySelectorAll('.fr-comando, .pd-percurso, .tt-topo > *')].filter(ve).map(cx), m = mapa && ve(mapa) && cx(mapa), livre = m ? Math.min(m.b, ...tampas.filter((t) => t.y > (a.y + a.b) / 2).map((t) => t.y)) - Math.max(m.y, ...tampas.filter((t) => t.b < (a.y + a.b) / 2).map((t) => t.b)) : 999;
          return { cima, saiu, corta: [...corta, ...campo, ...(linhas > 2 ? [`o alto ficou em ${linhas} linhas`] : []), ...(livre < 200 ? [`sobraram ${Math.round(livre)} px de altura para o mapa`] : [])], pagina: document.documentElement.scrollWidth - innerWidth };
        });
        igual([r.cima, r.saiu, r.corta, r.pagina > 0], [[], [], [], false], em);
        // o menu das cópias e o que a busca achou cabem na área, com o texto inteiro
        if (v === 'mapa') for (const [abre, menu] of [[() => p.locator('.tt-lente > button').click(), '.tt-lente .tt-menu'], [async () => { await p.locator('.tt-busca input').focus(); await p.keyboard.type('pag'); }, '.tt-achou']]) {
          await abre(); await p.locator(menu).waitFor(); await espera(120); await foto(`menu${menu.slice(3, 6)}-${w}${conversa ? 'c' : ''}-${tema}`);
          const m = await p.locator(menu).evaluate((e) => { const a = document.querySelector('.fr-area').getBoundingClientRect(), c = document.querySelector('.chat-dock')?.getBoundingClientRect(), b = e.getBoundingClientRect(), campo = document.querySelector('.tt-busca label').getBoundingClientRect(); return { cabe: b.left >= a.left && b.right <= Math.min(a.right, c?.left ?? 1e9) + 1 && b.bottom <= a.bottom && b.width > 200, corta: [...e.querySelectorAll('span:not(.ell)')].filter((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== 'inline').map((x) => x.textContent), campo: campo.left >= a.left && campo.right <= Math.min(a.right, c?.left ?? 1e9) + 1 && [0.1, 0.5, 0.9].every((x) => { const o = document.elementFromPoint(campo.left + campo.width * x, campo.top + campo.height / 2); return !!o?.closest('.tt-busca'); }) }; });
          igual(m, { cabe: true, corta: [], campo: true }, `${menu} em ${em}`); await p.keyboard.press('Escape'); await p.locator(menu).waitFor({ state: 'detached' });
        }
      }
      await fecha();
    };
    for (const t of telas) await Promise.all(['light', 'dark'].map((tema) => conta(t, tema)));
  },
};

const quais = process.argv.slice(2).filter((a, i, l) => CASOS[a] && l[i - 1] !== '--fotos'), fila = quais.length ? quais : Object.keys(CASOS);
// dois por vez: mais que isso, as telas disputam o computador e o tempo deixa de ser confiável
const roda = async () => { for (let c; (c = fila.shift());) { const t0 = Date.now(); try { await CASOS[c](); } catch (e) { erros.push(`${c}: parou em ${String(e).split('\n').slice(0, 3).join(' ')}`); } console.log(`${c}: ${((Date.now() - t0) / 1000).toFixed(1)} s`); } };
await Promise.all([roda(), roda()]); await nav.close();
if (erros.length) { console.log(erros.map((e) => `✗ ${e}`).join('\n')); console.log(`por-dentro-tela: ${n - erros.length} ok, ${erros.length} falha(s)`); process.exit(1); }
console.log(`por-dentro-tela: ${n} verificações ok`);
