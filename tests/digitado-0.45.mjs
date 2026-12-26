// Conserto automático (0.45): o que a pessoa deixou pela metade no terminal de um agente. O trama digita nesse mesmo terminal,
// e um recado dele não pode juntar nem enviar o texto dela. Uso: node tests/digitado-0.45.mjs
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), { criarDigitado, teclado } = req('../electron/digitado.cjs');
const erros = []; let n = 0;
const igual = (a, b, m) => { n++; const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) erros.push(`${m}: veio ${x}, devia ser ${y}`); };
const E = '\x1b', CIMA = `${E}[A`, BAIXO = `${E}[B`, DIREITA = `${E}[C`, ESQUERDA = `${E}[D`, COLA = (t) => `${E}[200~${t}${E}[201~`, C = (l) => String.fromCharCode(l.charCodeAt(0) - 64);

/** Cada caso: [nome, resposta, ...teclas]. Uma tecla pode ser um texto, um lugar novo ({ onde }) ou um aviso do agente ('LEU', 'ENVIOU'). */
const CASOS = [
  ['nada digitado', ''],
  ['um texto pela metade', 'sim', 'apague a pasta src/antigo, mas so depois de '],
  ['letra por letra', 'sim', ...'oi tudo'],
  ['enviado', '', 'arrume o login', '\r'],
  ['enviado, e outro começado', 'sim', 'arrume o login', '\r', 'e depois'],
  ['apagado letra por letra', '', 'oie', '\x7f', '\x7f', '\x7f'],
  ['apagado só um pedaço', 'sim', 'oi tudo', '\x7f', '\x7f'],
  ['uma letra sozinha não prende a pessoa', 'talvez', 'o'],
  ['só espaço não é texto', '', '  '],
  ['acento e emoji contam uma vez', '', 'é😀', '\x7f', '\x7f'],
  ['Ctrl+U apaga a linha', '', 'arrume o login', C('U')],
  ['Ctrl+U num texto de duas linhas', 'talvez', 'primeira', `${E}\r`, 'segunda', C('U')],
  ['Ctrl+C com ele parado', '', 'arrume o login', C('C')],
  ['Ctrl+C com ele trabalhando', 'talvez', { onde: 'trabalha' }, 'arrume o login', C('C')],
  ['Ctrl+W apaga a palavra', '', 'arrume', C('W')],
  ['Ctrl+W numa palavra composta', 'talvez', 'foo-bar', C('W')],
  ['Ctrl+W com mais texto', 'sim', 'arrume o login', C('W')],
  ['Alt+Backspace', '', 'arrume', `${E}\x7f`],
  ['Esc uma vez não apaga', 'sim', 'arrume o login', E],
  ['Esc duas vezes: um programa apaga, o outro não', 'talvez', 'arrume o login', E, E],
  ['Esc duas vezes, juntas', 'talvez', 'arrume o login', E + E],
  ['colado', 'sim', COLA('linha um\rlinha dois')],
  ['colado: o Enter de dentro não envia', 'sim', COLA('rode isto\r')],
  ['colado em pedaços', 'sim', `${E}[200~linha um\r`, 'linha dois', `${E}[201~`],
  ['colado e enviado', '', COLA('linha um\rlinha dois'), '\r'],
  ['Shift+Enter e Ctrl+J só pulam a linha', 'sim', 'uma', '\n'],
  ['Alt+Enter só pula a linha', 'sim', 'uma', `${E}\r`],
  ['barra e Enter só pulam a linha', 'sim', 'uma\\', '\r'],
  ['seta para cima traz um texto antigo', 'talvez', CIMA],
  ['para cima e para baixo, volta ao vazio', '', CIMA, CIMA, BAIXO, BAIXO],
  ['para cima duas, para baixo uma', 'talvez', CIMA, CIMA, BAIXO],
  ['texto antigo enviado', '', CIMA, '\r'],
  ['texto antigo mexido', 'sim', CIMA, ' e mais'],
  ['texto antigo mexido e apagado: ainda sobra o antigo', 'talvez', CIMA, 'ab', '\x7f', '\x7f'],
  ['texto antigo mexido, apagado, e seta para baixo', 'talvez', CIMA, 'ab', '\x7f', '\x7f', BAIXO],
  ['seta em outro modo do terminal', 'talvez', `${E}OA`],
  ['Tab no vazio aceita uma sugestão', 'talvez', '\t'],
  ['seta para a direita no vazio aceita uma sugestão', 'talvez', DIREITA],
  ['busca no histórico', 'talvez', C('R')],
  ['colar o que foi cortado', 'talvez', C('Y')],
  ['guardar o texto (Ctrl+S)', 'talvez', 'arrume o login', C('S')],
  ['o texto guardado volta sozinho depois da próxima mensagem', 'talvez', 'arrume o login', C('S'), 'outra coisa', '\r', 'LEU'],
  ['apagou tudo e desfez (Ctrl+_)', 'talvez', 'arrume o login', C('U'), '\x1f'],
  ['com o cursor no meio, apagar não garante o vazio', 'talvez', 'oi', ESQUERDA, ESQUERDA, '\x7f', '\x7f'],
  ['mouse, foco e respostas do terminal não são texto', '', `${E}[I`, `${E}[<0;10;5M`, `${E}[<0;10;5m`, `${E}[?1;2c`, `${E}[24;80R`, `${E}]11;rgb:0b0b/0d0d/1212${E}\\`, `${E}]10;rgb:ff/ff/ff\x07`, `${E}P1$r0m${E}\\`, `${E}[M !!`, `${E}[O`],
  ['trocar o modo não é texto', '', `${E}[Z`, C('T'), C('O')],
  ['um nome de arquivo pela metade: o Enter pode só completar', 'talvez', 'veja o @src/lo', '\r'],
  ['o mesmo, e o agente confirmou', '', 'veja o @src/lo', '\r', 'LEU'],
  ['comando do programa: o menu dele está aberto', 'talvez', '/model', '\r'],
  ['comando do programa e um número no menu dele', 'talvez', '/model', '\r', '2'],
  ['comando do programa e Esc', '', '/model', '\r', E],
  ['comando do programa, e o agente leu a mensagem seguinte', '', '/clear', '\r', 'LEU'],
  ['depois de um comando sem menu, seta para cima traz um texto antigo', 'talvez', '/clear', '\r', 'LEU', CIMA],
  ['comando do programa e setas no menu', '', '/model', '\r', BAIXO, CIMA, CIMA, '\r'],
  ['depois do menu, um texto', 'sim', '/model', '\r', BAIXO, '\r', 'arrume o login'],
  ['um texto logo depois do comando', 'talvez', '/clear', '\r', 'arrume o login'],
  ['compactar a conversa demora: o recado do trama espera', 'talvez', '/compact', '\r'],
  ['compactar com um pedido junto', 'talvez', '/compact guarde os nomes', '\r'],
  ['compactou, e o agente leu a mensagem seguinte', '', '/compact', '\r', 'LEU'],
  ['compactar, e Esc: ela desistiu', '', '/compress', '\r', E],
  ['compactar, e a pessoa mandou outra coisa', '', '/compact', '\r', 'siga', '\r'],
  ['resposta de uma tecla num pedido aberto', '', { onde: 'fora' }, '1'],
  ['setas e Enter num pedido aberto', '', { onde: 'fora' }, BAIXO, '\r'],
  ['responde ao pedido, e já escreve o próximo', 'sim', { onde: 'fora' }, '1', 'depois arrume o login', { onde: 'trabalha' }],
  ['responde a dois pedidos seguidos', '', { onde: 'fora', pedido: 'a' }, '1', { onde: 'fora', pedido: 'b' }, '1', { onde: 'campo' }],
  ['um formulário de três perguntas, respondido só com números', '', { onde: 'fora', pedido: 'a' }, '1', '1', '1', { onde: 'trabalha' }],
  ['o mesmo, e ele parou', '', { onde: 'fora', pedido: 'a' }, '2', '3', '1', { onde: 'campo' }],
  ['o formulário, andando com Tab e com a seta', '', { onde: 'fora', pedido: 'a' }, '1', '\t', '2', DIREITA, '1', { onde: 'campo' }],
  ['o formulário, e um texto de antes no campo', 'sim', 'arrume o login', { onde: 'fora', pedido: 'a' }, '1', '1', { onde: 'trabalha' }],
  ['responde, e escreve o próximo letra por letra', 'sim', { onde: 'fora' }, '1', ...'nova tela', { onde: 'trabalha' }],
  ['responde, e aceita uma sugestão', 'talvez', { onde: 'fora' }, '1', '\t', { onde: 'campo' }],
  ['responde, e traz um texto antigo', 'talvez', { onde: 'fora' }, '1', CIMA, { onde: 'campo' }],
  ['responde a um pedido com setas, e já escreve o próximo', 'sim', { onde: 'fora' }, BAIXO, '\r', 'depois arrume o login', { onde: 'trabalha' }],
  ['texto num pedido aberto', 'talvez', { onde: 'fora' }, 'nao, faça de outro jeito'],
  ['texto num pedido aberto, enviado', '', { onde: 'fora' }, 'nao, faça de outro jeito', '\r'],
  ['o texto de antes do pedido continua no campo', 'sim', 'arrume o login', { onde: 'fora' }, '1', { onde: 'trabalha' }],
  ['o texto de antes do pedido, com Enter no pedido', 'sim', 'arrume o login', { onde: 'fora' }, '\r', { onde: 'trabalha' }],
  ['na fila enquanto ele trabalha', '', { onde: 'trabalha' }, 'e depois o cadastro', '\r'],
  ['na fila, e Esc: o texto pode voltar para o campo', 'talvez', { onde: 'trabalha' }, 'e depois o cadastro', '\r', E],
  ['na fila, e ele já leu', '', { onde: 'trabalha' }, 'e depois o cadastro', '\r', 'LEU', E],
  ['voltar a uma mensagem antiga (Esc duas vezes no vazio)', 'talvez', E, E, CIMA, '\r'],
  ['abriu a lista de mensagens antigas e fechou', '', E, E, E],
  ['o trama enviou, e o agente ainda não confirmou', 'talvez', 'ENVIOU'],
  ['o trama enviou, e o agente confirmou', '', 'ENVIOU', 'LEU'],
  ['escreveu depois do recado do trama', 'sim', 'ENVIOU', 'LEU', 'espera'],
];
for (const limpa of [true, false]) for (const [nome, res, ...teclas] of CASOS) {
  let onde = 'campo', pedido = ''; const d = criarDigitado({ onde: () => onde, pedido: () => pedido, limpa });
  for (const t of teclas) { if (t === 'LEU') d.leu(); else if (t === 'ENVIOU') d.enviou(); else if (typeof t === 'object') { onde = t.onde; pedido = t.pedido ?? ''; } else d.tecla(t); }
  igual(d.tem(), !limpa && nome === 'Ctrl+C com ele parado' ? 'talvez' : res, `${nome}${limpa ? '' : ' (programa que não apaga com Ctrl+C)'}`);
}

