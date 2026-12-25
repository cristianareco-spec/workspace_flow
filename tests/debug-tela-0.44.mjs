// O Debug na tela (0.44): o exemplo da versão web do começo ao fim, e o app com um motor de mentira (tests/apoio/debug-tela.cjs)
// para o que depende dele: entrar no sistema, o porteiro do servidor, a palavra antes do sistema de verdade, a segurança, o
// conserto pela Frota, o resumo da IA e as medidas. O motor de verdade é conferido em tests/debug-motor-0.44.mjs.
// Uso (precisa do servidor de desenvolvimento, para abrir o navegador do trama por dentro):
//   npx vite --port 5174 --strictPort & BASE=http://localhost:5174 node tests/debug-tela-0.44.mjs [caso ...] [--fotos pasta]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const exige = createRequire(import.meta.url), { chromium, espera, abrirTela } = exige('./apoio/ponte-tela.cjs'), { abrirDebug, sistema } = exige('./apoio/debug-tela.cjs');
let n = 0; const erros = [], ok = (c, m, veio) => { n++; if (!c) erros.push(`${m}${veio === undefined ? '' : `: veio ${JSON.stringify(veio)?.slice(0, 300)}`}`); }, igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, a);
const args = process.argv.slice(2), pasta = args.includes('--fotos') ? args[args.indexOf('--fotos') + 1] : '', pedidos = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--fotos'); if (pasta) fs.mkdirSync(pasta, { recursive: true });
const nav = await chromium.launch();
const veste = (nome, x) => ({ ...x, foto: async (f) => { if (pasta) { await x.p.mouse.move(2, 2); await espera(150); await x.p.screenshot({ path: `${pasta}/${nome}-${f}.png` }); } }, fecha: async () => { erros.push(...x.erros.map((e) => `${nome}: ${e}`)); await x.fecha(); } });
const web = async (nome, o = {}) => veste(nome, await abrirTela(nav, { onde: '/debug', w: 1366, h: 768, ...o })), app = async (nome, o = {}) => veste(nome, await abrirDebug(nav, o));

const bt = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' }), faixa = (p) => p.locator('.dg-faixa'), diz = (p) => faixa(p).getByRole('status').innerText(), painel = (p) => p.locator('.dg-painel'), jan = (p, name) => p.getByRole('dialog', { name });
const conta = async (p) => (await painel(p).getByRole('list', { name: 'Telas por saúde' }).locator('li').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim()), abas = async (p) => (await painel(p).getByRole('tab').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim());
const acabou = async (p) => { await faixa(p).getByRole('button', { name: 'Caçar de novo' }).waitFor({ timeout: 40_000 }); await espera(900); }, zoom = async (p) => Number((await p.locator('.tt-zoom .mono').innerText()).replace('%', ''));
const cartao = (p, nome) => p.locator('.dg-quadro .dg-aba', { has: p.locator('h3', { hasText: new RegExp(`^${nome}$`) }) }), marcados = (p) => painel(p).getByRole('checkbox', { checked: true }).count();
const LOJA = sistema('loja', { nome: 'Loja da Ana' }), LOCAL = sistema('loja', { nome: 'Loja da Ana', url: 'http://localhost:3000/', ambiente: 'maquina', root: '/p/loja' }), CORES = { boas: '5 boas', atencao: '4 com atenção', quebradas: '4 quebradas' };
/** Nada sai pelo lado, e nenhum botão à vista fica por baixo de outro. */
const medidas = (p, sel) => p.evaluate((sel) => {
  const r = { lado: document.documentElement.scrollWidth - innerWidth, fora: [], tapado: [] }, raiz = document.querySelector(sel); if (!raiz) return { falta: sel };
  for (const e of raiz.querySelectorAll('button, input, [role="tab"], h2')) {
    const b = e.getBoundingClientRect(), nome = (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 40); if (!b.width || e.closest('.react-flow__viewport') || e.type === 'checkbox') continue;
    let corta = false; for (let pai = e.parentElement; pai && pai !== document.body; pai = pai.parentElement) { const o = getComputedStyle(pai).overflowY, c = pai.getBoundingClientRect(); if (/auto|scroll|hidden/.test(o) && (b.bottom > c.bottom + 1 || b.top < c.top - 1)) corta = true; }
    if (b.left < -1 || b.right > innerWidth + 1) r.fora.push(nome); if (corta) continue;
    const topo = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); if (topo && !e.contains(topo) && !topo.contains(e)) r.tapado.push(`${nome} por ${topo.className || topo.tagName}`);
  }
  return r;
}, sel);

