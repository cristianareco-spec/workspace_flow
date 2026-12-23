// Um projeto da Frota por dentro (0.43), no app de verdade: pasta com git, agente trabalhando numa cópia, e o leitor lendo os
// arquivos do disco. O mapa se refaz sozinho quando o código muda, mostra a cópia do agente antes de ela entrar no projeto, e
// a tela nunca fica sabendo onde a cópia mora.
// Uso: npm run build && xvfb-run -a -s "-screen 0 1600x1000x24" node tests/por-dentro-app-0.43.mjs [topo|dentro] [pasta para fotos]
// Sem o caso, roda os dois ao mesmo tempo: `topo` é um projeto comum; `dentro`, um projeto que é uma pasta de um repositório maior.
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const CASOS = ['topo', 'dentro'], caso = CASOS.find((c) => process.argv.includes(c)), fotos = process.argv.slice(2).find((a) => !CASOS.includes(a));
if (!caso) {
  const um = (c) => new Promise((pronto) => { const f = spawn(process.execPath, [fileURLToPath(import.meta.url), c, ...(fotos ? [fotos] : [])], { stdio: ['ignore', 'pipe', 'inherit'] }); let s = ''; f.stdout.on('data', (x) => { s += x; }); f.on('close', (cod) => { console.log(`${c}: ${cod ? s : 'sem erros'}`); pronto(cod); }); });
  process.exit((await Promise.all(CASOS.map(um))).some(Boolean) ? 1 : 0);
}