// o trama só fecha um menu quando pode haver um
{ const d = criarDigitado({}); igual(d.noMenu(), false, 'no começo, nenhum menu'); d.tecla('/model'); d.tecla('\r'); igual(d.noMenu(), true, 'o do /model'); d.tecla(E); igual(d.noMenu(), false, 'Esc fecha'); d.tecla(E); d.tecla(E); igual(d.noMenu(), true, 'a lista de mensagens antigas'); d.enviou(); igual(d.noMenu(), false, 'e o recado do trama já fechou'); }

// um Esc no meio de um /compact pararia a compactação: ele não é um menu
for (const c of ['/compact', '/compact guarde os nomes', '/compress', '/summarize']) { const d = criarDigitado({}); d.tecla(c); d.tecla('\r'); igual([d.noMenu(), d.tem()], [false, 'talvez'], `${c} não abre um menu`); }
{ const d = criarDigitado({}); d.tecla('/compactar'); d.tecla('\r'); igual(d.noMenu(), true, 'um nome parecido pode abrir'); }

// "escreveu": só o que ela digitou desde o último Enter. O próprio recado do trama não conta
{ const d = criarDigitado({}); d.enviou(); igual(d.escreveu(), false, 'o recado do trama não é texto dela'); d.tecla('o'); igual(d.escreveu(), true, 'uma letra dela já conta'); d.tecla('\r'); igual(d.escreveu(), false, 'e o Enter dela zera'); }

