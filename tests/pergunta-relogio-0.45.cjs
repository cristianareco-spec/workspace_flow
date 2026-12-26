// A pergunta protegida (electron/pergunta-segura.cjs) e o relógio do computador: se ele volta com a pergunta aberta (acerto
// automático da hora), o clique da pessoa continua valendo. E o clique que já vinha no caminho continua sem valer.
// Uso: node tests/pergunta-relogio-0.45.cjs
const Module = require('node:module'), EventEmitter = require('node:events'); const erros = []; let n = 0, ultimo; const igual = (a, b, m) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) erros.push(`${m}: veio ${JSON.stringify(a)}, era ${JSON.stringify(b)}`); };
const vista = () => { const canais = {}, wc = Object.assign(new EventEmitter(), { ipc: { handle: (c, f) => { canais[c] = f; }, on: (c, f) => { canais[c] = f; } }, setWindowOpenHandler() {}, loadFile: async () => {}, focus() {}, close() {}, isDestroyed: () => false }); return (ultimo = { canais, webContents: wc, setBounds() {}, setBackgroundColor() {} }); };
const electron = { WebContentsView: function () { return vista(); }, dialog: { showMessageBox: async () => ({ response: 1 }) } }, carrega = Module._load; Module._load = function (nome, ...r) { return nome === 'electron' ? electron : carrega.call(this, nome, ...r); };
const { perguntar } = require('../electron/pergunta-segura.cjs'), filhos = [], de = Date.now, dorme = (ms) => new Promise((r) => setTimeout(r, ms));
const janela = Object.assign(new EventEmitter(), { isDestroyed: () => false, isFocused: () => true, flashFrame() {}, getContentBounds: () => ({ width: 800, height: 600 }), webContents: { focus() {} }, contentView: { children: filhos, addChildView: (v) => { const i = filhos.indexOf(v); if (i >= 0) filhos.splice(i, 1); filhos.push(v); }, removeChildView: (v) => { filhos.splice(filhos.indexOf(v), 1); } } });
process.exitCode = 1; // se algo nunca responder, o Node sai calado no meio: isso não é passar
(async () => {
  for (const [quando, anda] of [['o relógio normal', 0], ['o relógio volta 3 horas', -3 * 3600e3], ['o relógio pula 3 horas para a frente', 3 * 3600e3]]) {
    Date.now = de; let r = 'esperando'; perguntar({ titulo: 'Permitir?', codigo: 'npm test' }, janela).then((x) => { r = x; }); for (let i = 0; i < 40 && !ultimo?.canais['pergunta-segura:pronta']; i++) await dorme(25); if (!ultimo) { erros.push(`${quando}: a pergunta não abriu, porque a de antes ficou presa`); break; } ultimo.canais['pergunta-segura:pronta'](); const responde = () => ultimo.canais['pergunta-segura:resposta'](null, true);
    Date.now = () => de() + anda; await dorme(60); responde(); await dorme(20); igual([r, filhos.length], ['esperando', 1], `${quando}: o clique apressado não responde`); await dorme(620); responde(); await dorme(40); igual([r, filhos.length], [true, 0], `${quando}: o clique dela vale, e a pergunta sai da frente`); ultimo = null;
  }
  Date.now = de; for (const e of erros) console.log(`FALHOU ${e}`); console.log(erros.length ? `pergunta-relogio: ${erros.length} de ${n} falharam` : `pergunta-relogio: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
})();
