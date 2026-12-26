/**
 * O que a pessoa digitou no terminal de um agente e ainda não enviou (0.45). O trama fala com o agente digitando nesse mesmo
 * terminal: sem saber disto, o recado dele se juntava ao texto que ela deixou pela metade, e o Enter mandava os dois.
 *
 * Só entra aqui o que vem do teclado dela. São duas contas: `certo`, o que com certeza está no campo, e `pode`, o que talvez
 * esteja. O que não dá para ver daqui (o histórico, uma sugestão aceita, a lista de mensagens antigas) vira "talvez".
 * Nada disto é gravado, nem sai da memória.
 */
const COLA = '\x1b[200~', FIM_COLA = '\x1b[201~';
/** Uma tecla, uma resposta do terminal (mouse, foco, cores) ou um pedaço de texto. */
const TECLA = /^(?:\x1b\[M[^]{3}|\x1b\[[0-?]*[ -/]*[@-~]|\x1bO[^]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[PX^_][^\x1b]*\x1b\\|\x1b[[\]PX^_][^]*|\x1b[^]?|[\x00-\x1f\x7f]|[^\x00-\x1f\x7f]+)/;
const semUma = (t) => t.replace(/.$/su, ''), linhas = (t) => t.replace(/[^\n]*$/, '');
/** Apagar uma palavra: cada programa corta num lugar. `certo` perde o máximo, e `pode`, o mínimo. */
const semPalavra = (t) => t.replace(/\S+\s*$|\s+$/u, ''), semPedaco = (t) => t.replace(/(?:[\p{L}\p{N}_]+|[^\p{L}\p{N}_\s]+)\s*$|\s+$/u, '');

/**
 * `onde()`: para onde vão as teclas agora: 'campo' (ele parou), 'trabalha' (o campo aceita, mas quem manda é a vez dele) ou
 * 'fora' (abrindo, ou com um pedido na tela). `limpa`: neste programa, Ctrl+C com ele parado apaga o campo.
 */
function criarDigitado({ onde = () => 'campo', pedido = () => '', limpa = true } = {}) {
  let certo = '', pode = '', fora = '', antes = false, fila = false, mexeu = false, colando = false, esc = false, sobe = 0, menu = '', demora = false;
  const vazio = () => !certo && !pode, zera = () => { certo = pode = fora = ''; mexeu = false; sobe = 0; };
  let guardou = false, qual = '', respondido = false, era = false; const responde = () => { respondido = true; era = antes; };
  /** Um pedido na tela, e ela ainda não respondeu. */
  const noPedido = () => { const q = onde() === 'fora' ? pedido() || 'um' : ''; if (q !== qual) { qual = q; respondido = false; if (!menu && fora.trim().length <= 1) fora = ''; } return !!q && !respondido; };
  function poe(t) {
    const la = noPedido(), sozinha = !menu && !fora && /^[\dyn]$/i.test(t); if (la && sozinha) { responde(); return; }
    // o mesmo pedido continua na tela: é um formulário de várias perguntas, e o número é a resposta da próxima
    if (sozinha && qual) { if (vazio() && !sobe) antes = era; return; }
    if (menu || la) { fora += t; return; } // quem lê é o menu ou o pedido, e uma letra sozinha é só a resposta
    if (sobe) { antes = true; sobe = 0; } certo += t; pode += t;
  }
  function enter() {
    if (noPedido()) { fora = ''; responde(); return; }
    demora = false; if (menu) { if (menu === 'volta') antes = true; menu = ''; fora = ''; return; } // escolheu num menu. Na lista de antigas, o texto volta para o campo
    if (/\\$/.test(certo)) { certo = `${certo.slice(0, -1)}\n`; pode = `${pode.slice(0, -1)}\n`; return; }
    antes = /(?:^|\s)@\S*$/.test(pode); // com a lista de arquivos aberta, o Enter só completa o nome
    if (/^\s*\/(?:compact|compress|summarize)(?!\S)/i.test(pode)) demora = true; // compactar a conversa leva minutos, e um Esc no meio para tudo
    else if (/^[/#]/.test(pode.trimStart())) menu = 'menu'; else if (onde() === 'trabalha' && (!vazio() || sobe)) fila = true;
    zera();
  }
  function apagar() { if (fora) { fora = semUma(fora); return; } certo = semUma(certo); if (!mexeu) pode = semUma(pode); }
  function palavra() { certo = semPalavra(certo); if (!mexeu) pode = semPedaco(pode); }
  function duasVezes() { if (vazio() && !sobe) menu = 'volta'; else certo = ''; } // com texto, um programa apaga e o outro não
  const TECLAS = {
    '\r': enter, '\n': () => poe('\n'), '\x1b\r': () => poe('\n'), '\x1b\n': () => poe('\n'),
    '\x7f': apagar, '\b': apagar, '\x17': palavra, '\x1b\x7f': palavra, '\x1b\b': palavra,
    '\x15': () => { certo = ''; if (!mexeu) pode = linhas(pode); fora = ''; antes = false; sobe = 0; },
    '\x03': () => { certo = fora = ''; menu = ''; demora = false; if (limpa && onde() === 'campo') { zera(); antes = false; } },
    '\x0b': () => { if (mexeu) certo = ''; }, '\x04': () => { if (mexeu) certo = semUma(certo); }, '\x0c': () => { certo = ''; },
    '\x13': () => { guardou = !vazio(); certo = ''; antes = true; }, // guardado: volta sozinho depois da próxima mensagem
    '\x1f': () => { antes = true; }, '\x1b[3~': () => { if (mexeu) certo = ''; }, '\x1bd': () => { if (mexeu) certo = ''; },
    '\t': () => { if (vazio()) antes = true; }, C: () => { if (vazio()) antes = true; },
    A: () => { if (!vazio()) mexeu = true; else if (fila) antes = true; else sobe++; }, B: () => { if (vazio()) sobe = Math.max(0, sobe - 1); },
  };
  TECLAS['\x10'] = TECLAS.A; TECLAS['\x0e'] = TECLAS.B;
  for (const k of ['\x12', '\x19', '\x07', '\x18', '\x16', '\x1by']) TECLAS[k] = () => { antes = true; }; // buscar, colar o cortado, abrir o editor, colar uma imagem
  for (const k of ['D', 'H', '\x01', '\x02', '\x1bb']) TECLAS[k] = () => { if (!vazio()) mexeu = true; };
  /** Teclas que o menu ou o pedido na tela usa para si. */
  const DO_MENU = /^(?:[ABCDHF\t\x10\x0e])$/;
  function uma(k) {
    const seta = /^\x1b(?:\[[0-9;]*|O)([A-DHF])$/.exec(k)?.[1], t = seta ?? k;
    if (k === '\x1b' || k === '\x1b\x1b') {
      const dupla = k.length === 2 || esc; esc = !dupla;
      demora = false; if (menu) { menu = ''; fora = ''; esc = false; return; }
      if (noPedido()) { fora = ''; responde(); return; }
      if (fila) { antes = true; fila = false; } // o que estava na fila pode voltar para o campo
      if (dupla) duasVezes(); return;
    }
    if (/^\x1b\[<0;/.test(k)) { if (!vazio()) mexeu = true; return; } // um clique leva o cursor
    if (seta === undefined && !Object.hasOwn(TECLAS, t)) { if (!/^[\x00-\x1f\x7f]/.test(k)) { esc = false; poe(k); } return; }
    esc = false; if ((menu || noPedido()) && DO_MENU.test(t)) return;
    TECLAS[t]?.();
  }
  function tecla(dados) {
    let s = String(dados);
    while (s) {
      if (colando) { const i = s.indexOf(FIM_COLA); poe((i < 0 ? s : s.slice(0, i)).replace(/\r/g, '\n')); if (i < 0) return; colando = false; s = s.slice(i + FIM_COLA.length); continue; }
      if (s.startsWith(COLA)) { colando = true; esc = false; s = s.slice(COLA.length); continue; }
      const k = TECLA.exec(s)[0]; s = s.slice(k.length); uma(k);
    }
  }
  const texto = (t) => t.trim().length;
  return {
    tecla,
    /** 'sim' · 'talvez' · '' (o campo está vazio). */
    tem: () => (texto(certo) > 1 ? 'sim' : menu || demora || texto(pode) || antes || sobe || texto(fora) > 1 ? 'talvez' : ''),
    /** Um menu do programa pode estar aberto (o "/model", a lista de mensagens antigas). */
    noMenu: () => !!menu,
    /** Ela digitou algo desde o último Enter? */
    escreveu: () => !!(texto(pode) || texto(fora) || sobe),
    /** O trama apertou Enter: o que estava no campo foi junto, se o agente confirmar. */
    enviou: () => { zera(); menu = ''; antes = true; },
    /** O agente confirmou que leu uma mensagem. */
    leu: () => { antes = guardou; guardou = false; fila = demora = false; menu = ''; fora = ''; },
  };
}
/** O teclado dela e o do trama no mesmo terminal: enquanto o trama digita, as teclas dela esperam, e saem na ordem. */
function teclado(escreve, opcoes) {
  const d = criarDigitado(opcoes), dela = (x) => { d.tecla(x); escreve(x); }; let espera = null;
  return { ...d, pessoa: (x) => { if (espera) espera.push(x); else dela(x); }, prender: () => { espera ??= []; }, soltar: () => { const l = espera ?? []; espera = null; l.forEach(dela); } };
}
module.exports = { criarDigitado, teclado };
