// A pergunta do trama na tela (0.42.1): o que era caixa do Windows ("Fechar sem salvar", "Descartar" da Frota) aparece
// no visual do app. Confere o que protege a pessoa (foco em Cancelar, Esc, clique fora, clique apressado, clique duplo)
// e o que se vê (título com marca, texto inteiro, claro e escuro, do menor ao maior tamanho de computador).
// Uso: npm run build && npx vite preview --port 4173 & node tests/pergunta-tela-0.42.mjs [pasta de fotos] [caso ...]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium, espera, abrirTela } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs');
const args = process.argv.slice(2), pasta = args[0]?.includes('/') ? args.shift() : ''; if (pasta) mkdirSync(pasta, { recursive: true });
let n = 0; const erros = [], ok = (c, t, x) => { n++; if (!c) { erros.push(t); console.log('FALHOU', t, x === undefined ? '' : JSON.stringify(x)); } };
const nav = await chromium.launch();
const TAREFA = (F) => { const em = Date.now() - 60000; F.lista = [F.tarefa('b', { titulo: 'Tela de login', atividade: 'parado', resposta: 'Pronto.', ...F.com([{ arquivo: 'src/login/Login.tsx', mais: 3, menos: 1, novo: false }]), passos: [{ n: 1, tipo: 'voce', alvo: '', em }, { n: 2, tipo: 'leu', alvo: 'src/total.ts', em: em + 1000, ok: true, fim: em + 1500 }, { n: 3, tipo: 'terminou', alvo: '', em: em + 3000, ok: true }] })]; };
const pg = (p) => p.locator('dialog.pg[open]');
/** O que a pergunta mostra e onde está: textos, foco, caixa e se algum texto ficou cortado. */
const ver = (p) => p.evaluate(() => {
  const d = document.querySelector('dialog.pg[open]'); if (!d) return null;
  const r = d.getBoundingClientRect(), cs = (e) => getComputedStyle(e), cortado = [...d.querySelectorAll('h2, .pg-det, .btn')].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > r.right + 0.5 || e.getBoundingClientRect().left < r.left - 0.5).map((e) => e.textContent.slice(0, 40));
  const bt = [...d.querySelectorAll('.pg-pe .btn')], cx = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; };
  return {
    titulo: d.querySelector('h2')?.textContent, detalhe: d.querySelector('.pg-det')?.textContent ?? '', botoes: bt.map((b) => b.textContent), foco: document.activeElement?.textContent ?? '', modal: d.matches(':modal'),
    marca: !!d.querySelector('.tit .tit-m svg'), tom: [...(d.querySelector('.tit')?.classList ?? [])].find((c) => c.startsWith('t-')), perigo: d.classList.contains('perigo'),
    caixa: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)], tela: [innerWidth, innerHeight], cortado, caixas: bt.map(cx),
    cores: { fundo: cs(d).backgroundColor, titulo: cs(d.querySelector('h2')).color, detalhe: d.querySelector('.pg-det') ? cs(d.querySelector('.pg-det')).color : '', sim: [cs(d.querySelector('.pg-sim')).backgroundColor, cs(d.querySelector('.pg-sim')).color] },
    anima: cs(d).animationName, rotulo: d.getAttribute('aria-labelledby') && document.getElementById(d.getAttribute('aria-labelledby'))?.textContent,
  };
});
const lum = (c) => { const [r, g, b] = c.match(/[\d.]+/g).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** Abre a tarefa por dentro, abre um arquivo numa janela e escreve nele: fechar agora perde texto. */
async function comTexto(op = {}) {
  const t = await abrirTela(nav, { montar: TAREFA, onde: '/frota?dentro=t:b', w: 1280, h: 800, ...op }), { p } = t, nativas = []; p.on('dialog', (d) => { nativas.push(d.message()); void d.dismiss(); });
  const jan = p.locator('.jn'), texto = jan.locator('.cm-content'); await p.locator('.dt-passo', { hasText: 'total.ts' }).click(); await texto.waitFor(); await texto.click(); await p.keyboard.type('// dez minutos de trabalho'); await espera(200);
  return { ...t, jan, texto, nativas, x: () => jan.getByRole('button', { name: 'Fechar janela' }).click() };
}

const CASOS = {
  /** Fechar com texto por salvar: a pergunta é do trama, protege o texto e só fecha com o sim. */
  async fechar() {
    const { p, jan, texto, nativas, x, erros: e, fecha } = await comTexto();
    await x(); await pg(p).waitFor(); const v = await ver(p);
    ok(!nativas.length, 'não abre a caixa do navegador', nativas); ok(v.modal, 'a pergunta fica por cima de tudo, e o resto da tela espera');
    ok(v.titulo === 'Fechar sem salvar as alterações?' && /total\.ts/.test(v.detalhe) && v.botoes.join() === 'Cancelar,Fechar sem salvar', 'diz o que se perde e em qual arquivo', v);
    ok(v.marca && v.tom === 't-erro' && v.perigo, 'o título tem a marca de perigo', v); ok(v.rotulo === v.titulo, 'quem usa leitor de tela ouve o título');
    ok(v.foco === 'Cancelar', 'o foco começa em Cancelar: Enter sem ler não perde nada', v.foco);
    ok(contraste(v.cores.sim[0], v.cores.sim[1]) >= 4.5, 'o botão vermelho dá para ler', v.cores.sim);
    if (pasta) { await espera(350); await p.screenshot({ path: `${pasta}/fechar-claro.png` }); }
    await espera(260); await p.keyboard.press('Enter'); await pg(p).waitFor({ state: 'detached' }); ok(await jan.count() === 1 && (await texto.innerText()).includes('dez minutos'), 'Enter (em Cancelar) mantém a janela e o texto');
    await x(); await pg(p).waitFor(); await espera(260); await p.keyboard.press('Escape'); await pg(p).waitFor({ state: 'detached' }); ok(await jan.count() === 1, 'Esc cancela');
    // a pergunta sai e o teclado volta para onde estava: Esc de novo pergunta de novo
    await espera(120); ok(await p.evaluate(() => document.activeElement?.getAttribute('aria-label')) === 'Fechar janela', 'depois de cancelar, o foco volta ao botão que perguntou', await p.evaluate(() => `${document.activeElement?.tagName}.${document.activeElement?.className}`));
    await p.keyboard.press('Escape'); await espera(300); ok(await pg(p).count() === 1, 'Esc na janela, logo depois de cancelar, pergunta de novo'); await p.keyboard.press('Escape'); await pg(p).waitFor({ state: 'detached' }).catch(() => {});
    // e de novo, só com o teclado: a tecla que abre a pergunta nunca responde por ela
    await espera(120); await p.keyboard.press('Escape'); await espera(300); ok(await pg(p).count() === 1 && await jan.count() === 1, 'Esc, Esc, Esc: a terceira pergunta também fica na tela'); await p.keyboard.press('Escape'); await pg(p).waitFor({ state: 'detached' }).catch(() => {}); ok(await jan.count() === 1 && (await texto.innerText()).includes('dez minutos'), 'e cancelar pelo teclado mantém a janela e o texto');
    await x(); await pg(p).waitFor(); await espera(260); await p.mouse.click(12, 12); await pg(p).waitFor({ state: 'detached' }); ok(await jan.count() === 1, 'clique fora cancela');
    // clique duplo de gente (o segundo clique chega uns 120 ms depois e cai no fundo): a pergunta fica para ser lida
    { const b = await jan.getByRole('button', { name: 'Fechar janela' }).boundingBox(), cx = b.x + b.width / 2, cy = b.y + b.height / 2; await p.mouse.click(cx, cy); await espera(120); await p.mouse.click(cx, cy); await espera(400); ok(await pg(p).count() === 1, 'o segundo clique de um clique duplo não fecha a pergunta'); await p.keyboard.press('Escape'); await pg(p).waitFor({ state: 'detached' }); }
    // Tab não sai da pergunta
    await x(); await pg(p).waitFor(); const focos = []; for (let i = 0; i < 4; i++) { await p.keyboard.press('Tab'); focos.push(await p.evaluate(() => (document.activeElement?.closest('dialog.pg') ? document.activeElement.textContent : 'FORA'))); }
    ok(focos.join() === 'Fechar sem salvar,Cancelar,Fechar sem salvar,Cancelar', 'Tab anda só entre os dois botões', focos); await p.keyboard.press('Shift+Tab'); ok(await p.evaluate(() => document.activeElement?.textContent) === 'Fechar sem salvar', 'e Shift+Tab volta'); await p.keyboard.press('Escape'); await pg(p).waitFor({ state: 'detached' }); ok(await jan.count() === 1, 'Esc vale na hora: cancelar nunca perde nada');
    // o clique que abriu a pergunta não responde por ela
    await x(); await pg(p).waitFor(); await p.evaluate(() => document.querySelector('dialog.pg[open] .pg-sim').click()); await espera(60); const ainda = await pg(p).count(), tem = await jan.count();
    ok(ainda === 1 && tem === 1, 'clique no primeiro instante não responde', { ainda, tem });
    await espera(260); await pg(p).locator('.pg-sim').click(); await pg(p).waitFor({ state: 'detached' }); await jan.waitFor({ state: 'detached', timeout: 4000 }).catch(() => {}); ok(await jan.count() === 0, 'com "Fechar sem salvar" a janela fecha');
    ok(!e.length, 'nenhum erro na página', e); await fecha();
  },
  /** Clique duplo no X abre uma pergunta só, e Esc repetido não deixa a pergunta presa. */
  async duplo() {
    const { p, jan, erros: e, fecha } = await comTexto(), b = await jan.getByRole('button', { name: 'Fechar janela' }).boundingBox();
    await p.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2); await pg(p).waitFor(); await espera(300); await p.keyboard.press('Escape'); await espera(500);
    ok(await p.locator('dialog.pg').count() === 0 && await jan.count() === 1, 'clique duplo no X: uma pergunta só', await p.locator('dialog.pg').count());
    // Esc duas vezes seguidas logo que abre: o navegador pode fechar por conta própria; a pergunta tem de sair da fila
    await jan.getByRole('button', { name: 'Fechar janela' }).click(); await pg(p).waitFor(); await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await espera(700); await p.keyboard.press('Escape'); await espera(400);
    ok(await p.locator('dialog.pg').count() === 0 && await jan.count() === 1, 'Esc repetido cancela e não deixa pergunta presa', await p.locator('dialog.pg').count());
    await jan.getByRole('button', { name: 'Fechar janela' }).click(); await pg(p).waitFor(); ok((await ver(p)).titulo === 'Fechar sem salvar as alterações?', 'e a pergunta volta a abrir normalmente depois'); await espera(260); await p.keyboard.press('Escape');
    ok(!e.length, 'nenhum erro na página', e); await fecha();
  },
  /** As perguntas da Frota (vindas do processo principal) aparecem na tela, na ordem, e a resposta volta para quem perguntou. */
  async frota() {
    const montar = (F) => { F.perguntaAoDescartar = true; F.lista = [F.tarefa('a', { titulo: 'Relatório de vendas', atividade: 'parado', resposta: 'Pronto.' })]; };
    const { p, chamadas, erros: e, fecha } = await abrirTela(nav, { montar, onde: 'quadro', w: 1280, h: 800 }), nativas = []; p.on('dialog', (d) => { nativas.push(d.message()); void d.dismiss(); });
    const cartao = p.locator('.fr-cartao', { hasText: 'Relatório de vendas' }), painel = p.locator('.fr-painel'); await cartao.click(); await painel.getByRole('button', { name: 'Descartar' }).click(); await pg(p).waitFor(); const v = await ver(p);
    ok(v.titulo === 'Descartar “Relatório de vendas”?' && /Não dá para desfazer/.test(v.detalhe) && v.botoes.join() === 'Cancelar,Descartar' && v.foco === 'Cancelar' && v.perigo && v.marca, 'Descartar pergunta no visual do trama, com o foco em Cancelar', v);
    ok(!nativas.length && !v.cortado.length, 'sem caixa do sistema e sem texto cortado', { nativas, c: v.cortado }); if (pasta) { await espera(350); await p.screenshot({ path: `${pasta}/descartar-claro.png` }); }
    await espera(260); await pg(p).locator('.pg-nao').click(); await pg(p).waitFor({ state: 'detached' }); await espera(300); ok(await cartao.count() === 1 && JSON.stringify(await chamadas('pergunta.resposta')) === '[[1,false]]', 'Cancelar mantém a tarefa e responde não', await chamadas('pergunta.resposta'));
    await painel.getByRole('button', { name: 'Descartar' }).click(); await pg(p).waitFor(); await espera(260); await pg(p).locator('.pg-sim').click(); await cartao.waitFor({ state: 'detached' }); ok(JSON.stringify((await chamadas('pergunta.resposta')).at(-1)) === '[2,true]', 'Descartar confirma e a tarefa sai', await chamadas('pergunta.resposta'));
    // duas perguntas e um aviso de uma vez: uma por vez, na ordem em que chegaram
    await p.evaluate(() => { const F = window.__f; void F.pergunta({ titulo: 'Juntar “Busca” ao projeto?', detalhe: '2 arquivos mudam em loja, no ramo main. Fica neste computador: nada é enviado para o GitHub.\n\nFica de fora dist, porque o Git deste projeto ignora.', botao: 'Juntar', icone: 'git-merge' }); void F.pergunta({ titulo: 'Criar o histórico deste projeto?', detalhe: '/home/ana/Projetos/uma-pasta-com-nome-bem-comprido-para-ver-a-quebra/loja-nova-de-verdade\n\nO trama cria o histórico de versões (Git) e grava a primeira versão.', botao: 'Criar histórico', icone: 'history' }); void F.pergunta({ titulo: 'A lista da Frota estava estragada', detalhe: 'O trabalho dos agentes não se perdeu.', botao: 'Entendi', aviso: true, perigo: true }); });
    await pg(p).waitFor(); let w = await ver(p); ok(w.titulo === 'Juntar “Busca” ao projeto?' && w.foco === 'Juntar' && !w.perigo && w.tom === 't-atencao' && await p.locator('dialog.pg').count() === 1, 'a primeira aparece sozinha, com o foco no botão que confirma', w);
    ok(await pg(p).locator('.pg-det').evaluate((el) => el.getBoundingClientRect().height > 60), 'o texto respeita as quebras de linha'); if (pasta) { await espera(350); await p.screenshot({ path: `${pasta}/juntar-claro.png` }); }
    await espera(260); await p.keyboard.press('Enter'); await p.locator('dialog.pg h2', { hasText: 'Criar o histórico' }).waitFor(); w = await ver(p); ok(!w.cortado.length && w.caixa[2] <= w.tela[0] && w.caixa[0] >= 0, 'caminho comprido quebra dentro da janela', w);
    await espera(260); await p.keyboard.press('Escape'); await p.locator('dialog.pg h2', { hasText: 'estragada' }).waitFor(); w = await ver(p); ok(w.botoes.join() === 'Entendi' && w.foco === 'Entendi' && !w.perigo && w.tom === 't-atencao', 'o aviso tem um botão só', w);
    await espera(260); await p.keyboard.press('Escape'); await pg(p).waitFor({ state: 'detached' }); const r = (await chamadas('pergunta.resposta')).slice(-3); ok(JSON.stringify(r) === '[[3,true],[4,false],[5,true]]', 'cada resposta volta para a pergunta certa', r);
    // o processo principal desistiu (foi para a caixa do sistema): a pergunta sai da tela
    await p.evaluate(() => { void window.__f.pergunta({ titulo: 'Juntar “Outra” ao projeto?', botao: 'Juntar' }); }); await pg(p).waitFor(); await p.evaluate(() => window.__f.fecharPergunta(6)); await pg(p).waitFor({ state: 'detached' }); ok((await chamadas('pergunta.resposta')).at(-1)?.[1] === false, 'pergunta retirada some e nunca vale como sim');
    ok(!e.length, 'nenhum erro na página', e); await fecha();
  },
  /** Claro e escuro, do menor ao maior tamanho de computador: cabe, não corta e dá para ler. */
  async visual() {
    const longa = { titulo: 'Descartar “Trocar o cálculo do frete para a tabela nova dos Correios e avisar no carrinho”?', detalhe: '12 arquivos mudados somem com a cópia. Some também o que o agente escreveu fora do Git: node_modules, dist, .env.local e mais 3. O projeto não muda. Não dá para desfazer.', botao: 'Descartar', perigo: true, icone: 'trash' };
    for (const tema of ['light', 'dark']) for (const [w, h] of [[1024, 640], [1280, 720], [1440, 900], [1920, 1080]]) {
      const { p, erros: e, fecha } = await abrirTela(nav, { montar: (F) => { F.lista = [F.tarefa('a')]; }, onde: 'quadro', w, h, cfg: { tema }, ...(pasta && w === 1280 ? { deviceScaleFactor: 2 } : {}) });
      await p.evaluate((q) => { void window.__f.pergunta(q); }, longa); await pg(p).waitFor(); await espera(350); const v = await ver(p), [x1, y1, x2, y2] = v.caixa;
      ok(x1 >= 16 && y1 >= 16 && x2 <= w - 16 && y2 <= h - 16, `${tema} ${w}×${h}: a pergunta cabe com folga`, v.caixa); ok(Math.abs((x1 + x2) / 2 - w / 2) < 2 && Math.abs((y1 + y2) / 2 - h / 2) < 2, `${tema} ${w}×${h}: fica no meio da tela`, v.caixa);
      ok(!v.cortado.length, `${tema} ${w}×${h}: nenhum texto cortado`, v.cortado); ok(v.caixas[0][2] <= v.caixas[1][0] && v.caixas[0][1] === v.caixas[1][1], `${tema} ${w}×${h}: os botões ficam lado a lado, sem encostar`, v.caixas);
      ok(contraste(v.cores.titulo, v.cores.fundo) >= 7 && contraste(v.cores.detalhe, v.cores.fundo) >= 4.5 && contraste(v.cores.sim[0], v.cores.sim[1]) >= 4.5, `${tema} ${w}×${h}: dá para ler (título, texto e botão)`, v.cores);
      if (pasta && w === 1280) await p.screenshot({ path: `${pasta}/descartar-longa-${tema === 'dark' ? 'escuro' : 'claro'}.png` });
      ok(!e.length, `${tema} ${w}×${h}: nenhum erro na página`, e); await fecha();
    }
  },
  /** Movimento desligado no sistema ou no modo leve: a pergunta aparece sem animação. */
  async quieto() {
    const montar = (F) => { F.lista = [F.tarefa('a')]; }, q = { titulo: 'Juntar “Busca” ao projeto?', botao: 'Juntar' };
    { const { p, fecha } = await abrirTela(nav, { montar, onde: 'quadro', w: 1280, h: 720 }); await p.evaluate((x) => { void window.__f.pergunta(x); }, q); await pg(p).waitFor(); ok((await ver(p)).anima === 'pg-abre', 'com movimento, a pergunta entra animada', (await ver(p)).anima); await fecha(); }
    { const { p, fecha } = await abrirTela(nav, { montar, onde: 'quadro', w: 1280, h: 720, reducedMotion: 'reduce' }); await p.evaluate((x) => { void window.__f.pergunta(x); }, q); await pg(p).waitFor(); ok((await ver(p)).anima === 'none', 'movimento desligado no sistema: sem animação', (await ver(p)).anima); await fecha(); }
    { const { p, fecha } = await abrirTela(nav, { montar, onde: 'quadro', w: 1280, h: 720 }); await p.evaluate((x) => { document.documentElement.classList.add('leve'); void window.__f.pergunta(x); }, q); await pg(p).waitFor(); ok((await ver(p)).anima === 'none', 'modo leve: sem animação', (await ver(p)).anima); await fecha(); }
  },
};
const quais = args.length ? args : Object.keys(CASOS);
for (const c of quais) { if (!CASOS[c]) { console.log('caso desconhecido:', c); process.exit(2); } try { await CASOS[c](); } catch (e) { erros.push(`${c}: ${e.message.split('\n')[0]}`); console.log('FALHOU', c, e.message.split('\n')[0]); } }
await nav.close();
console.log(erros.length ? `pergunta na tela: ${erros.length} de ${n} falharam` : `pergunta na tela: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