const { abrirFrota, raiz: AQUI } = await import('./apoio/app-frota.mjs'), LOJA = path.join(AQUI, 'tests/apoio/loja');
if (fotos) fs.mkdirSync(fotos, { recursive: true });
const { app, page, proj, ud, g, ok, foto: tira, fechar, falhou } = await abrirFrota(fotos), foto = (n) => tira(`${caso}-${n}`);
const sub = caso === 'dentro' ? 'apps/web' : '', base = path.join(proj, sub), nome = sub ? 'web' : 'loja', dentro = (a) => path.join(base, a);
const igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: veio ${JSON.stringify(a)?.slice(0, 300)}`);
const ate = async (f, m, ms = 12000) => { const fim = Date.now() + ms; while (Date.now() < fim) { if (await f().catch(() => false)) return true; await page.waitForTimeout(60); } ok(false, `${m} (esperei ${ms / 1000} s)`); return false; };
const onde = () => page.evaluate(() => Object.fromEntries(new URLSearchParams(location.hash.split('?')[1] ?? '')));
const aba = (t) => page.getByRole('tab', { name: new RegExp(`^${t}`) }), linha = (t) => page.locator('.pd-mapa .pd-l', { hasText: t }).first(), ficha = page.locator('.pd-lado'), caixa = page.locator('.fr-comando textarea'), leu = page.locator('.tt-leu');
const nomes = () => page.locator('.pd-mapa .pd-nome').evaluateAll((l) => l.map((x) => x.textContent)), tem = async (re) => (await nomes()).some((x) => re.test(x));
/** O que o agente de mentira escreve: uma ordem por linha, com | no lugar de cada quebra. Ele já trabalha dentro da pasta do projeto, também num repositório maior. */
const ordem = (arquivo, texto) => { if (texto.includes('|')) throw new Error('o agente de mentira troca | por quebra de linha'); return `escrever ${arquivo} ${texto.trimEnd().replace(/\n/g, '|')}`; };
const deEx1 = (a) => fs.readFileSync(path.join(LOJA, 'ex1', a), 'utf8'), PIX = deEx1('src/checkout/Pix.tsx').replace('if (!pix || pix.pago) return;', 'if (!pix) return; if (pix.pago) return;');

try {
  /* ---------- a loja no disco ---------- */
  fs.rmSync(path.join(proj, 'preco.txt')); fs.rmSync(path.join(proj, 'package.json')); fs.cpSync(path.join(LOJA, 'base'), base, { recursive: true });
  if (sub) { fs.mkdirSync(path.join(proj, 'packages/util'), { recursive: true }); fs.writeFileSync(path.join(proj, 'packages/util/soma.ts'), 'export const soma = 1;\n'); }
  fs.writeFileSync(dentro('.env'), 'BANCO=postgres://loja:segredo-da-loja@localhost/loja\n'); fs.writeFileSync(path.join(proj, '.gitignore'), '.env\nnode_modules\n');
  g('add', '-A'); g('commit', '-qm', 'A loja'); await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, base);

  /* ---------- abrir o projeto e ver o mapa ---------- */
  await page.evaluate(() => { location.hash = '#/frota'; }); await page.getByRole('tab', { name: 'Workspace' }).click();
  await page.getByRole('button', { name: 'Trazer um projeto' }).click(); const trazer = page.locator('.pr'); await trazer.locator('.pr-jeitos [data-jeito="pasta"]').click(); await trazer.locator('[data-escolhido]').waitFor(); await trazer.getByRole('button', { name: 'Abrir na Frota' }).click();
  await page.locator('.dt-linhas b').waitFor(); await aba('Mapa').click(); await linha('Checkout').waitFor(); await ate(() => leu.getByText('Ao vivo').isVisible(), 'diz que está ao vivo'); await foto('1-mapa');
  igual([await tem(/^Entrar$/), await tem(/\/api\/pedidos$/), await tem(/^Pedido$/), await tem(/^Resend$/)], [true, true, true, true], 'telas, APIs, tabelas e serviços de fora, lidos do disco');
  igual(await page.locator('.tt-busca input').count(), 1, 'uma busca só'); ok(!/segredo-da-loja/.test(await page.content()), 'a senha do .env nunca chega à tela');

  /* ---------- mudou no disco: o mapa se refaz, e a pessoa fica onde está ---------- */
  await linha('Checkout').click(); await ficha.getByRole('heading', { name: /Checkout/ }).waitFor(); const antes = fs.readFileSync(dentro('src/checkout/Checkout.tsx'), 'utf8');
  fs.writeFileSync(dentro('src/checkout/Checkout.tsx'), antes.replace("const fechar = ", "const frete = () => chama('GET', '/api/frete');\n  const fechar = ").replace('<h1>', '<button onClick={frete}>Ver o frete</button>\n      <h1>'));
  fs.writeFileSync(dentro('server/index.ts'), fs.readFileSync(dentro('server/index.ts'), 'utf8').replace('app.listen', "app.get('/api/frete', (_req, res) => { res.json({ valor: 12 }); });\napp.listen"));
  const t0 = Date.now(); if (await ate(() => tem(/\/api\/frete/), 'a API nova aparece sozinha')) console.error(`${caso}: do disco ao mapa em ${Date.now() - t0} ms`); igual((await onde()).foco, 'tela:/checkout/:id', 'e a pessoa continua na mesma peça'); await foto('2-sozinho');
  g('checkout', '-q', '--', '.'); await ate(async () => !(await tem(/\/api\/frete/)), 'desfeito no disco, some do mapa'); await ate(() => leu.getByText('Ao vivo').isVisible(), 'e continua ao vivo');

  /* ---------- a prova abre o arquivo na linha ---------- */
  await ficha.locator('.pd-lugar').first().click(); const janela = page.locator('.jn'); await janela.locator('.cm-content', { hasText: 'chama(' }).waitFor(); ok(await janela.getByText('Checkout.tsx').count() > 0, 'a prova abre o arquivo dela'); await foto('3-prova'); await janela.getByRole('button', { name: 'Fechar janela' }).click(); await janela.waitFor({ state: 'detached' });

  /* ---------- pedir mudança aqui ---------- */
  await ficha.getByRole('button', { name: 'Pedir mudança aqui' }).click(); await ate(async () => /^\nOnde: tela Checkout .*Checkout\.tsx:\d+\)$/.test(await caixa.inputValue()), 'o pedido já diz onde, e a primeira linha é da pessoa'); ok(await page.locator('.fr-comando').getByRole('button', { name: 'Começar' }).isDisabled(), 'só o lugar, sem pedido: não há o que começar');
  const lugar = (await caixa.inputValue()).trim(); await caixa.pressSequentially('Pagamento por Pix'); ok((await caixa.inputValue()) === `Pagamento por Pix\n${lugar}`, 'o cursor espera na primeira linha');
  await caixa.fill(`Pagamento por Pix\n${lugar}\nler src/checkout/Checkout.tsx\n${ordem('src/checkout/Checkout.tsx', deEx1('src/checkout/Checkout.tsx'))}\nesperar 6000\n${ordem('src/checkout/Pix.tsx', PIX)}`);
  await page.locator('.fr-comando').getByRole('button', { name: 'Começar' }).click();
  // começou: a teia ou o próprio mapa, tanto faz; a pessoa volta ao mapa e o agente está em cima da peça
  await page.waitForTimeout(400); if ((await onde()).ver !== 'mapa') { await page.evaluate((b) => { location.hash = `#/frota?${new URLSearchParams({ dentro: `p:${b}`, ver: 'mapa' })}`; }, base); } await linha('Checkout').waitFor();
  await ate(() => linha('Checkout').locator('.pd-quem .vivo').isVisible(), 'o agente aparece em cima da tela em que mexe'); if (!(await onde()).foco) await linha('Checkout').click(); await ate(() => ficha.getByText('Mexendo aqui agora').isVisible(), 'e a ficha diz que é agora'); await foto('4-agente');
  ok(!fs.existsSync(dentro('src/checkout/Pix.tsx')) && !(await tem(/pagamentos\/pix/) && (await onde()).foco), 'o projeto continua como estava');

  /* ---------- a cópia do agente ---------- */
  await page.locator('.tt-lente > button').click(); igual(await page.locator('.tt-lente .tt-lente-t b').allInnerTexts(), [nome, 'Pagamento por Pix'], 'a tarefa tem o nome do que a pessoa pediu'); await page.getByRole('menuitemradio', { name: /Cópia do Claude Code/ }).click(); const id = (await onde()).lente; ok(!!id, 'o endereço guarda de quem é a cópia');
  await ate(() => tem(/pagamentos\/pix/), 'o mapa da cópia se refaz quando o agente cria o arquivo', 20000); await foto('5-copia');
  await aba('O que mudou').click(); await ficha.getByText(/2 arquivos mudaram/).waitFor(); await ate(async () => /entraram 2 ligações/.test(await ficha.innerText()), 'diz o que entrou no funcionamento'); const conta = await ficha.innerText(); ok(/agora chama\s+POST \/api\/pagamentos\/pix/.test(conta) && /agora chama\s+GET \/api\/pagamentos\/:id/.test(conta), `e o que cada tela passou a chamar: ${conta.slice(0, 300)}`); await foto('6-mudou');
  // o agente continua, e o que mudou também anda sozinho
  await ate(() => page.locator('.fr-comando').getByRole('button', { name: 'Pedir ajuste' }).isVisible(), 'a caixa fala com ele', 20000); await caixa.fill(ordem('src/checkout/Checkout.tsx', deEx1('src/checkout/Checkout.tsx').replace("const fechar = ", "const sair = () => chama('POST', '/api/sair');\n  const fechar = ").replace('<h1>', '<button onClick={sair}>Sair</button>\n      <h1>'))); await page.locator('.fr-comando').getByRole('button', { name: 'Pedir ajuste' }).click();
  await ate(async () => /entraram 3 ligações/.test(await ficha.innerText()), 'o ajuste aparece sozinho em "O que mudou"', 20000);

  /* ---------- a cópia é da Frota: a tela não sabe onde ela mora ---------- */
  // e a pessoa não deixa ler uma pasta que ela não abriu. Ela demora um pouco para responder: quem mais precisar da pasta espera a mesma pergunta
  await app.evaluate(({ dialog }) => { globalThis.__d.msgs.length = 0; globalThis.__d.resposta = 1; dialog.showMessageBox = async (_w, o) => { globalThis.__d.msgs.push(o); await new Promise((r) => setTimeout(r, 250)); return { response: globalThis.__d.resposta }; }; });
  const porta = await page.evaluate(async (t) => {
    const P = window.trama.proj, diz = (f) => f.then((v) => ({ v }), (e) => ({ erro: String(e.message) })), l = await diz(P.sistema(`frota:${t}`, 'origem'));
    return { texto: JSON.stringify(l), vigia: await diz(P.vigiar(`frota:${t}`)), outra: await diz(P.sistema('frota:nao-existe')), fora: (await Promise.all([diz(P.vigiar('/etc')), diz(P.sistema('/etc'))])).find((x) => !x.erro) ?? { erro: 'os dois' }, sobe: await diz(P.sistema(`frota:${t}/../..`)) };
  }, id);
  const pergunta = await app.evaluate(() => { globalThis.__d.resposta = 0; return globalThis.__d.msgs.map((m) => `${m.message} ${m.detail}`); }); igual(pergunta, ['Permitir que o trama leia e edite arquivos desta pasta? /etc'], 'pasta nova: o app pergunta antes, numa janela do sistema, e uma vez só');
  ok(porta.texto.includes('/api/pagamentos/pix') && !porta.texto.includes(ud) && !porta.texto.includes(proj), 'a leitura da cópia não traz o caminho dela'); ok(!porta.vigia.v, 'a cópia não entra no vigia'); ok([porta.outra, porta.fora, porta.sobe].every((x) => x.erro), `cópia que não existe, pasta que a pessoa não deixou e caminho torto são recusados: ${JSON.stringify([porta.outra, porta.fora, porta.sobe]).slice(0, 300)}`);

  /* ---------- a tarefa conta o que mudou no funcionamento ---------- */
  await ficha.getByRole('button', { name: 'Ver a tarefa' }).click(); const func = page.locator('.dt-func'); await func.waitFor(); await ate(async () => (await func.innerText()).split('agora chama').length === 4, 'o cartão da tarefa conta as mesmas três'); await foto('7-tarefa'); await func.getByRole('button', { name: 'Ver no mapa' }).click(); await ate(async () => (await onde()).lente === id, 'e leva ao mapa da cópia');

  /* ---------- entrou no projeto ---------- */
  await page.evaluate(({ t }) => { location.hash = `#/frota?${new URLSearchParams({ dentro: `t:${t}` })}`; }, { t: id }); await page.locator('.react-flow__node').getByRole('button', { name: 'Juntar' }).click(); await ate(async () => fs.existsSync(dentro('src/checkout/Pix.tsx')), 'o projeto recebeu o que ele fez');
  await page.evaluate((b) => { location.hash = `#/frota?${new URLSearchParams({ dentro: `p:${b}`, ver: 'mapa', foco: 'tela:/checkout/:id' })}`; }, base); await ate(() => tem(/pagamentos\/pix/), 'e o mapa do projeto já mostra as ligações novas');
  await aba('O que mudou').click(); await ate(async () => /entraram 3 ligações/.test(await ficha.innerText()), 'comparado com o ponto de antes do projeto, as mesmas três'); await foto('8-juntou'); igual(await page.locator('.tt-lente').count(), 0, 'sem cópia aberta, não há o que trocar');
  if (sub) ok(!(await page.content()).includes('packages/util'), 'o resto do repositório não entra no mapa');
} catch (e) { await falhou(e); }
await fechar();
