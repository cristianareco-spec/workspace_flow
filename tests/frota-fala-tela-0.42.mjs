/**
 * Falar com o agente pela conversa da tarefa, o cartão que estica e a letra maior (0.42.1), na tela, com uma ponte de mentira.
 *   npm run build && npx vite preview --port 4173 &   →   node tests/frota-fala-tela-0.42.mjs [fila|erro|onde|gosto|letra|esticar|vivo|revisao] [pasta das fotos]
 */
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), { chromium, espera, abrirTela } = req('./apoio/ponte-tela.cjs'), { montarConversa } = req('./apoio/conversa-exemplo.cjs');
const [qual, pasta] = process.argv.slice(2), erros = [], nav = await chromium.launch(); let feitas = 0;
const ok = (v, o) => { feitas++; if (!v) erros.push(o); }, igual = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), `${o}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
const foto = async (p, n, alvo) => { if (pasta) { await espera(350); await (alvo ?? p).screenshot({ path: `${pasta}/${n}.png` }); } };
const ID = '0a1b2c3d';
/** O motor de mentira: o recado vira fala da conversa e o agente volta a trabalhar. */
const comMotor = (F) => {
  F.aoMandar = (t, texto) => { (F.conversas[t.id] ??= []).push({ em: Date.now(), de: 'voce', texto }); Object.assign(t, { viva: true, atividade: 'trabalhando', desde: Date.now(), ultimoSinal: Date.now(), falas: (t.falas ?? 0) + 1 }); delete t.resposta; t.passos = [{ n: 90, tipo: 'voce', alvo: '', em: Date.now() }]; setTimeout(F.emitir, 60); };
};
const montar = (F) => { (0, eval)('(' + F.cfgConversa + ')')(F); };
/** A cena de sempre: a conversa de exemplo, com o Codex trabalhando. `mais` roda depois, dentro da página. */
const cena = (mais = '') => new Function('F', `(${String(montarConversa)})(F); (${String(comMotor)})(F); ${mais}`);
const abre = async (p, nome = 'Busca de clientes') => { await p.locator('.fr-cartao .fr-titulo', { hasText: nome }).click(); await p.locator('.fr-painel').waitFor(); await espera(500); };
const fechaPainel = async (p) => { await p.locator('.fr-painel').getByRole('button', { name: 'Fechar', exact: true }).click(); await p.locator('.fr-painel').waitFor({ state: 'detached' }); };
const aba = (p, em = '.fr-painel') => p.locator(`${em} [role=tab][aria-selected=true]`).innerText().then((x) => x.trim());
const campo = (p, em = '.fr-painel') => p.locator(em).getByLabel('Escrever para o agente');
const esperando = (p) => p.locator('.fcv-fala.voce.espera .fcv-balao').allInnerTexts();
const guardada = (p) => p.evaluate((id) => (JSON.parse(localStorage.getItem('trama.frota.fila') ?? '{}')[id] ?? []).map((r) => r.texto), ID);
/** Espera até `f()` devolver verdade (até 4 s). */
const ate = async (f, ms = 4000) => { const fim = Date.now() + ms; for (;;) { const v = await f(); if (v || Date.now() > fim) return v; await espera(60); } };
void montar;

const casos = {
  /** Com o agente trabalhando, o recado espera numa fila e vai sozinho quando a vez acaba. */
  async fila() {
    const t = await abrirTela(nav, { montar: cena() }), { p } = t; await abre(p);
    igual(await p.locator('.fr-painel [role=tab]').allInnerTexts().then((l) => l.map((x) => x.trim())), ['Conversa', 'Resumo', 'Mudanças (2)', 'Terminal'], 'as partes da tarefa, com a conversa na frente');
    igual(await aba(p), 'Conversa', 'com o agente trabalhando, abre na conversa');
    const c = campo(p), form = p.locator('.fcv-compor');
    igual(await form.getAttribute('data-onde'), 'fila', 'trabalhando: o recado vai para a fila');
    ok(await c.isEnabled(), 'dá para escrever enquanto ele trabalha'); igual(await c.getAttribute('placeholder'), 'Escreva o próximo recado…', 'o campo diz o que é');
    igual(await p.locator('.fcv-compor-nota').innerText(), 'Vai quando o Codex terminar a vez.', 'a nota diz quando o recado vai');
    ok(await form.getByRole('button', { name: 'Pôr na fila' }).isDisabled(), 'sem texto, o botão espera');
    ok(await p.locator('.fr-rodape .fr-ajuste').count() === 0, 'na conversa, o rodapé não repete o campo');
    // Enter põe na fila; Shift+Enter quebra a linha
    await c.fill('Depois disso, mostre quantos clientes apareceram.'); await c.press('Shift+Enter'); await c.pressSequentially('Em cima da lista.'); await c.press('Enter'); await espera(250);
    igual(await esperando(p), ['Depois disso, mostre quantos clientes apareceram.\nEm cima da lista.'], 'o recado aparece na conversa, esperando');
    igual(await c.inputValue(), '', 'o campo esvazia'); igual(await t.chamadas('mandar'), [], 'nada vai para o agente enquanto ele trabalha');
    igual(await p.locator('.fcv-fala.voce.espera time').innerText(), 'na fila', 'o balão diz que está na fila');
    await c.fill('E deixe o campo maior.'); await form.getByRole('button', { name: 'Pôr na fila' }).click(); await espera(250);
    igual((await esperando(p)).length, 2, 'dois recados na fila'); igual(await guardada(p), ['Depois disso, mostre quantos clientes apareceram.\nEm cima da lista.', 'E deixe o campo maior.'], 'a fila fica guardada no computador');
    igual(await p.locator('.fcv-sr').innerText(), '2 recados na fila para o Codex.', 'quem não vê a tela ouve quantos esperam');
    // os balões da fila vêm depois da vez do agente, que continua na tela
    const ordem = await p.locator('.fcv > ol > li').evaluateAll((l) => l.map((x) => (x.classList.contains('viva') ? 'vez' : x.classList.contains('espera') ? 'fila' : '')).filter(Boolean));
    igual(ordem, ['vez', 'fila', 'fila'], 'a fila fica embaixo da vez do agente'); await foto(p, 'fila');
    // tirar um recado
    await p.getByRole('button', { name: 'Tirar da fila: E deixe o campo maior.' }).click(); await espera(200);
    igual((await esperando(p)).length, 1, 'tirou um'); igual((await guardada(p)).length, 1, 'e saiu do que está guardado');
    ok(await p.getByRole('button', { name: 'Mandar agora' }).count() === 0, 'com ele trabalhando, não há como mandar agora');
    // a fila tem limite
    for (const x of ['dois', 'três', 'quatro', 'cinco']) { await c.fill(x); await c.press('Enter'); await espera(120); }
    igual((await esperando(p)).length, 5, 'cabem cinco'); await c.fill('seis'); await espera(150);
    ok(await form.getByRole('button', { name: 'Pôr na fila' }).isDisabled(), 'cheia: o botão espera'); igual(await p.locator('.fcv-compor-nota').innerText(), 'A fila está cheia (5 recados).', 'e a nota diz por quê');
    await c.press('Enter'); await espera(200); igual((await esperando(p)).length, 5, 'o sexto não entra'); igual(await c.inputValue(), 'seis', 'e o texto fica no campo');
    for (const x of ['dois', 'três', 'quatro', 'cinco']) await p.getByRole('button', { name: `Tirar da fila: ${x}`, exact: true }).click();
    await c.fill(''); await espera(200); igual((await esperando(p)).length, 1, 'de volta a um recado');
    // recarregar a tela não perde a fila
    await p.reload(); await p.locator('.sb-item').first().waitFor(); await espera(400); await p.locator('.sb-item', { hasText: 'Frota' }).click(); await abre(p);
    igual((await esperando(p)).length, 1, 'a fila volta depois de recarregar');
    await campo(p).fill('E deixe o campo maior.'); await campo(p).press('Enter'); await espera(200);
    // a vez acaba bem: a fila vai inteira, numa mensagem só
    await t.muda((F) => { Object.assign(F.lista[0], { atividade: 'parado', resposta: 'Pronto. A busca está na lista.', turnos: 1 }); });
    ok(await ate(async () => (await t.chamadas('mandar')).length === 1), 'a vez acabou: a fila vai sozinha');
    igual(await t.chamadas('mandar'), [[ID, 'Depois disso, mostre quantos clientes apareceram.\nEm cima da lista.\n\nE deixe o campo maior.']], 'vai tudo junto, na ordem em que foi escrito');
    ok(await ate(async () => (await guardada(p)).length === 0), 'entregue: a fila esvazia'); await espera(500);
    igual(await esperando(p), [], 'nenhum balão esperando');
    const meus = await p.locator('.fcv-fala.voce .fcv-balao').allInnerTexts();
    igual(meus.filter((x) => x.includes('E deixe o campo maior.')).length, 1, 'o recado entregue aparece uma vez só na conversa');
    ok(await p.locator('.fcv-fala.viva').count() === 1, 'e o agente voltou a trabalhar'); igual(await p.locator('.fcv-compor').getAttribute('data-onde'), 'fila', 'o próximo recado espera de novo');
    await foto(p, 'entregue'); erros.push(...t.erros); await t.fecha();
  },
  /** Com o agente parado, o recado vai na hora; dá para passar a tarefa a outro agente; o que o motor recusa fica na tela. */
  async erro() {
    const parado = `Object.assign(F.lista[0], { atividade: 'parado', resposta: 'Pronto. A busca está na lista.', turnos: 1 });`;
    {
      const t = await abrirTela(nav, { montar: cena(parado) }), { p } = t; await abre(p);
      igual(await aba(p), 'Resumo', 'pronta para revisar: abre no resumo, onde estão as decisões');
      ok(await p.locator('.fr-rodape .fr-ajuste').count() === 1, 'fora da conversa, o rodapé mantém o campo de ajuste');
      await p.getByRole('tab', { name: 'Conversa' }).click(); await espera(400);
      const form = p.locator('.fcv-compor'), c = campo(p); igual(await form.getAttribute('data-onde'), 'agora', 'parado: o recado vai na hora');
      igual(await c.getAttribute('placeholder'), 'Escreva para o Codex…', 'o campo diz para quem'); ok(await form.getByRole('button', { name: 'Enviar' }).isDisabled(), 'sem texto, não envia');
      ok(await form.getByRole('button', { name: 'Quem continua a tarefa' }).count() === 1 || await form.locator('.fr-quem').count() === 1, 'dá para escolher quem continua');
      await c.fill('Mostre o total em cima da lista.'); await foto(p, 'parado'); await c.press('Enter');
      ok(await ate(async () => (await t.chamadas('mandar')).length === 1), 'vai direto para o agente'); igual(await t.chamadas('mandar'), [[ID, 'Mostre o total em cima da lista.']], 'com o texto escrito');
      await espera(600); igual(await c.inputValue(), '', 'o campo esvazia'); igual(await esperando(p), [], 'nada fica esperando');
      igual((await p.locator('.fcv-fala.voce .fcv-balao').allInnerTexts()).filter((x) => x === 'Mostre o total em cima da lista.').length, 1, 'o recado aparece uma vez na conversa');
      erros.push(...t.erros); await t.fecha();
    }
    {
      // o motor recusa: o recado fica na fila, com o motivo, e dá para mandar de novo
      const t = await abrirTela(nav, { montar: cena(parado + ` F.mandarErro = 'O agente não respondeu a tempo.';`) }), { p } = t; await abre(p); await p.getByRole('tab', { name: 'Conversa' }).click(); await espera(400);
      const c = campo(p); await c.fill('Mostre o total.'); await c.press('Enter');
      ok(await ate(async () => (await p.locator('.fcv-fala.voce.ruim [role=alert]').count()) === 1), 'recusado: o motivo aparece no recado');
      ok((await p.locator('.fcv-fala.voce.ruim [role=alert]').innerText()).includes('O agente não respondeu a tempo.'), 'com a frase do motor'); igual(await esperando(p), ['Mostre o total.'], 'o recado não se perde'); igual(await guardada(p), ['Mostre o total.'], 'nem do que está guardado');
      await foto(p, 'recusado');
      await p.evaluate(() => { window.__f.mandarErro = ''; }); await p.getByRole('button', { name: 'Mandar agora' }).click();
      ok(await ate(async () => (await t.chamadas('mandar')).length === 2), '"Mandar agora" tenta de novo'); ok(await ate(async () => (await guardada(p)).length === 0), 'e agora foi');
      erros.push(...t.erros); await t.fecha();
    }
    {
      // passar a tarefa: quem assume leva o que estava na fila e o que a pessoa escreveu
      const t = await abrirTela(nav, { montar: cena(parado), ls: { 'trama.frota.fila': JSON.stringify({ [ID]: [{ n: 1, texto: 'Recado que esperava.', em: 1 }] }) } }), { p } = t; await abre(p); await p.getByRole('tab', { name: 'Conversa' }).click(); await espera(400);
      igual(await esperando(p), ['Recado que esperava.'], 'a fila guardada aparece ao abrir'); ok(await p.getByRole('button', { name: 'Mandar agora' }).count() === 1, 'parado e com fila: dá para mandar agora');
      igual(await t.chamadas('mandar'), [], 'o que ficou de antes não vai sozinho ao abrir o app');
      const form = p.locator('.fcv-compor'); await form.locator('.fr-quem button, button.fr-quem, .sel-btn').first().click(); await p.getByRole('option', { name: /Claude Code/ }).click(); await espera(250);
      ok(await form.getByRole('button', { name: 'Passar tarefa' }).count() === 1, 'outro agente escolhido: o botão vira Passar tarefa');
      await campo(p).fill('Termine pelo total.'); await form.getByRole('button', { name: 'Passar tarefa' }).click();
      ok(await ate(async () => (await t.chamadas('passar')).length === 1), 'passa a tarefa'); igual(await t.chamadas('passar'), [[ID, 'claude', 'Recado que esperava.\n\nTermine pelo total.']], 'quem assume lê a fila e o recado novo');
      ok(await ate(async () => (await guardada(p)).length === 0), 'e a fila esvazia'); igual(await t.chamadas('mandar'), [], 'nada foi para o agente antigo');
      erros.push(...t.erros); await t.fecha();
    }
    {
      // a entrega sozinha falhou: a pessoa é avisada, e o recado continua na fila
      const t = await abrirTela(nav, { montar: cena(`F.mandarErro = 'O agente fechou antes de ler.';`), ls: { 'trama.frota.fila': JSON.stringify({ [ID]: [{ n: 1, texto: 'Recado que esperava.', em: 1 }] }) } }), { p } = t; await abre(p);
      await t.muda((F) => { Object.assign(F.lista[0], { atividade: 'parado', resposta: 'Pronto.', turnos: 1 }); });
      ok(await ate(async () => (await t.chamadas('mandar')).length === 1), 'a vez acabou: tenta entregar'); ok(await ate(async () => (await p.locator('.fcv-fala.voce.ruim').count()) === 1), 'não deu: o recado fica marcado');
      ok(await ate(async () => (await p.locator('body').innerText()).includes('O recado da fila não foi entregue.')), 'e a pessoa é avisada'); igual(await guardada(p), ['Recado que esperava.'], 'o recado continua guardado');
      erros.push(...t.erros); await t.fecha();
    }
  },
  /** Cada situação da tarefa tem o seu campo: terminal, permissão, parou no meio, juntada. */
  async onde() {
    const com = (x) => cena(`Object.assign(F.lista[0], ${JSON.stringify(x)});`);
    {
      // o programa espera uma resposta no terminal
      const t = await abrirTela(nav, { montar: com({ atividade: 'pergunta' }) }), { p } = t; await abre(p);
      igual(await aba(p), 'Terminal', 'pergunta do programa: abre no terminal'); await p.getByRole('tab', { name: 'Conversa' }).click(); await espera(400);
      igual(await p.locator('.fcv-compor').getAttribute('data-onde'), 'terminal', 'a conversa manda para o terminal'); ok(await campo(p).isDisabled(), 'o campo espera');
      igual(await p.locator('.fcv-compor-nota').innerText(), 'O Codex espera uma resposta no terminal.', 'a nota diz por quê'); ok(await p.locator('.fcv-fala.viva').count() === 0, 'esperando a resposta no terminal, o ícone não dança'); await foto(p, 'terminal');
      await p.locator('.fcv-compor').getByRole('button', { name: 'Abrir o terminal' }).click(); await espera(300); igual(await aba(p), 'Terminal', 'o botão leva ao terminal');
      igual(await p.evaluate(() => localStorage.getItem('trama.frota.acompanhar')), 'conversa', 'ir ao terminal para responder não muda o jeito de acompanhar');
      erros.push(...t.erros); await t.fecha();
    }
    {
      // pede permissão: a decisão aparece na vez do agente, e o recado espera
      const t = await abrirTela(nav, { montar: cena(`Object.assign(F.lista[0], { atividade: 'permissao', antes: 'trabalhando', permissao: F.pedido('p1', 'npm install') });`) }), { p } = t; await abre(p);
      igual(await aba(p), 'Resumo', 'pede permissão: abre no resumo, onde está a decisão'); await p.getByRole('tab', { name: 'Conversa' }).click(); await espera(400);
      ok(await p.locator('.fcv-pede').count() === 1, 'o pedido de permissão aparece na conversa'); ok(await p.locator('.fcv-fala.agente.viva').count() === 0, 'esperando a pessoa, o ícone não dança');
      igual(await p.locator('.fcv-compor').getAttribute('data-onde'), 'fila', 'o recado espera a vez'); await foto(p, 'permissao');
      erros.push(...t.erros); await t.fecha();
    }
    {
      // parou no meio: o recado reabre o agente
      const t = await abrirTela(nav, { montar: com({ viva: false, atividade: 'parado', turnos: 0 }) }), { p } = t; await abre(p);
      const sit = (await p.locator('.fr-ph-i').innerText()).split('\n')[0].trim(); await p.getByRole('tab', { name: 'Conversa' }).click(); await espera(400);
      igual(await p.locator('.fcv-compor').getAttribute('data-onde'), 'agora', `${sit}: dá para escrever`); ok(await p.locator('.fcv-fala.viva').count() === 0, 'ninguém trabalhando: nenhum ícone se mexe');
      await campo(p).fill('Continue de onde parou.'); await campo(p).press('Enter'); ok(await ate(async () => (await t.chamadas('mandar')).length === 1), 'o recado vai, e o motor reabre o agente');
      ok(await ate(async () => (await p.locator('.fcv-fala.viva').count()) === 1), 'e ele volta a trabalhar na conversa'); await foto(p, 'reabriu');
      erros.push(...t.erros); await t.fecha();
    }
    {
      // juntada: não há mais com quem falar
      const t = await abrirTela(nav, { montar: com({ viva: false, atividade: 'parado', juntada: { em: Date.now(), commit: 'abc' } }) }), { p } = t;
      await abre(p);
      { igual(await p.locator('.fr-painel [role=tab]').allInnerTexts().then((l) => l.map((x) => x.trim())), ['Conversa', 'Resumo', 'Mudanças (2)'], 'juntada: sem terminal'); await p.getByRole('tab', { name: 'Conversa' }).click(); await espera(400); ok(await p.locator('.fcv-compor').count() === 0, 'juntada: sem campo de recado'); ok(await p.locator('.fcv li').count() > 0, 'a conversa continua lá para ler'); await foto(p, 'juntada'); }
      erros.push(...t.erros); await t.fecha();
    }
    {
      // no site (sem app), a conversa do exemplo diz que é no app para computador
      const t = await abrirTela(nav, { onde: 'quadro' }), { p } = t, l = p.locator('.fr-cartao:not(.fr-proposta) .fr-titulo'); await l.first().waitFor(); await l.first().click(); await p.locator('.fr-painel').waitFor(); await p.getByRole('tab', { name: 'Conversa' }).click(); await espera(400);
      if (await p.locator('.fcv-compor').count()) { igual(await p.locator('.fcv-compor').getAttribute('data-onde'), 'exemplo', 'no site: é exemplo'); ok(await campo(p).isDisabled(), 'no site: o campo não escreve'); igual(await p.locator('.fcv-compor-nota').innerText(), 'No app para computador, você conversa com o agente por aqui.', 'e diz onde funciona'); await foto(p, 'site'); }
      else ok(await p.locator('.fcv li').count() > 0, 'no site: a conversa aparece');
      erros.push(...t.erros); await t.fecha();
    }
  },
  /** Por onde a pessoa acompanha (conversa ou terminal) fica guardado. */
  async gosto() {
    const t = await abrirTela(nav, { montar: cena(`F.lista[1] = F.tarefa('b', { titulo: 'Outra', agente: 'claude' }); F.lista.push(F.tarefa('c', { titulo: 'Para revisar', agente: 'claude', atividade: 'parado', resposta: 'Feito.', turnos: 1 }));`) }), { p } = t;
    const gosto = () => p.evaluate(() => localStorage.getItem('trama.frota.acompanhar'));
    await abre(p); igual(await aba(p), 'Conversa', 'de saída, a conversa'); igual(await gosto(), null, 'nada guardado antes de a pessoa escolher');
    await p.getByRole('tab', { name: 'Resumo' }).click(); await espera(200); igual(await gosto(), null, 'passar pelo resumo não é escolher');
    await p.getByRole('tab', { name: 'Terminal' }).click(); await espera(300); igual(await gosto(), 'terminal', 'escolheu o terminal: fica guardado'); await fechaPainel(p);
    await abre(p, 'Outra'); igual(await aba(p), 'Terminal', 'a próxima tarefa abre no terminal'); await fechaPainel(p);
    await abre(p, 'Para revisar'); igual(await aba(p), 'Resumo', 'para revisar, o resumo vem primeiro de qualquer jeito'); await fechaPainel(p);
    await p.reload(); await p.locator('.sb-item').first().waitFor(); await espera(400); await p.locator('.sb-item', { hasText: 'Frota' }).click(); await abre(p, 'Outra');
    igual(await aba(p), 'Terminal', 'a escolha vale depois de recarregar'); await p.getByRole('tab', { name: 'Conversa' }).click(); await espera(300); igual(await gosto(), 'conversa', 'voltou para a conversa: guardado'); await fechaPainel(p);
    await abre(p); igual(await aba(p), 'Conversa', 'e a próxima abre na conversa');
    erros.push(...t.erros); await t.fecha();
  },
  /** A letra dos cartões de tarefa tem três tamanhos. */
  async letra() {
    const t = await abrirTela(nav, { montar: cena() }), { p } = t; await abre(p);
    const px = (sel) => p.locator(sel).first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize)), grupo = p.locator('.fr-painel .fr-letra');
    igual(await grupo.getAttribute('aria-label'), 'Tamanho da letra', 'o controle tem nome'); igual(await grupo.locator('button').evaluateAll((l) => l.map((b) => [b.getAttribute('aria-label'), b.getAttribute('aria-pressed')])), [['Letra normal', 'true'], ['Letra maior', 'false'], ['Letra grande', 'false']], 'três tamanhos, o normal marcado');
    const base = { balao: await px('.fcv-balao'), passo: await px('.fcv-fez li'), campo: await px('.fcv-compor textarea') }; igual(base, { balao: 14, passo: 12.5, campo: 13.5 }, 'tamanho de sempre');
    for (const [nome, vezes, attr] of [['Letra maior', 1.12, 'maior'], ['Letra grande', 1.25, 'grande']]) {
      await grupo.getByRole('button', { name: nome }).click(); await espera(200);
      igual(await p.evaluate(() => document.documentElement.dataset.frLetra), attr, `${nome}: marcado na página`); igual(await p.evaluate(() => localStorage.getItem('trama.frota.letra')), attr, `${nome}: guardado`);
      for (const [k, sel] of [['balao', '.fcv-balao'], ['passo', '.fcv-fez li'], ['campo', '.fcv-compor textarea']]) ok(Math.abs(await px(sel) - base[k] * vezes) < 0.06, `${nome}: ${k} com ${await px(sel)} px`);
      igual(await grupo.getByRole('button', { name: nome }).getAttribute('aria-pressed'), 'true', `${nome}: o botão fica marcado`);
    }
    ok(await p.locator('.fr-painel .fcv').evaluate((e) => e.scrollHeight - e.scrollTop - e.clientHeight) < 4, 'letra grande: quem estava no fim da conversa continua no fim');
    await foto(p, 'letra-grande');
    // nada sai do painel com a letra grande
    igual(await p.locator('.fr-painel').evaluate((e) => [...e.querySelectorAll('.fcv-balao, .fcv-fez li, .fcv-compor')].filter((x) => x.getBoundingClientRect().right > e.getBoundingClientRect().right + 1).length), 0, 'letra grande: nada vaza do painel');
    // o resumo e as mudanças acompanham
    await p.getByRole('tab', { name: 'Resumo' }).click(); await espera(300); ok(Math.abs(await px('.fr-pedido') - 17.5) < 0.06, `resumo: pedido com ${await px('.fr-pedido')} px`);
    // o terminal recebe a letra maior
    await p.getByRole('tab', { name: 'Terminal' }).click(); await p.locator('.fr-painel .xterm').waitFor(); await espera(600);
    const term = () => p.locator('.fr-painel .xterm-rows').first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize)).catch(() => 0), grande = await term();
    await grupo.getByRole('button', { name: 'Letra normal' }).click(); await espera(600); const normal = await term();
    ok(grande === 0 || grande > normal, `terminal: letra grande ${grande} px, normal ${normal} px`);
    igual(await p.evaluate(() => [document.documentElement.dataset.frLetra ?? null, localStorage.getItem('trama.frota.letra')]), [null, 'normal'], 'normal: tira a marca da página e guarda a escolha');
    await grupo.getByRole('button', { name: 'Letra maior' }).click(); await p.reload(); await p.locator('.sb-item').first().waitFor(); await espera(300);
    igual(await p.evaluate(() => document.documentElement.dataset.frLetra), 'maior', 'a letra escolhida vale depois de recarregar');
    erros.push(...t.erros); await t.fecha();
  },
  /** O cartão aberto no Workspace estica pelo canto, com o mouse e com as setas. */
  async esticar() {
    for (const [w, h] of [[1440, 900], [1024, 640]]) {
      const t = await abrirTela(nav, { montar: cena(), onde: 'workspace', w, h }), { p } = t, n = `${w}x${h}`;
      await p.locator('.tt-tarefa .fr-titulo', { hasText: 'Busca de clientes' }).first().click(); await p.locator('.tt-aberto').waitFor(); await espera(1300);
      const zoom = () => p.locator('.react-flow__viewport').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a), caixa = () => p.locator('.tt-aberto').boundingBox();
      const tam = async () => { const c = await caixa(), z = await zoom(); return [Math.round(c.width / z), Math.round(c.height / z)]; }, guardado = () => p.evaluate(() => JSON.parse(localStorage.getItem('trama.frota.aberto') ?? '{}'));
      igual(await tam(), [500, 520], `${n}: tamanho de sempre`); igual(await aba(p, '.tt-aberto'), 'Conversa', `${n}: abre na conversa`);
      const palco = await p.locator('.react-flow').boundingBox(), c0 = await caixa(), barra = await p.locator('.fr-comando').boundingBox();
      ok(c0.x >= palco.x && c0.x + c0.width <= palco.x + palco.width + 1 && c0.y >= palco.y && c0.y + c0.height <= barra.y + 1, `${n}: o cartão aberto cabe inteiro na vista, acima da barra (${JSON.stringify(c0)})`);
      const canto = p.locator('.tt-aberto .tt-canto'); ok((await canto.getAttribute('aria-label')).startsWith('Esticar o cartão. Agora com 500 por 520.'), `${n}: o canto diz o tamanho`);
      // o canto não cobre os botões do rodapé
      const cb = await canto.boundingBox(), parar = await p.locator('.tt-aberto .fr-rodape button').last().boundingBox(); ok(cb.x >= parar.x + parar.width - 1 || cb.y >= parar.y + parar.height - 1, `${n}: o canto não cobre o botão do rodapé`);
      const vizinho = async () => (await p.locator('.react-flow__node-arquivo').first().boundingBox()).x, v0 = await vizinho(), z = await zoom();
      // com o mouse: 120 px de tela para o lado, 60 para baixo
      await p.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2); await p.mouse.down(); await p.mouse.move(cb.x + cb.width / 2 + 60, cb.y + cb.height / 2 + 30, { steps: 4 }); await p.mouse.move(cb.x + cb.width / 2 + 120, cb.y + cb.height / 2 + 60, { steps: 4 });
      ok(await p.locator('.tt-estica[data-esticando]').count() === 1, `${n}: durante o arrasto o cartão fica marcado`); igual(await guardado(), {}, `${n}: só guarda ao soltar`);
      const meio = await tam(); ok(Math.abs(meio[0] - (500 + Math.round(120 / z))) <= 2 && Math.abs(meio[1] - (520 + Math.round(60 / z))) <= 2, `${n}: acompanha o mouse (${meio}, zoom ${z})`);
      if (w === 1440) await foto(p, 'esticando'); await p.mouse.up(); await espera(900);
      const depois = await tam(); igual(depois, meio, `${n}: ao soltar, fica do tamanho do arrasto`); igual(await guardado(), { [`t:${ID}`]: { w: depois[0], h: depois[1] } }, `${n}: e o tamanho fica guardado`);
      ok(await p.locator('.tt-estica[data-esticando]').count() === 0, `${n}: soltou, sai a marca`);
      ok(Math.abs((await vizinho()) - v0 - (depois[0] - 500) * (await zoom())) <= 3 || (await zoom()) !== z, `${n}: os arquivos ao lado abrem espaço (${v0} → ${await vizinho()})`);
      // a câmera traz o cartão de volta à vista quando ele cabe
      const c1 = await caixa(), b1 = await p.locator('.fr-comando').boundingBox(), z1 = await zoom(); ok(c1.height > b1.y - 64 - palco.y || (c1.y >= palco.y && c1.y + c1.height <= b1.y + 1), `${n}: depois de esticar, o cartão continua inteiro na vista (${JSON.stringify(c1)}, barra em ${b1.y}, zoom ${z1})`);
      // com as setas
      await canto.focus(); await p.keyboard.press('ArrowRight'); await espera(500); igual(await tam(), [depois[0] + 24, depois[1]], `${n}: seta para a direita alarga 24`);
      await p.keyboard.press('Shift+ArrowDown'); await espera(500); igual(await tam(), [depois[0] + 24, depois[1] + 72], `${n}: Shift e seta para baixo cresce 72`);
      await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowUp'); await espera(500); igual(await tam(), [depois[0], depois[1] + 48], `${n}: as setas também encolhem`);
      ok((await canto.getAttribute('aria-label')).includes(`Agora com ${depois[0]} por ${depois[1] + 48}.`), `${n}: o nome do canto acompanha`);
      // limites
      for (let i = 0; i < 12; i++) await p.keyboard.press('Shift+ArrowLeft'); for (let i = 0; i < 12; i++) await p.keyboard.press('Shift+ArrowUp'); await espera(600); igual(await tam(), [420, 400], `${n}: não fica menor que 420 por 400`);
      igual(await p.locator('.tt-aberto [role=tab]').evaluateAll((l) => new Set(l.map((b) => Math.round(b.getBoundingClientRect().top))).size), 1, `${n}: no menor tamanho as abas ficam numa linha só`); ok(await p.locator('.tt-aberto [role=tab]').evaluateAll((l) => l.every((b) => b.getBoundingClientRect().height < 34)), `${n}: e nenhuma quebra o nome em duas linhas`);
      ok(await p.locator('.tt-aberto .fcv').evaluate((e) => e.clientHeight) >= 90, `${n}: sobra conversa para ler (${await p.locator('.tt-aberto .fcv').evaluate((e) => e.clientHeight)} px)`); ok(await p.locator('.tt-aberto .fcv').evaluate((e) => e.scrollHeight - e.scrollTop - e.clientHeight) < 4, `${n}: quem estava no fim da conversa continua no fim`);
      ok(await p.locator('.tt-aberto .fcv-compor').isVisible() && await p.locator('.tt-aberto .fr-rodape').isVisible(), `${n}: no menor tamanho o campo e o rodapé continuam à vista`);
      if (w === 1440) await foto(p, 'menor');
      for (let i = 0; i < 14; i++) await p.keyboard.press('Shift+ArrowRight'); for (let i = 0; i < 12; i++) await p.keyboard.press('Shift+ArrowDown'); await espera(600); igual(await tam(), [1100, 900], `${n}: nem maior que 1100 por 900`);
      // dois cliques: volta ao tamanho de sempre
      await canto.dblclick(); await espera(700); igual(await tam(), [500, 520], `${n}: dois cliques voltam ao tamanho de sempre`); igual(await guardado(), {}, `${n}: e nada fica guardado`);
      // o tamanho vale depois de fechar e abrir
      await canto.focus(); await p.keyboard.press('Shift+ArrowRight'); await espera(400);
      await p.locator('.tt-aberto').getByRole('button', { name: /Fechar|Recolher/ }).first().click(); await p.locator('.tt-aberto').waitFor({ state: 'detached' }); await espera(500);
      await p.locator('.tt-tarefa .fr-titulo', { hasText: 'Busca de clientes' }).first().click(); await p.locator('.tt-aberto').waitFor(); await espera(1200); igual(await tam(), [572, 520], `${n}: reabrir mantém o tamanho escolhido`);
      erros.push(...t.erros.map((e) => `${n}: ${e}`)); await t.fecha();
    }
    {
      // do lado esquerdo do projeto, o cartão cresce para a esquerda: a beira direita fica no lugar
      const muitas = `for (let i = 0; i < 7; i++) F.lista.push(F.tarefa('m' + i, { titulo: 'Tarefa ' + i, agente: 'claude' }));`;
      const t = await abrirTela(nav, { montar: cena(muitas), onde: 'workspace' }), { p } = t; await espera(600);
      const proj = await p.locator('.react-flow__node-projeto').first().boundingBox(), l = p.locator('.react-flow__node-tarefa'); let esq = -1;
      for (let i = 0; i < await l.count(); i++) { const b = await l.nth(i).boundingBox(); if (b && b.x + b.width < proj.x) { esq = i; break; } }
      if (esq < 0) erros.push('esticar: nenhuma tarefa ficou do lado esquerdo do projeto');
      else {
        await l.nth(esq).locator('.fr-titulo').first().click(); await p.locator('.tt-aberto').waitFor(); await espera(1300);
        const canto = p.locator('.tt-aberto .tt-canto'); ok((await canto.getAttribute('class')).includes('esq'), 'do lado esquerdo, o canto fica na beira esquerda');
        const zoom = () => p.locator('.react-flow__viewport').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a), antes = await p.locator('.tt-aberto').boundingBox(), cb = await canto.boundingBox(), z = await zoom();
        // a beira direita do cartão em relação ao projeto, medida de uma vez só (a câmera pode estar andando)
        const rel = () => p.evaluate(() => { const a = document.querySelector('.tt-aberto').getBoundingClientRect(), pr = document.querySelector('.react-flow__node-projeto').getBoundingClientRect(), k = new DOMMatrix(getComputedStyle(document.querySelector('.react-flow__viewport')).transform).a; return Math.round((a.right - pr.left) / k); }), r0 = await rel();
        ok(Math.abs(cb.x - antes.x) <= 2, 'o canto está embaixo, à esquerda');
        await p.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2); await p.mouse.down(); await p.mouse.move(cb.x + cb.width / 2 - 50, cb.y + cb.height / 2 + 20, { steps: 4 }); await p.mouse.move(cb.x + cb.width / 2 - 100, cb.y + cb.height / 2 + 40, { steps: 4 });
        const durante = await p.locator('.tt-aberto').boundingBox(); ok(Math.abs(durante.x + durante.width - (antes.x + antes.width)) <= 2, `arrastando: a beira direita não sai do lugar (${antes.x + antes.width} → ${durante.x + durante.width})`); ok(Math.abs(durante.width - antes.width - 100) <= 3, `arrastando: alarga para a esquerda (${antes.width} → ${durante.width})`);
        igual(await rel(), r0, 'arrastando: em relação ao projeto também');
        await foto(p, 'esquerda'); await p.mouse.up();
        // sem pulo: logo depois de soltar e com tudo assentado, a beira direita está onde estava (a câmera pode andar, então mede em relação ao projeto)
        const vistos = []; for (let i = 0; i < 10; i++) { vistos.push(await rel()); await espera(45); } await espera(700); vistos.push(await rel());
        ok(vistos.every((x) => Math.abs(x - r0) <= 3), `soltou: a beira direita fica no lugar o tempo todo (${r0}: ${vistos})`);
        igual(Math.round((await p.locator('.tt-aberto').boundingBox()).width / (await zoom())), Math.round(antes.width / z + 100 / z), 'e a largura nova fica');
      }
      erros.push(...t.erros); await t.fecha();
    }
  },
  /** Quem trabalha aparece se mexendo: cada agente do seu jeito, e parado para quem pediu menos movimento. */
  async vivo() {
    const AGENTES = ['claude', 'codex', 'antigravity', 'gemini', 'cursor', 'copilot', 'opencode', 'aider'], JEITO = { claude: 'agv-danca', codex: 'agv-respira', antigravity: 'agv-flutua', gemini: 'agv-cintila', cursor: 'agv-balanca', copilot: 'agv-balanca', opencode: 'agv-balanca', aider: 'agv-balanca' };
    const todos = `const a = Date.now(); F.lista = ${JSON.stringify(AGENTES)}.map((ag, i) => F.tarefa('m' + i, { titulo: 'Tarefa do ' + ag, agente: ag, passos: [{ n: 1, tipo: 'voce', alvo: '', em: a - 90000 }, { n: 2, tipo: 'editou', alvo: 'src/a.ts', em: a - 4000 }] })); F.lista.push(F.tarefa('p', { titulo: 'Só pensando', agente: 'claude' }));`;
    const anima = (p) => p.locator('.fcv-fala.viva .fcv-logo').evaluate((e) => [...e.querySelectorAll('*')].map((x) => getComputedStyle(x).animationName).filter((n) => n !== 'none'));
    for (const [nome, o, mexe] of [['de sempre', {}, true], ['escuro', { cfg: { tema: 'dark' } }, true], ['menos movimento', { reducedMotion: 'reduce' }, false], ['modo leve', { ls: { 'trama-leve': 'sempre' } }, false]]) {
      const t = await abrirTela(nav, { montar: new Function('F', todos), ...o }), { p } = t;
      for (const ag of nome === 'escuro' ? ['claude', 'codex'] : AGENTES) {
        await abre(p, 'Tarefa do ' + ag); await p.locator('.fcv-fala.viva .fcv-logo').waitFor();
        const logo = p.locator('.fcv-fala.viva .fcv-logo'), a = await anima(p);
        igual(await logo.locator('.agv').getAttribute('data-vivo'), ag, `${nome}, ${ag}: é o ícone dele que aparece`); ok(await logo.locator('[data-agente]').count() === 1, `${nome}, ${ag}: o desenho real do agente`);
        if (mexe) ok(a.includes(JEITO[ag]), `${nome}, ${ag}: se mexe do jeito dele (${a})`); else igual(a, [], `${nome}, ${ag}: fica parado`);
        // o desenho não sai do quadrinho
        const fora = await logo.evaluate((e) => { const q = e.getBoundingClientRect(), d = e.querySelector('[data-agente]').getBoundingClientRect(); return d.left < q.left - 1 || d.right > q.right + 1 || d.top < q.top - 1 || d.bottom > q.bottom + 1; }); ok(!fora, `${nome}, ${ag}: o desenho cabe no quadrinho`);
        if (ag === 'codex') igual(await logo.locator('.agv-tecla').evaluate((e) => getComputedStyle(e).animationName), mexe ? 'agv-tecla' : 'none', `${nome}: o traço do Codex ${mexe ? 'pisca' : 'fica parado'}`);
        if (ag === 'codex' && !mexe) igual(await logo.locator('.agv-tecla').evaluate((e) => getComputedStyle(e).opacity), '0', `${nome}: parado, o traço do Codex aparece inteiro`);
        if (ag === 'claude' && !mexe) igual(await logo.locator('.agv-palpebra').first().evaluate((e) => getComputedStyle(e).opacity), '0', `${nome}: parado, o Claude fica de olho aberto`);
        if (ag === 'claude') await foto(p, `vivo-${nome.replace(/ /g, '-')}`, p.locator('.fcv-fala.viva'));
        await fechaPainel(p);
      }
      // sem passo nenhum ainda: "Pensando…", com o carregamento do kit
      await abre(p, 'Só pensando'); ok(await p.locator('.fcv-pensa .mt-carregando').count() === 1, `${nome}: pensando, com o carregamento do kit`); ok((await p.locator('.fcv-pensa').innerText()).includes('Pensando'), `${nome}: e diz que está pensando`);
      erros.push(...t.erros.map((e) => `${nome}: ${e}`)); await t.fecha();
    }
    {
      // quem chega com a conversa aberta entra devagar; o que já estava não pisca
      const t = await abrirTela(nav, { montar: cena() }), { p } = t; await abre(p);
      igual(await p.locator('.fcv > ol > li.fcv-novo').count(), 0, 'ao abrir, nada entra animado'); await campo(p).fill('Um recado.'); await campo(p).press('Enter'); await espera(200);
      igual(await p.locator('.fcv > ol > li.fcv-novo').count(), 1, 'o recado novo entra devagar');
      // quem subiu para reler não é puxado para o fim, e tem um botão de volta
      const c = p.locator('.fcv'); await c.evaluate((e) => { e.scrollTop = 0; }); await espera(300); ok(await p.getByRole('button', { name: 'Ir para o fim' }).isVisible(), 'subiu: aparece "Ir para o fim"');
      await campo(p).fill('Outro recado.'); await campo(p).press('Enter'); await espera(300); ok(await c.evaluate((e) => e.scrollTop) < 40, 'quem relê não é puxado para o fim');
      await p.getByRole('button', { name: 'Ir para o fim' }).click(); await espera(300); ok(await c.evaluate((e) => e.scrollHeight - e.scrollTop - e.clientHeight) < 4, 'o botão leva ao fim'); ok(await p.getByRole('button', { name: 'Ir para o fim' }).count() === 0, 'e some');
      erros.push(...t.erros); await t.fecha();
    }
  },
  /** O que a revisão independente achou (0.42.1): fila maior que uma mensagem, entrega que falhou, ordem, rolagem e foco. */
  async revisao() {
    const parado = `Object.assign(F.lista[0], { atividade: 'parado', resposta: 'Pronto. A busca está na lista.', turnos: 1 });`;
    // o motor de verdade recusa mais de 40 000 letras numa mensagem (electron/frota.cjs, lerPedido)
    const comLimite = `{ const m0 = F.aoMandar; F.aoMandar = (t, texto) => { if (texto.length > 40000) throw new Error('Pedido grande demais. Resuma ou divida em duas tarefas.'); m0(t, texto); }; }`;
    const acabar = (t) => t.muda((F) => { Object.assign(F.lista[0], { atividade: 'parado', resposta: 'Pronto.', turnos: (F.lista[0].turnos ?? 0) + 1 }); });
    // cada achado no seu canto: um que falha não esconde os outros
    const bloco = (f) => f().catch((e) => erros.push(`revisao: ${e.stack?.slice(0, 500)}`));
    const guardadaDe = (l) => ({ 'trama.frota.fila': JSON.stringify({ [ID]: l.map((texto, i) => ({ n: i + 1, texto, em: i + 1 })) }) });
    await bloco(async () => {
      // dois recados grandes: juntos passam do que o agente aceita numa mensagem
      const t = await abrirTela(nav, { montar: cena(comLimite) }), { p } = t; await abre(p); const c = campo(p);
      igual(await c.getAttribute('maxlength'), '40000', 'o campo de recado tem o mesmo limite dos outros campos de pedido');
      await c.fill('a'.repeat(25000)); await c.press('Enter'); await espera(250); await c.fill('b'.repeat(25000)); await c.press('Enter'); await espera(250);
      igual((await guardada(p)).map((x) => x.length), [25000, 25000], 'dois recados grandes na fila');
      await acabar(t); ok(await ate(async () => (await t.chamadas('mandar')).length === 1), 'a vez acabou: a fila começa a ir');
      igual((await t.chamadas('mandar')).map((x) => x[1].length), [25000], 'vai só o que cabe numa mensagem');
      ok(await ate(async () => (await guardada(p)).length === 1), 'o que não coube continua na fila'); await espera(400);
      igual(await p.locator('.fcv-fala.voce.ruim').count(), 0, 'e nenhum recado fica marcado com erro');
      await acabar(t); ok(await ate(async () => (await t.chamadas('mandar')).length === 2), 'na vez seguinte vai o resto');
      igual((await t.chamadas('mandar')).map((x) => x[1][0]), ['a', 'b'], 'na ordem em que foi escrito'); ok(await ate(async () => (await guardada(p)).length === 0), 'e a fila esvazia');
      erros.push(...t.erros.map((e) => `fila grande: ${e}`)); await t.fecha();
    });
    await bloco(async () => {
      // uma entrega que falhou não se repete sozinha: o agente pode ter lido, e mandar duas vezes é pior do que esperar a pessoa
      const t = await abrirTela(nav, { montar: cena(`F.mandarErro = 'O agente não confirmou o recado. Abra o terminal da tarefa e confira.';`), ls: guardadaDe(['Recado um.', 'Recado dois.']) }), { p } = t; await abre(p);
      await acabar(t); ok(await ate(async () => (await t.chamadas('mandar')).length === 1), 'a vez acabou: tenta entregar');
      ok(await ate(async () => (await p.locator('.fcv-fala.voce.ruim').count()) === 2), 'não deu: os dois recados ficam marcados');
      igual(await p.locator('.fcv-fala.voce.ruim [role=alert]').count(), 1, 'o motivo aparece uma vez, e não uma por recado');
      // o agente volta a trabalhar (leu o recado, afinal) e acaba a vez de novo
      await t.muda((F) => { Object.assign(F.lista[0], { atividade: 'trabalhando', desde: Date.now(), ultimoSinal: Date.now() }); delete F.lista[0].resposta; }); await espera(350);
      igual(await p.locator('.fcv-compor-nota').innerText(), 'Um recado não foi entregue. Mande de novo quando o Codex terminar a vez.', 'a nota diz que agora é com a pessoa');
      await p.evaluate(() => { window.__f.mandarErro = ''; }); await acabar(t); await espera(900);
      igual((await t.chamadas('mandar')).length, 1, 'a vez acabou de novo: o que falhou não vai sozinho outra vez'); igual((await guardada(p)).length, 2, 'e continua guardado');
      await p.getByRole('button', { name: 'Mandar agora' }).click();
      ok(await ate(async () => (await t.chamadas('mandar')).length === 2), 'quem manda de novo é a pessoa'); ok(await ate(async () => (await guardada(p)).length === 0), 'e aí a fila esvazia');
      erros.push(...t.erros.map((e) => `entrega que falhou: ${e}`)); await t.fecha();
    });
    await bloco(async () => {
      // o ajuste pedido pelo resumo não passa na frente do que já esperava na fila
      const t = await abrirTela(nav, { montar: cena(parado), ls: guardadaDe(['Recado que esperava.']) }), { p } = t; await abre(p);
      igual(await aba(p), 'Resumo', 'parado: abre no resumo'); const aj = p.locator('.fr-rodape .fr-ajuste');
      await aj.locator('textarea').fill('Deixe o botão verde.'); await aj.getByRole('button', { name: 'Pedir ajuste' }).click();
      ok(await ate(async () => (await t.chamadas('mandar')).length === 1), 'o ajuste do resumo vai');
      igual(await t.chamadas('mandar'), [[ID, 'Recado que esperava.\n\nDeixe o botão verde.']], 'com a fila na frente, na ordem em que a pessoa escreveu');
      ok(await ate(async () => (await guardada(p)).length === 0), 'e a fila esvazia'); await espera(500); igual((await t.chamadas('mandar')).length, 1, 'nada vai duas vezes');
      erros.push(...t.erros.map((e) => `ajuste do resumo: ${e}`)); await t.fecha();
    });
    await bloco(async () => {
      // no cartão aberto do Workspace: quem sobe para reler pela segunda vez também não é puxado para o fim
      const t = await abrirTela(nav, { montar: cena(), onde: 'workspace' }), { p } = t;
      await p.locator('.tt-tarefa .fr-titulo', { hasText: 'Busca de clientes' }).first().click(); await p.locator('.tt-aberto').waitFor(); await espera(1300);
      const c = p.locator('.tt-aberto .fcv'), fim = () => c.evaluate((e) => Math.round(e.scrollHeight - e.scrollTop - e.clientHeight)), botao = p.locator('.tt-aberto').getByRole('button', { name: 'Ir para o fim' });
      const passo = (k) => t.muda((F, n) => { const x = F.lista[0]; x.passos = [...x.passos, { n: 100 + n, tipo: 'leu', alvo: `src/arquivo-${n}.ts`, em: Date.now(), ok: true }]; x.ultimoSinal = Date.now(); }, k);
      ok(await fim() < 4, `no cartão do Workspace, a conversa abre no fim (${await fim()} px)`); const h0 = await c.evaluate((e) => e.scrollHeight);
      await c.evaluate((e) => { e.scrollTop = 0; }); await espera(300); ok(await botao.isVisible(), 'cartão: subiu, aparece "Ir para o fim"');
      igual(await c.evaluate((e) => e.scrollHeight), h0, 'cartão: o botão não muda o tamanho da conversa');
      await passo(1); await espera(450); ok(await c.evaluate((e) => e.scrollTop) < 40, 'cartão: o agente deu um passo, e quem relê continua onde estava');
      await botao.click(); await espera(300); ok(await fim() < 4, 'cartão: o botão leva ao fim'); igual(await botao.count(), 0, 'cartão: e some');
      await c.evaluate((e) => { e.scrollTop = 0; }); await espera(300); ok(await botao.count() === 1 && await botao.isVisible(), 'cartão: subiu de novo, o botão volta');
      await passo(2); await espera(450); ok(await c.evaluate((e) => e.scrollTop) < 40, `cartão: outro passo do agente não puxa para o fim (${await c.evaluate((e) => Math.round(e.scrollTop))} px)`);
      erros.push(...t.erros.map((e) => `rolagem no cartão: ${e}`)); await t.fecha();
    });
    await bloco(async () => {
      // escrever um recado de várias linhas não tira a conversa do fim
      const t = await abrirTela(nav, { montar: cena() }), { p } = t; await abre(p);
      const c = p.locator('.fr-painel .fcv'), fim = () => c.evaluate((e) => Math.round(e.scrollHeight - e.scrollTop - e.clientHeight)), cp = campo(p);
      ok(await fim() < 4, 'no painel, a conversa abre no fim'); await cp.click();
      for (let i = 0; i < 6; i++) { await cp.pressSequentially(`linha ${i}`); await cp.press('Shift+Enter'); } await espera(250);
      ok(await cp.evaluate((e) => e.offsetHeight) > 100, `o campo cresce com as linhas (${await cp.evaluate((e) => e.offsetHeight)} px)`);
      await cp.pressSequentially(' e mais um pouco de texto', { delay: 25 }); await espera(450);
      ok(await fim() < 4, `com o campo alto, cada letra digitada deixa a conversa no fim (ficou a ${await fim()} px)`); igual(await p.getByRole('button', { name: 'Ir para o fim' }).count(), 0, 'e o botão de voltar ao fim não aparece sem a pessoa subir');
      erros.push(...t.erros.map((e) => `campo alto: ${e}`)); await t.fecha();
    });
    await bloco(async () => {
      // o foco não cai no vazio: depois de pôr na fila pelo botão e depois de tirar um recado pelo teclado
      const t = await abrirTela(nav, { montar: cena() }), { p } = t; await abre(p);
      const cp = campo(p), form = p.locator('.fcv-compor'), foco = () => p.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName);
      await cp.fill('Um.'); await form.getByRole('button', { name: 'Pôr na fila' }).click(); await espera(250);
      igual(await foco(), 'Escrever para o agente', 'depois de pôr na fila pelo botão, o foco volta para o campo');
      await cp.fill('Dois.'); await cp.press('Enter'); await espera(200);
      await p.getByRole('button', { name: 'Tirar da fila: Um.' }).focus(); await p.keyboard.press('Enter'); await espera(250);
      igual(await esperando(p), ['Dois.'], 'tirou pelo teclado'); igual(await foco(), 'Escrever para o agente', 'e o foco vai para o campo, em vez de sumir');
      erros.push(...t.erros.map((e) => `foco: ${e}`)); await t.fecha();
    });
    await bloco(async () => {
      // tarefa que já está no projeto: o recado que ficou não diz mais que está na fila
      const junta = `Object.assign(F.lista[0], { atividade: 'parado', viva: false, juntada: { em: Date.now(), commit: 'abc' }, resposta: 'Pronto.' });`;
      const t = await abrirTela(nav, { montar: cena(junta), ls: guardadaDe(['Recado que não foi.']) }), { p } = t; await abre(p);
      if (await aba(p) !== 'Conversa') { await p.getByRole('tab', { name: 'Conversa' }).click(); await espera(400); }
      igual(await esperando(p), ['Recado que não foi.'], 'tarefa já no projeto: o recado que ficou continua à vista');
      igual(await p.locator('.fcv-fala.voce.espera time').innerText(), 'não enviado', 'mas não diz mais que está na fila');
      igual(await p.locator('.fcv-sr').innerText(), '1 recado não foi enviado.', 'e quem não vê a tela ouve a mesma coisa');
      igual(await p.locator('.fcv').getByRole('button', { name: /^Tirar da fila/ }).count(), 1, 'dá para tirar');
      erros.push(...t.erros.map((e) => `já no projeto: ${e}`)); await t.fecha();
    });
    await bloco(async () => {
      // a vez acabou e o recado da fila está a caminho: ninguém é chamado para revisar o que ainda vai mudar
      const t = await abrirTela(nav, { montar: cena(`F.mandarMs = 2200;`), ls: guardadaDe(['Recado que esperava.']) }), { p } = t;
      await p.locator('.sb-item', { hasText: 'Espaços' }).first().click(); await espera(700);
      await t.muda((F) => { Object.assign(F.lista[0], { atividade: 'parado', resposta: 'Pronto.', turnos: 1, mudou: { arquivos: 0, mais: 0, menos: 0 } }); });
      ok(await ate(async () => (await t.chamadas('mandar')).length === 1), 'fora da Frota: a vez acabou e a fila começa a ir');
      await t.muda((F) => { F.lista[0].mudou = { arquivos: 2, mais: 52, menos: 2 }; }); await espera(900);
      const corpo = await p.locator('body').innerText();
      ok(!/Pronto para você revisar|Respondeu sem mudar arquivos/.test(corpo), 'com o recado a caminho, a pessoa não é chamada para revisar');
      erros.push(...t.erros.map((e) => `aviso com recado a caminho: ${e}`)); await t.fecha();
    });
    await bloco(async () => {
      // o tamanho guardado do cartão de uma tarefa que não existe mais sai do computador
      const t = await abrirTela(nav, { montar: cena(), ls: { 'trama.frota.aberto': JSON.stringify({ [`t:${ID}`]: { w: 600, h: 560 }, 't:jasaiu': { w: 700, h: 600 }, 'a:/p|x.ts': { w: 420, h: 300 } }) } }), { p } = t; await espera(700);
      igual(await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('trama.frota.aberto') ?? '{}')).sort()), ['a:/p|x.ts', `t:${ID}`].sort(), 'tamanho de cartão de tarefa que saiu da frota não fica guardado');
      erros.push(...t.erros.map((e) => `tamanhos: ${e}`)); await t.fecha();
    });
  },
};
for (const [n, f] of Object.entries(casos)) if (!qual || qual === n) await f().catch((e) => erros.push(`${n}: ${e.stack?.slice(0, 900)}`));
await nav.close(); console.log(JSON.stringify({ erros }, null, 1)); if (!erros.length) console.log(`frota-fala-tela${qual ? ' ' + qual : ''}: ${feitas} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