// enquanto o trama digita, as teclas dela esperam, e saem na ordem
{
  const saiu = [], t = teclado((x) => saiu.push(x), {}); t.pessoa('oi'); t.prender(); t.pessoa(' tu'); t.pessoa('do'); igual(saiu, ['oi'], 'as teclas dela esperam o trama acabar'); igual(t.tem(), 'talvez' === t.tem() ? 'talvez' : 'sim', 'o que já estava no campo continua contado');
  t.soltar(); igual(saiu, ['oi', ' tu', 'do'], 'e saem inteiras, na ordem'); igual(t.tem(), 'sim', 'e contam como texto dela'); t.soltar(); igual(saiu.length, 3, 'soltar duas vezes não repete nada');
}
// nada trava: um texto enorme e uma sequência que nunca acaba
{ const d = criarDigitado({}), t0 = performance.now(); d.tecla(COLA('linha comprida\r'.repeat(7000))); d.tecla(`${E}]${'x'.repeat(100_000)}`); d.tecla(`${E}[${'1;'.repeat(50_000)}`); d.tecla('a'.repeat(100_000)); for (let i = 0; i < 2000; i++) d.tecla('\x7f'); igual(d.tem(), 'sim', 'texto enorme'); igual(performance.now() - t0 < 1500, true, 'um texto enorme não trava'); }

console.log(JSON.stringify({ conferencias: n, erros }, null, 1)); process.exit(erros.length ? 1 : 0);