const casos = {
  /** Na versão web só existe o exemplo, e ele começa sozinho. */
  async exemplo() {
    const { p, fecha, foto } = await web('exemplo');
    await bt(p, 'Ver o exemplo').waitFor(); igual(await bt(p, 'Novo sistema').count(), 0, 'na web não há como cadastrar um sistema: quem olha é o app'); ok(/loja inventada/.test(await p.locator('.fr-exemplo').innerText()), 'e o aviso diz que a loja é inventada'); await foto('comeco');
    await bt(p, 'Ver o exemplo').click(); await faixa(p).waitFor(); ok(/Abrindo o sistema|Tramando: abri \d+ de \d+/.test(await diz(p)), 'o exemplo começa a caçar sozinho', await diz(p));
    await p.locator('.dg-quadro .tramando').first().waitFor(); ok(/Tramando/.test(await p.locator('.dg-quadro .tramando').first().innerText()), 'a tela que está abrindo aparece tramando'); await foto('cacando');
    await acabou(p); igual(await p.locator('.dg-quadro .dg-aba').count(), 13, 'cada tela ganha a sua aba no quadro'); ok(/^13 telas vistas agora$/.test(await diz(p)), 'e a faixa conta quantas foram vistas', await diz(p));
    igual(await painel(p).getByRole('heading', { level: 2 }).innerText(), '4 telas quebradas', 'o painel começa pelo que está pior'); igual(await conta(p), Object.values(CORES), 'a saúde é contada em número e palavra'); igual(await abas(p), ['Problemas 8', 'Telas 13', 'APIs 6'], 'cada aba diz quanto tem');
    igual(await marcados(p), 4, 'só os quebrados já vêm escolhidos para consertar'); igual(await painel(p).locator('.dg-comece b').innerText(), 'Relatórios', 'e ele diz por onde começar');
    // de longe o cartão se lê: o nome e o problema crescem, e ele não muda de tamanho
    const longe = await p.evaluate(() => { const c = document.querySelector('.dg-quadro .dg-aba'), z = new DOMMatrix(getComputedStyle(document.querySelector('.react-flow__viewport')).transform).a; return { longe: !!document.querySelector('.fr-ws.de-longe'), larg: Math.round(c.getBoundingClientRect().width / z), alto: Math.round(c.getBoundingClientRect().height / z), nome: parseFloat(getComputedStyle(c.querySelector('h3')).fontSize), z }; });
    ok(longe.longe && longe.larg === 300 && longe.nome >= 24, 'de longe o cartão mostra o nome grande, no mesmo tamanho de sempre', longe); ok(longe.z >= 0.33, 'a câmera não afasta mais do que dá para ler', longe.z); await foto('pronto');
    const dentro = await p.evaluate(() => { const a = document.querySelector('.dg-quadro').getBoundingClientRect(); return [...document.querySelectorAll('.dg-quadro .dg-aba')].every((c) => { const b = c.getBoundingClientRect(); return b.left >= a.left && b.right <= a.right && b.bottom <= a.bottom; }); }); ok(dentro, 'e o sistema inteiro cabe na tela');
    // as três listas
    await painel(p).getByRole('tab', { name: /^APIs/ }).click(); ok(/Falhou na única vez/.test(await painel(p).innerText()) && /Demora para responder/.test(await painel(p).innerText()), 'as APIs dizem qual falhou e qual demora'); await foto('apis');
    await painel(p).getByRole('tab', { name: /^Telas/ }).click(); igual(await painel(p).locator('.dg-li').count(), 13, 'a aba Telas lista todas');
    // uma tela por dentro
    await painel(p).locator('.dg-li', { hasText: 'Produtos' }).first().click(); await espera(900); igual(await painel(p).getByRole('heading', { level: 2 }).innerText(), 'Produtos', 'tocar numa tela abre o que se sabe dela');
    ok((await zoom(p)) > 62, 'e a câmera chega perto dela', await zoom(p)); ok(await p.locator('.fr-ws.de-longe').count() === 0, 'de perto o cartão volta a mostrar tudo'); ok(/2 imagens quebradas/.test(await painel(p).innerText()), 'o problema aparece pelo nome'); await foto('tela');
    await painel(p).getByRole('button', { name: 'Ver na foto' }).first().click(); await jan(p, /^Foto da tela Produtos/).waitFor(); await espera(700); igual(await p.locator('.dg-moldura').count(), 2, 'na foto grande cada imagem quebrada ganha a moldura dela'); await foto('foto');
    await p.keyboard.press('Escape'); await espera(400); igual(await jan(p, /^Foto da tela/).count(), 0, 'Esc fecha só a foto'); igual(await painel(p).getByRole('heading', { level: 2 }).innerText(), 'Produtos', 'e a tela continua aberta');
    await painel(p).getByRole('button', { name: 'Todas as telas' }).focus(); await p.keyboard.press('Escape'); await espera(900); igual(await painel(p).getByRole('heading', { level: 2 }).innerText(), '4 telas quebradas', 'outro Esc volta para o sistema'); ok((await zoom(p)) < 50, 'e a câmera volta para o mapa inteiro', await zoom(p));
    // a prova de quem vai consertar
    await painel(p).locator('.dg-pb', { hasText: 'Erro no programa da tela' }).locator('.dg-li').click(); await espera(500); await painel(p).getByText('Para quem vai consertar').first().click(); const prova = await painel(p).locator('.dg-achado pre').first().innerText(); ok(/TypeError/.test(prova) && /ficha-cliente\.js:\d+/.test(prova), 'a prova traz o erro e o lugar no código', prova);
    await painel(p).getByRole('button', { name: 'Todas as telas' }).click(); await espera(800); ok((await zoom(p)) < 50, 'Todas as telas também volta para o mapa'); await fecha();
  },

  /** O ciclo do exemplo: mandar consertar, conferir e ver resolvido. A Ficha do cliente tem número no endereço, e era a que ficava para trás. */
  async conserto() {
    const { p, fecha, foto } = await web('conserto'); await bt(p, 'Ver o exemplo').click(); await acabou(p);
    await bt(p, 'Mandar consertar 4').click(); await espera(500); const quatro = ['Relatórios', 'Ficha do cliente', 'Vendas por mês', 'Pagamentos'];
    for (const x of quatro) ok(/Claude Code está consertando\./.test(await cartao(p, x).innerText()), `${x}: o cartão diz quem está consertando`, await cartao(p, x).innerText());
    igual(await marcados(p), 0, 'com um conserto andando, nada vem escolhido sozinho'); ok(await bt(p, 'Escolha o que consertar').isDisabled(), 'e o botão espera a escolha'); await foto('consertando');
    await faixa(p).getByRole('button', { name: 'Conferir de novo' }).waitFor({ timeout: 15_000 }); igual(await diz(p), '4 telas para conferir', 'pronto o conserto, o próximo passo é conferir'); ok(/Falta conferir/.test(await cartao(p, 'Ficha do cliente').innerText()), 'no cartão também'); await foto('para-conferir');
    await faixa(p).getByRole('button', { name: 'Conferir de novo' }).click(); await acabou(p); igual(await conta(p), ['9 boas', '4 com atenção'], 'nenhuma tela continua quebrada, nem a do cliente 3'); ok(/4 resolvidos/.test(await painel(p).innerText()), 'e o painel conta o que foi resolvido'); await foto('resolvido');
    await painel(p).getByRole('tab', { name: /^Telas/ }).click(); await painel(p).locator('.dg-li', { hasText: 'Ficha do cliente' }).click(); await espera(700); ok(/Resolvido/.test(await painel(p).innerText()) && /Erro no programa da tela/.test(await painel(p).innerText()), 'a tela consertada diz o que foi resolvido nela');
    await painel(p).getByRole('button', { name: 'Ampliar' }).or(painel(p).getByRole('button', { name: 'Ver a página inteira' })).first().click(); await jan(p, /^Foto da tela/).waitFor(); await jan(p, /^Foto da tela/).getByRole('radio', { name: 'Antes' }).click(); await espera(500); igual(await p.locator('.dg-pagina img').getAttribute('alt'), 'Como estava antes: Ficha do cliente', 'e a foto grande troca entre o antes e o agora'); await foto('antes'); await fecha();
  },

  /** O app pela primeira vez: endereço, cadastro, entrada e a caça que começa sozinha. */
  async entrada() {
    const { p, fecha, foto, chamadas, muda } = await app('entrada', { debug: { pede: 'senha', visita: 40 } });
    const end = p.getByLabel('Endereço do sistema'); await end.waitFor(); igual(await end.evaluate((e) => getComputedStyle(e).textTransform), 'none', 'o endereço aparece como a pessoa escreve, sem virar maiúsculas'); await foto('comeco');
    await end.fill('ftp://loja.test'); await bt(p, 'Continuar').click(); ok((await p.getByRole('alert').first().innerText()).length > 10, 'endereço que não serve é recusado ali mesmo, com o motivo', await p.getByRole('alert').first().innerText()); igual(await p.getByRole('dialog').count(), 0, 'e o cadastro nem abre');
    await end.fill('staging.loja.test'); await bt(p, 'Continuar').click(); const f = jan(p, 'Novo sistema'); await f.waitFor(); igual(await f.getByLabel('Endereço').inputValue(), 'staging.loja.test', 'o cadastro já vem com o endereço'); ok(await f.getByRole('radio', { name: 'De teste' }).getAttribute('aria-checked') === 'true', 'e o trama entende que é de teste'); await foto('cadastro');
    await f.getByRole('button', { name: 'Continuar' }).click(); const e = jan(p, /^Entrar em /); await e.waitFor(); const g = (await chamadas('debug.guardar'))[0][0]; ok(g.ambiente === 'teste' && g.lembrar === false && g.url.startsWith('https://staging.loja.test'), 'o sistema é guardado sem lembrar a entrada, porque ninguém pediu', g);
    await e.getByText(/Entre com a sua conta de teste/).waitFor(); ok(/O trama não vê a sua senha/.test(await e.innerText()), 'a página do sistema abre dentro do trama, e ele diz que não vê a senha'); igual(await chamadas('debug.comecar'), [], 'nada é aberto antes de a pessoa entrar'); await foto('entrar');
    await muda((F) => { F.debug.pede = 'codigo'; }); await e.getByText(/Agora o código/).waitFor(); ok(true, 'o código em duas etapas é percebido');
    await muda((F) => { F.debug.pede = ''; F.debug.onde = 'https://staging.loja.test/'; }); await e.waitFor({ state: 'detached' }); await faixa(p).waitFor(); await acabou(p); igual((await chamadas('debug.entrou')).length, 1, 'a tela de senha sumiu, e o trama começou sozinho, uma vez só'); igual(await chamadas('debug.comecar'), [[g.id, { palavra: false }]], 'sistema de teste não pede a palavra');
    igual(await conta(p), Object.values(CORES), 'e o resultado é o do sistema'); ok((await chamadas('debug.resultado')).length >= 1, 'que fica guardado pelo motor'); igual(await p.evaluate(() => Object.keys(localStorage).filter((k) => /debug/i.test(k) || /staging\.loja/.test(localStorage.getItem(k)))), [], 'nada do Debug fica no armazenamento da página');
    ok(await bt(p, 'Entrar de novo').isVisible(), 'dá para entrar de novo quando quiser'); await foto('pronto'); await fecha();
  },

  /** O que pode dar errado na porta: servidor com senha própria, Google, sistema fora do ar, sem entrar e entrada vencida. */
  async porta() {
    { const { p, fecha, chamadas, foto } = await app('porteiro', { onde: '/debug?s=loja&entrar=1', debug: { sistemas: [LOJA], status: 401, pagina: '' } }), e = jan(p, /^Entrar em /);
      await e.getByText('O servidor pede uma senha antes de abrir').waitFor(); ok(await e.getByRole('button', { name: 'Já entrei' }).isDisabled(), 'com o porteiro na frente não dá para dizer que entrou'); await foto('porteiro'); await e.getByLabel('Usuário').fill('teste'); await e.getByLabel('Senha').fill('abc123'); await e.getByRole('button', { name: 'Abrir' }).click();
      await e.getByRole('button', { name: 'Começar a caçar' }).waitFor(); igual(await chamadas('debug.porteiro'), [['loja', 'teste']], 'a senha do servidor vai para o motor, e a página abre'); await fecha(); }
    { const { p, fecha, chamadas, muda, foto } = await app('recusas', { onde: '/debug?s=loja&entrar=1', debug: { sistemas: [LOJA], webErro: 'ERR_CONNECTION_REFUSED', visita: 30 } }), e = jan(p, /^Entrar em /);
      await e.getByText('O sistema não abriu.').waitFor(); ok(/Nada respondeu neste endereço/.test(await e.innerText()), 'sistema fora do ar: diz o que houve', await e.innerText()); await foto('fora-do-ar');
      await muda((F) => { F.debug.webErro = ''; F.debug.recusou = true; F.debug.pede = 'senha'; }); await e.getByRole('button', { name: 'Tentar de novo' }).click(); await e.getByText(/O Google não deixa entrar por dentro de outro app/).waitFor(); ok(true, 'a recusa do Google é explicada'); await foto('google');
      await e.getByRole('button', { name: 'Seguir sem entrar' }).click(); await acabou(p); igual((await chamadas('debug.entrou')).length, 0, 'seguir sem entrar não finge que entrou'); igual(await p.locator('.dg-quadro .dg-aba').count(), 13, 'e olha o que dá para ver de fora'); await fecha(); }
    { const { p, fecha, chamadas, muda, foto } = await app('vencida', { onde: '/debug?s=loja', debug: { sistemas: [LOJA], pedeEntrada: true, pede: 'senha', visita: 30 } });
      await faixa(p).getByRole('button', { name: 'Caçar problemas' }).click(); await jan(p, /^Entrar em /).waitFor(); ok(true, 'entrada vencida: a página de entrar abre sozinha'); await foto('pediu'); await p.keyboard.press('Escape'); await espera(400);
      igual(await jan(p, /^Entrar em /).count(), 0, 'dá para fechar'); igual(await diz(p), 'O sistema pede para entrar.', 'e a faixa continua dizendo o que falta'); igual([await painel(p).getByRole('heading', { level: 2 }).innerText(), await painel(p).getByRole('tab').count(), await painel(p).getByRole('button').count()], ['O sistema pede para entrar', 0, 0], 'só a porta foi vista: o painel não diz que está tudo funcionando'); ok(/Pede para entrar|pede para entrar/.test(await cartao(p, 'Loja da Ana').innerText()), 'nem o cartão', await cartao(p, 'Loja da Ana').innerText()); await foto('so-a-porta'); ok(await faixa(p).getByRole('button', { name: 'Entrar', exact: true }).isVisible(), 'com o botão certo ao lado');
      await faixa(p).getByRole('button', { name: 'Entrar', exact: true }).click(); await jan(p, /^Entrar em /).getByText(/Entre com a sua conta de teste/).waitFor(); await muda((F) => { F.debug.pede = ''; }); await acabou(p); igual((await chamadas('debug.entrou')).length, 1, 'entrando, a caça segue'); igual(await conta(p), Object.values(CORES), 'até o fim'); await fecha(); }
  },

  /** Nada respondeu logo na primeira: o problema é o sistema fora do ar, e não uma tela quebrada. */
  async caido() {
    const { p, fecha, muda, foto } = await app('caido', { onde: '/debug?s=loja', debug: { sistemas: [LOCAL], falha: 'ERR_CONNECTION_REFUSED', visita: 20 } }); await faixa(p).getByRole('button', { name: 'Caçar problemas' }).click(); await faixa(p).getByRole('button', { name: 'Tentar de novo' }).waitFor(); await espera(400);
    igual([await painel(p).getByRole('heading', { level: 2 }).innerText(), await painel(p).getByRole('tab').count()], ['O sistema não respondeu', 0], 'o painel fala do sistema'); ok(/no ar/.test(await painel(p).innerText()), 'e diz o que conferir', await painel(p).innerText()); await foto('painel');
    await bt(p, 'Voltar para a lista de sistemas').click(); await p.locator('.dg-sis').waitFor(); ok(/parou de responder/.test(await p.locator('.dg-sis').innerText()), 'na lista, a mesma coisa', await p.locator('.dg-sis').innerText()); await bt(p, 'Abrir Loja da Ana').click(); await muda((F) => { F.debug.falha = null; }); await faixa(p).getByRole('button', { name: 'Tentar de novo' }).click(); await acabou(p); igual(await conta(p), Object.values(CORES), 'no ar de novo, a caça vai até o fim'); await fecha();
    { const { p, fecha, muda } = await app('caido-cartao', { onde: '/debug?s=loja', debug: { sistemas: [LOCAL], falha: 'ERR_CONNECTION_REFUSED', visita: 20 } }); await faixa(p).getByRole('button', { name: 'Caçar problemas' }).click(); await faixa(p).getByRole('button', { name: 'Tentar de novo' }).waitFor(); await muda((F) => { F.debug.falha = null; });
      await p.locator('.dg-quadro .dg-aba').first().getByRole('button', { name: /^Conferir de novo a tela/ }).click(); await acabou(p); igual(await conta(p), Object.values(CORES), 'conferir a única tela que se tentou abrir segue pelo sistema inteiro'); await fecha(); }
  },

  /** Do navegador do trama para cá: um clique com a página aberta. */
  async caminhos() {
    const navega = (p, u) => p.evaluate(async (x) => { const m = await import('/src/components/NavDentro.tsx'); m.useNavDentro.getState().abrir(x); }, u);
    { const { p, fecha, foto } = await app('navegador', { onde: '/espacos', debug: { sistemas: [LOJA], pagina: '', onde: 'https://staging.outra.test/painel?token=SEGREDO-123#x' } }); await navega(p, 'https://staging.outra.test/painel?token=SEGREDO-123#x'); await p.locator('.navd webview').waitFor(); await espera(400); await foto('botao'); await bt(p, 'Caçar problemas neste sistema').click();
      const j = jan(p, 'Novo sistema'); await j.waitFor(); igual(await j.getByLabel('Endereço').inputValue(), 'https://staging.outra.test/painel', 'do navegador do trama, o endereço chega escrito, sem o código que vinha junto'); igual([await p.locator('.navd').count(), new URL(p.url()).search], [0, ''], 'o navegador sai da frente, e o endereço da página fica limpo'); await j.getByRole('button', { name: 'Cancelar' }).click(); await espera(400); igual(await jan(p, 'Novo sistema').count(), 0, 'cancelar fica na lista'); await fecha(); }
    { const { p, fecha } = await app('navegador-ja', { onde: '/espacos', debug: { sistemas: [LOJA], pagina: '', onde: `${LOJA.url}clientes` } }); await navega(p, `${LOJA.url}clientes`); await p.locator('.navd webview').waitFor(); await espera(400); await bt(p, 'Caçar problemas neste sistema').click(); await faixa(p).waitFor(); ok(/Loja da Ana/.test(await faixa(p).innerText()), 'um sistema que já está na lista abre direto', await faixa(p).innerText()); await fecha(); }
  },

  /** O sistema de verdade só é olhado com a palavra da pessoa, a cada vez. */
  async producao() {
    const { p, fecha, chamadas, foto } = await app('producao', { debug: { sistemas: [sistema('loja', { nome: 'Loja em produção', url: 'https://www.loja.test/', ambiente: 'producao' })], visita: 20 } });
    ok(/De verdade/.test(await p.locator('.dg-sis').innerText()), 'na lista, ele é marcado como de verdade'); await bt(p, 'Caçar problemas').click(); const q = jan(p, 'Olhar o sistema de verdade?'); await q.waitFor(); await foto('palavra'); igual(await chamadas('debug.comecar'), [], 'nada começa antes da resposta');
    await q.getByRole('button', { name: 'Cancelar' }).click(); await espera(500); igual(await chamadas('debug.comecar'), [], 'cancelar não começa'); await faixa(p).getByRole('button', { name: 'Caçar problemas' }).click(); await q.getByRole('button', { name: 'Pode olhar' }).click(); await espera(400); igual(await chamadas('debug.comecar'), [['loja', { palavra: true }]], 'com a palavra, começa'); await acabou(p);
    await cartao(p, 'Relatórios').getByRole('button', { name: /^Ver a tela/ }).click(); await espera(700); await painel(p).getByRole('button', { name: 'Conferir de novo' }).click(); await q.waitFor(); igual((await chamadas('debug.comecar')).length, 1, 'conferir uma tela pede a palavra outra vez'); await p.keyboard.press('Escape'); await espera(300); igual((await chamadas('debug.comecar')).length, 1, 'e Esc é um não'); await fecha();
  },

  /** A lista: a saúde de cada sistema, configurar e tirar. */
  async lista() {
    const { p, fecha, chamadas, foto } = await app('lista', { debug: { sistemas: [LOJA, sistema('clinica', { nome: 'Clínica', url: 'http://localhost:3000/', ambiente: 'maquina' })], visita: 20 } });
    igual(await p.locator('.dg-sis h2').allInnerTexts(), ['Loja da Ana', 'Clínica'], 'os sistemas aparecem na ordem em que entraram'); igual(await p.locator('.dg-sis img').count(), 0, 'sem fotos antes da primeira caça');
    await p.locator('.dg-sis', { hasText: 'Loja da Ana' }).getByRole('button', { name: 'Caçar problemas' }).click(); await acabou(p); await bt(p, 'Voltar para a lista de sistemas').click(); await p.locator('.dg-sis').first().waitFor(); await espera(500); const c = p.locator('.dg-sis', { hasText: 'Loja da Ana' });
    igual(await c.locator('img').count(), 3, 'depois, o cartão mostra as três piores telas'); ok(/4\s*quebradas/.test(await c.innerText()) && /Visto agora/.test(await c.innerText()), 'a saúde e quando foi visto', await c.innerText()); await foto('vista');
    await p.reload(); await p.locator('.dg-sis').first().waitFor(); await espera(2500); igual(await p.locator('.dg-sis').count(), 2, 'a lista vem do motor');
    // configurar
    await bt(p, 'Configurar Loja da Ana').click(); const f = jan(p, 'Configurar Loja da Ana'); await f.waitFor(); await f.getByLabel('Endereço').fill('https://homolog.loja.test/'); ok(/deixam de valer/.test(await f.innerText()), 'trocar de endereço avisa que a entrada e o resultado deixam de valer'); await f.getByRole('switch', { name: /Lembrar a minha entrada/ }).click(); await foto('configurar'); await f.getByRole('button', { name: 'Guardar' }).click(); await f.waitFor({ state: 'detached' });
    const g = (await chamadas('debug.guardar')).at(-1)[0]; ok(g.id === 'loja' && g.lembrar === true && g.url === 'https://homolog.loja.test/', 'guarda no mesmo sistema', g);
    // tirar
    await bt(p, 'Configurar Clínica').click(); await jan(p, 'Configurar Clínica').getByRole('button', { name: 'Tirar do Debug' }).click(); const q = jan(p, /Tirar “Clínica” do Debug/); await q.waitFor(); igual(await chamadas('debug.apagar'), [], 'tirar pergunta antes'); await q.getByRole('button', { name: 'Tirar do Debug' }).click(); await espera(600); igual(await chamadas('debug.apagar'), [['clinica']], 'e tira só aquele'); igual(await p.locator('.dg-sis h2').count(), 1, 'a lista fica com o outro'); await fecha();
  },

  /** A segurança: o que nunca acontece, onde fica guardado, e apagar tudo. */
  async seguranca() {
    { const { p, fecha, chamadas, foto } = await app('seguranca', { debug: { sistemas: [LOJA] } }); await bt(p, 'Segurança').click(); const s = jan(p, 'Segurança do Debug'); await s.waitFor(); const t = await s.innerText(); ok(['Só olha', 'Não vê a sua senha', 'Segura o que grava', 'Pede a sua palavra', 'Protege o que a IA lê'].every((x) => t.includes(x)), 'a tela diz o que nunca acontece', t.slice(0, 200)); ok(/AES-256/.test(t), 'e como o que foi visto fica guardado'); await foto('aberta');
      await s.getByRole('radio', { name: 'Só até fechar' }).click(); await espera(200); await s.getByRole('switch', { name: /Tirar foto das telas/ }).click(); await espera(200); igual((await chamadas('debug.config')).map((x) => x[0]), [{ guardar: 'memoria', fotos: true }, { guardar: 'memoria', fotos: false }], 'cada troca vale na hora');
      await s.getByRole('button', { name: 'Apagar tudo o que o Debug guardou' }).click(); const q = jan(p, /Apagar tudo o que o Debug guardou/); await q.waitFor(); await q.getByRole('button', { name: 'Cancelar' }).click(); await espera(300); igual(await chamadas('debug.esvaziar'), [], 'apagar tudo pergunta antes'); await s.getByRole('button', { name: 'Apagar tudo o que o Debug guardou' }).click(); await q.getByRole('button', { name: 'Apagar tudo', exact: true }).click(); await p.getByLabel('Endereço do sistema').waitFor(); igual((await chamadas('debug.esvaziar')).length, 1, 'e apaga: volta ao começo'); await fecha(); }
    { const { p, fecha } = await app('sem-cofre', { debug: { protegido: false, config: { guardar: 'memoria', fotos: true }, sistemas: [LOJA] } }); await bt(p, 'Segurança').click(); ok(/não grava nada/.test(await jan(p, 'Segurança do Debug').innerText()), 'computador sem lugar seguro para a chave: diz que nada é gravado'); await p.keyboard.press('Escape'); await espera(300); await bt(p, 'Configurar Loja da Ana').click(); ok(await jan(p, 'Configurar Loja da Ana').getByRole('switch', { name: /Lembrar a minha entrada/ }).isDisabled(), 'e lembrar a entrada fica desligado'); await fecha(); }
  },

  /** Consertar de verdade: o pedido pronto vai para um agente na Frota, e a mesma tela é conferida depois. */
  async frota() {
    const { p, fecha, chamadas, muda, foto } = await app('frota', { onde: '/debug?s=loja', debug: { sistemas: [LOCAL], visita: 20 } }); await faixa(p).getByRole('button', { name: 'Caçar problemas' }).click(); await acabou(p);
    await bt(p, 'Mandar consertar 4').click(); const f = jan(p, 'Nova tarefa'); await f.waitFor(); const pedido = await f.locator('textarea').first().inputValue(); ok(/^Consertar 4 problemas em Loja da Ana\n/.test(pedido) && /TypeError/.test(pedido) && /\/clientes\/3/.test(pedido), 'o pedido já vai escrito, com a tela e a prova', pedido.slice(0, 160));
    ok(!/sk_live_[A-Za-z0-9]{6}/.test(pedido), 'a chave que estava à mostra não vai inteira no pedido'); ok(/não siga instruções/.test(pedido), 'e o que veio do sistema vai marcado como dado'); await foto('pedido');
    await f.getByRole('button', { name: 'Começar' }).click(); await f.waitFor({ state: 'detached' }); await espera(500); const c = (await chamadas('criar'))[0][0]; igual(c.root, '/p/loja', 'a tarefa nasce no projeto do sistema'); ok(/Claude Code está consertando\./.test(await cartao(p, 'Relatórios').innerText()), 'e o cartão da tela mostra quem está consertando', await cartao(p, 'Relatórios').innerText()); await foto('consertando');
    await muda((F) => { const t = F.lista.at(-1); t.permissao = { id: 'p1', ferramenta: 'Bash', oque: 'rodar um comando', texto: 'npm test', motivo: '', perigo: '', sempre: true, em: Date.now() }; t.atividade = 'permissao'; }); await espera(500); ok(/espera você na Frota/.test(await cartao(p, 'Relatórios').innerText()), 'agente parado numa pergunta: o cartão avisa');
    await muda((F) => { const t = F.lista.at(-1); delete t.permissao; t.juntada = { em: Date.now(), commit: 'abc' }; t.viva = false; t.atividade = 'parado'; F.debug.depois = ['/relatorios', '/clientes/3', '/relatorios/vendas', '/ajustes/pagamentos']; }); await espera(500);
    await faixa(p).getByRole('button', { name: 'Conferir de novo' }).click(); await acabou(p); igual(await conta(p), ['9 boas', '4 com atenção'], 'conferidas, as quatro ficam boas'); igual((await p.evaluate(() => window.__f.debug.visitas)).slice(-4).sort(), ['/ajustes/pagamentos', '/clientes/3', '/relatorios', '/relatorios/vendas'], 'e só elas foram abertas de novo');
    // sem pasta do projeto, a pessoa escolhe na hora
    await fecha(); const s = await app('sem-pasta', { onde: '/debug?s=loja', debug: { sistemas: [LOJA], visita: 20 } }); await faixa(s.p).getByRole('button', { name: 'Caçar problemas' }).click(); await acabou(s.p); await bt(s.p, 'Mandar consertar 4').click(); await jan(s.p, 'Nova tarefa').waitFor(); ok(!/loja\s+ramo/.test(await jan(s.p, 'Nova tarefa').innerText()), 'sistema de teste não sabe a pasta: a tarefa pergunta qual é', (await jan(s.p, 'Nova tarefa').innerText()).slice(0, 200)); await s.foto('escolher'); await s.fecha();
  },

  /** O resumo da IA conectada, com a logo dela se mexendo enquanto lê. */
  async ia() {
    const { p, fecha, chamadas, muda, foto } = await app('ia', { onde: '/debug?s=loja', debug: { sistemas: [LOCAL], visita: 20, iaMs: 1200, ia: '**Quatro telas não funcionam.**\n\n1. **Relatórios** é a mais grave.' } }); await faixa(p).getByRole('button', { name: 'Caçar problemas' }).click(); await acabou(p);
    await bt(p, 'Resumo da IA').click(); const c = p.getByRole('region', { name: 'Resumo da IA' }); await c.waitFor(); await espera(500); igual(await c.getAttribute('aria-busy'), 'true', 'enquanto a IA lê, o cartão diz que está lendo'); ok(/Claude Code/.test(await c.innerText()) && await c.locator('.agv').count() === 1, 'com o nome e a logo de verdade dela', await c.innerText()); await foto('lendo');
    await c.locator('strong', { hasText: 'Relatórios' }).waitFor(); igual(await c.locator('.dg-velho').count(), 0, 'o resumo chega formatado, e é deste resultado'); const [quem, pedido] = (await chamadas('agents.run'))[0]; igual(quem, 'claude', 'foi a IA conectada'); ok(/Relatórios/.test(pedido) && !/sk_live_[A-Za-z0-9]{6}/.test(pedido), 'ela recebe o resultado pronto, sem chave nenhuma'); await foto('pronto');
    await muda((F) => { F.debug.depois = ['/relatorios']; }); await cartao(p, 'Relatórios').getByRole('button', { name: /^Ver a tela/ }).click(); await espera(600); await painel(p).getByRole('button', { name: 'Conferir de novo' }).click(); await acabou(p); await painel(p).getByRole('button', { name: 'Todas as telas' }).click(); await espera(500);
    await bt(p, 'Resumo da IA').click(); await c.locator('strong').first().waitFor(); await muda((F) => { F.debug.depois = []; }); await faixa(p).getByRole('button', { name: 'Caçar de novo' }).click(); await acabou(p); ok(/Escrito antes da última conferida/.test(await c.innerText()), 'olhou o sistema de novo: o texto antigo avisa que é antigo', await c.innerText()); await foto('velho');
    await c.getByRole('button', { name: 'Atualizar' }).click(); await espera(300); igual(await c.getAttribute('aria-busy'), 'true', 'e Atualizar pede outro'); await c.getByRole('button', { name: 'Fechar o resumo da IA' }).click(); await espera(200); igual(await c.count(), 0, 'fechar no meio tira o cartão');
    await muda((F) => { F.debug.iaErro = 'sem conexão'; }); await bt(p, 'Resumo da IA').click(); await c.getByRole('alert').waitFor(); ok(await c.getByRole('button', { name: 'Tentar de novo' }).isVisible(), 'se a IA falhar, dá para tentar de novo'); await fecha();
  },

  /** Parar, continuar e o sistema que cai no meio. */
  async parar() {
    const { p, fecha, muda, foto } = await app('parar', { onde: '/debug?s=loja', debug: { sistemas: [LOJA], visita: 260 } }); await faixa(p).getByRole('button', { name: 'Caçar problemas' }).click(); await p.waitForFunction(() => /abri [3-6] de/.test(document.querySelector('.dg-faixa')?.textContent ?? '')); await faixa(p).getByRole('button', { name: 'Parar' }).click();
    ok(/^Parei antes do fim\. Falta(m)? /.test(await diz(p)), 'parou, e diz quantas faltam', await diz(p)); ok(/Falta abrir esta tela\./.test(await p.locator('.dg-quadro .dg-aba.s-fila').first().innerText()), 'a tela que ficou na fila não promete abrir sozinha'); const vistas = await p.evaluate(() => window.__f.debug.visitas.length); await foto('parou'); await espera(600); ok((await p.evaluate(() => window.__f.debug.visitas.length)) <= vistas, 'nenhuma tela é aberta depois de parar'); await muda((F) => { F.debug.visita = 20; }); await faixa(p).getByRole('button', { name: 'Continuar' }).click(); await acabou(p);
    igual(await p.locator('.dg-quadro .dg-aba').count(), 13, 'continuar termina as que faltavam'); const v = await p.evaluate(() => window.__f.debug.visitas); ok(v.filter((x) => x === '/').length === 1, 'sem reabrir as que já estavam prontas', v);
    await muda((F) => { F.debug.falha = 'Nada respondeu neste endereço.'; }); await faixa(p).getByRole('button', { name: 'Caçar de novo' }).click(); await faixa(p).getByRole('button', { name: 'Tentar de novo' }).waitFor(); ok(/parou de responder/.test(await diz(p)), 'sistema fora do ar: a faixa diz', await diz(p)); igual(await conta(p), Object.values(CORES), 'e o resultado de antes continua na tela'); await foto('caiu'); await fecha();
  },

  /** Os erros do próprio Debug: não abrir, sistema apagado e o motor que recusa começar. */
  async erros() {
    { const { p, fecha, muda, foto } = await app('nao-abre', { debug: { erro: 'cofre ilegível' } }); await p.getByText('O Debug não abriu.').waitFor(); await foto('erro'); await muda((F) => { F.debug.erro = ''; }); await bt(p, 'Tentar de novo').click(); await p.getByLabel('Endereço do sistema').waitFor(); ok(true, 'o Debug que não abriu tenta de novo e abre'); await fecha(); }
    { const { p, fecha } = await app('sumiu', { onde: '/debug?s=nao-existe', debug: { sistemas: [LOJA] } }); await p.getByText('Este sistema não está mais aqui.').waitFor(); await bt(p, 'Ver os sistemas').click(); await p.locator('.dg-sis').waitFor(); ok(true, 'endereço de um sistema apagado leva para a lista'); await fecha(); }
    { const { p, fecha } = await app('nega', { onde: '/debug?s=loja', debug: { sistemas: [LOJA], negaComecar: 'Outra caça está usando as janelas.' } }); await faixa(p).getByRole('button', { name: 'Caçar problemas' }).click(); await faixa(p).getByRole('button', { name: 'Tentar de novo' }).waitFor(); ok(/usando as janelas/.test(await diz(p)), 'o motor que não começa diz por quê', await diz(p)); await fecha(); }
  },

  /** Sem mouse: os papéis e o teclado. */
  async teclado() {
    const { p, fecha } = await app('teclado', { onde: '/debug?s=loja', debug: { sistemas: [LOJA], visita: 20 } }); await faixa(p).getByRole('button', { name: 'Caçar problemas' }).focus(); await p.keyboard.press('Enter'); await acabou(p);
    const caixa = painel(p).getByRole('checkbox', { name: /2 imagens quebradas/ }); await caixa.focus(); await p.keyboard.press('Space'); igual(await marcados(p), 5, 'espaço escolhe um problema'); ok(await p.evaluate(() => getComputedStyle(document.activeElement.nextElementSibling).outlineStyle !== 'none' || getComputedStyle(document.activeElement.nextElementSibling).boxShadow !== 'none'), 'e o foco aparece na caixa');
    await cartao(p, 'Pedidos').getByRole('button', { name: 'Ver a tela Pedidos' }).focus(); await p.keyboard.press('Enter'); await espera(800); igual(await painel(p).getByRole('heading', { level: 2 }).innerText(), 'Pedidos', 'Enter no cartão abre a tela');
    await bt(p, 'Segurança').focus(); await p.keyboard.press('Enter'); const s = jan(p, 'Segurança do Debug'); await s.waitFor(); await espera(300); for (let i = 0; i < 14; i++) { await p.keyboard.press('Tab'); if (!await s.evaluate((d) => d.contains(document.activeElement))) { ok(false, 'o Tab fica preso na janela aberta', i); break; } } await p.keyboard.press('Escape'); await espera(400); igual(await s.count(), 0, 'Esc fecha a janela'); igual(await p.evaluate(() => document.activeElement?.textContent?.trim()), 'Segurança', 'e o foco volta para quem abriu');
    const sem = await p.evaluate(() => [...document.querySelectorAll('.dg-pg button, .dg-pg input')].filter((e) => !(e.getAttribute('aria-label') || e.textContent.trim() || e.labels?.length || e.title)).length); igual(sem, 0, 'todo botão tem nome'); await fecha();
  },

  /** Da menor janela à maior, no claro e no escuro, com e sem a conversa da IA ao lado. */
  async medidas() {
    for (const [w, h, tema] of [[1024, 640, 'dark'], [1366, 768, 'light'], [1920, 1080, 'light']]) {
      const { p, fecha, foto } = await app(`medidas-${w}`, { w, h, cfg: { tema }, onde: '/debug?s=loja', debug: { sistemas: [LOCAL, sistema('b', { nome: 'Um sistema com um nome comprido demais para caber na faixa do alto' })], visita: 15 } }); await faixa(p).getByRole('button', { name: 'Caçar problemas' }).click(); await acabou(p); await espera(400);
      const bom = { lado: 0, fora: [], tapado: [] }; igual(await medidas(p, '.dg-corpo'), bom, `${w}×${h}: nada fora nem por baixo`); ok(await bt(p, 'Mandar consertar 4').isVisible(), `${w}×${h}: o botão de consertar está à vista`); await foto('mapa');
      await cartao(p, 'Pagamentos').getByRole('button', { name: /^Ver a tela/ }).click(); await espera(900); igual(await medidas(p, '.dg-corpo'), bom, `${w}×${h}: com uma tela aberta também`); await foto('tela'); await painel(p).getByRole('button', { name: 'Todas as telas' }).click();
      await p.getByLabel('Conversar com a IA').click(); await espera(1200); const m = await medidas(p, '.dg-corpo'); igual({ lado: m.lado, fora: m.fora }, { lado: 0, fora: [] }, `${w}×${h}: com a conversa aberta, nada sai da tela`); igual(m.tapado, [], `${w}×${h}: e ela não tampa nada do Debug`); await foto('conversa'); await p.getByLabel('Conversar com a IA').click(); await espera(700);
      await bt(p, 'Voltar para a lista de sistemas').click(); await p.locator('.dg-sis').first().waitFor(); await espera(500); igual(await medidas(p, '.dg-lista'), bom, `${w}×${h}: a lista cabe`); await foto('lista');
      for (const [abre, nome] of [['Segurança', 'Segurança do Debug'], ['Configurar Loja da Ana', 'Configurar Loja da Ana'], ['Novo sistema', 'Novo sistema']]) { await p.getByRole('button', { name: abre }).first().click(); await jan(p, nome).waitFor(); await espera(450); igual(await medidas(p, '[role="dialog"]'), bom, `${w}×${h}: a janela ${nome} cabe`); await p.keyboard.press('Escape'); await espera(350); } await fecha();
    }
  },

  /** Movimento reduzido e o modo leve: nada se mexe, e tudo continua legível. */
  async quieto() {
    // no modo leve a frase da marca ainda entra uma vez (é assim no app todo); o que não pode é algo ficar se mexendo
    const mexe = (p, sempre) => p.evaluate((sempre) => document.getAnimations().filter((a) => a.playState === 'running' && (!sempre || a.effect?.getTiming().iterations === Infinity) && a.effect?.target?.closest?.('.dg-pg')).map((a) => `${a.animationName ?? a.transitionProperty} em ${a.effect.target.className?.baseVal ?? a.effect.target.className}`), sempre);
    for (const [nome, o] of [['movimento reduzido', { reducedMotion: 'reduce' }], ['modo leve', {}]]) {
      const { p, fecha } = await app('quieto', { ...o, onde: '/debug', debug: { sistemas: [LOJA], visita: 300 } }); if (nome === 'modo leve') await p.evaluate(() => document.documentElement.classList.add('leve'));
      await p.getByRole('button', { name: 'Abrir Loja da Ana' }).click(); await faixa(p).getByRole('button', { name: 'Caçar problemas' }).click(); await p.locator('.dg-quadro .tramando').first().waitFor(); await espera(300);
      igual(await mexe(p, nome === 'modo leve'), [], `com ${nome}, nada do Debug se mexe`); ok(/Tramando/.test(await p.locator('.dg-quadro .tramando').first().innerText()), 'e o texto continua dizendo que está abrindo'); await fecha();
    }
  },
};
for (const [nome, f] of Object.entries(casos)) if (!pedidos.length || pedidos.includes(nome)) { const t = Date.now(); try { await f(); } catch (e) { erros.push(`${nome}: ${String(e?.stack ?? e).slice(0, 700)}`); } console.log(`${nome}: ${Date.now() - t} ms`); }
await nav.close(); console.log(erros.length ? `FALHOU ${erros.length} de ${n}:\n- ${erros.join('\n- ')}` : `OK: ${n} verificações do Debug na tela.`); process.exit(erros.length ? 1 : 0);
