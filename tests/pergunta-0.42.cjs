// Pergunta no visual do trama (0.42.1): o processo principal pede à tela e espera. Sem janela para mostrar, ou sem a
// tela acusar o recebimento, a pergunta cai na caixa do sistema: nunca fica sem dono. Só a janela principal responde.
// Uso: node tests/pergunta-0.42.cjs
const path = require('node:path');
const { criarPergunta } = require(path.join(__dirname, '..', 'electron', 'pergunta.cjs'));
let n = 0; const erros = [], ok = (c, t, x) => { n++; if (!c) { erros.push(t); console.log('FALHOU', t, x === undefined ? '' : JSON.stringify(x)); } };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

/** Uma janela de mentira: guarda o que o principal mandou e deixa o teste responder como a tela. */
function mundo({ carregando = false, destruida = false } = {}) {
  const ouvintes = {}, enviados = [], nativas = [], wcOuve = {};
  const wc = { isDestroyed: () => destruida, isLoading: () => carregando, send: (canal, ...a) => enviados.push([canal, ...a]), once: (ev, f) => { wcOuve[ev] = f; }, removeListener: (ev) => { delete wcOuve[ev]; } };
  const janela = { isDestroyed: () => destruida, webContents: wc };
  const ipcMain = { on: (canal, f) => { ouvintes[canal] = f; } };
  let resposta = 0; const dialog = { showMessageBox: async (...a) => { nativas.push(a.at(-1)); return { response: resposta }; } };
  return { wc, janela, enviados, nativas, wcOuve, tela: (canal, ...a) => ouvintes[canal]({ sender: wc }, ...a), outro: (canal, ...a) => ouvintes[canal]({ sender: {} }, ...a), responderNativa: (r) => { resposta = r; }, perguntar: criarPergunta({ ipcMain, dialog, getMain: () => janela, espera: 120 }) };
}

(async () => {
  { // a tela mostra e responde
    const m = mundo(), p = m.perguntar({ janela: 'Frota do trama', titulo: 'Descartar “Busca”?', detalhe: 'Não dá para desfazer.', botao: 'Descartar', perigo: true, icone: 'trash' });
    await espera(10); const [canal, id, o] = m.enviados[0] ?? [];
    ok(canal === 'pergunta:abrir' && typeof id === 'number', 'a pergunta vai para a tela', m.enviados);
    ok(o?.titulo === 'Descartar “Busca”?' && o.detalhe === 'Não dá para desfazer.' && o.botao === 'Descartar' && o.perigo === true && o.icone === 'trash' && o.aviso === false, 'com o texto, o botão, o perigo e o ícone', o);
    m.tela('pergunta:vista', id); await espera(200); ok(!m.nativas.length, 'acusado o recebimento, não abre a caixa do sistema', m.nativas);
    m.outro('pergunta:resposta', id, true); await espera(10); let fim; void p.then((v) => { fim = v; }); await espera(10); ok(fim === undefined, 'quem não é a janela principal não responde');
    m.tela('pergunta:resposta', id, true); ok(await p === true, 'o sim da tela vale');
    ok(!Object.keys(m.wcOuve).length, 'e os ouvintes da janela saem', Object.keys(m.wcOuve));
  }
  { // só o "true" de verdade é sim
    for (const [r, quer] of [[false, false], [1, false], ['sim', false], [undefined, false]]) { const m = mundo(), p = m.perguntar({ titulo: 'Juntar?' }); await espera(5); const id = m.enviados[0][1]; m.tela('pergunta:vista', id); m.tela('pergunta:resposta', id, r); ok(await p === quer, `resposta ${JSON.stringify(r)} não confirma`); }
  }
  { // a tela não acusou: cai na caixa do sistema e tira a pergunta da tela
    const m = mundo(); m.responderNativa(0); const p = m.perguntar({ janela: 'Frota do trama', titulo: 'Juntar “Busca” ao projeto?', detalhe: '2 arquivos mudam.', botao: 'Juntar' });
    ok(await p === true && m.nativas.length === 1, 'sem a tela acusar, a caixa do sistema pergunta', m.nativas);
    const o = m.nativas[0]; ok(o.message === 'Juntar “Busca” ao projeto?' && o.detail === '2 arquivos mudam.' && o.buttons.join() === 'Juntar,Cancelar' && o.title === 'Frota do trama' && o.defaultId === 0 && o.cancelId === 1, 'com o mesmo texto e os mesmos botões', o);
    ok(m.enviados.some(([c]) => c === 'pergunta:fechar'), 'e a tela é avisada para não mostrar a mesma pergunta depois', m.enviados);
    const id = m.enviados[0][1]; m.tela('pergunta:resposta', id, false); ok(await p === true, 'resposta atrasada da tela não muda o que já foi respondido');
  }
  { // na caixa do sistema, o que apaga abre com Cancelar marcado, e o não é não
    const m = mundo({ carregando: true }); m.responderNativa(1); const r = await m.perguntar({ titulo: 'Descartar?', botao: 'Descartar', perigo: true });
    ok(r === false && m.nativas[0].defaultId === 1 && m.nativas[0].type === 'warning' && !m.enviados.length, 'com a tela ainda carregando vai direto para a caixa do sistema, com Cancelar marcado', { r, o: m.nativas[0], e: m.enviados });
  }
  { // aviso: um botão só, e sempre "entendi"
    const m = mundo({ destruida: true }); m.responderNativa(0); const r = await m.perguntar({ titulo: 'A cópia sumiu', detalhe: 'x', botao: 'Entendi', aviso: true });
    ok(r === true && m.nativas[0].buttons.join() === 'Entendi' && m.nativas[0].noLink === true, 'aviso na caixa do sistema tem um botão só', m.nativas[0]);
    const m2 = mundo(), p2 = m2.perguntar({ titulo: 'A cópia sumiu', aviso: true }); await espera(5); ok(m2.enviados[0][2].aviso === true, 'e na tela vai marcado como aviso'); m2.tela('pergunta:vista', m2.enviados[0][1]); m2.tela('pergunta:resposta', m2.enviados[0][1], true); await p2;
  }
  { // a janela fechou ou recarregou no meio: vale como não
    for (const ev of ['destroyed', 'render-process-gone', 'did-navigate']) { const m = mundo(), p = m.perguntar({ titulo: 'Descartar?', perigo: true }); await espera(5); m.tela('pergunta:vista', m.enviados[0][1]); ok(typeof m.wcOuve[ev] === 'function', `escuta "${ev}" da janela`); m.wcOuve[ev]?.(); ok(await Promise.race([p, espera(300).then(() => 'presa')]) === false, `com "${ev}" a pergunta acaba em não`); }
  }
  { // duas perguntas não se misturam
    const m = mundo(), a = m.perguntar({ titulo: 'A?' }), b = m.perguntar({ titulo: 'B?' }); await espera(5); const [ia, ib] = m.enviados.map((e) => e[1]);
    ok(ia !== ib, 'cada pergunta tem o seu número'); m.tela('pergunta:vista', ia); m.tela('pergunta:vista', ib); m.tela('pergunta:resposta', ib, true); m.tela('pergunta:resposta', ia, false); ok(await a === false && await b === true, 'e cada resposta vai para a pergunta certa');
  }
  console.log(erros.length ? `pergunta: ${erros.length} de ${n} falharam` : `pergunta: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
})();
