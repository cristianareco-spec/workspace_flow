/**
 * Um sistema de mentira com uma tela para cada jeito de uma conexão ao vivo (WebSocket) dar certo ou dar errado. Sem
 * biblioteca: o aperto de mão é feito aqui, e por isso dá para errar nele de propósito. Usado por tests/debug-ao-vivo-0.45.mjs.
 */
const http = require('node:http'), crypto = require('node:crypto');

const aceite = (k) => crypto.createHash('sha1').update(`${k}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64');
const quadro = (op, corpo) => Buffer.concat([Buffer.from([0x80 | op, corpo.length]), corpo]), FECHA = quadro(8, Buffer.from([0x03, 0xe8])); // 1000: fechou bem
/** Aceita a conexão e manda um recado. Quem fecha espera a resposta: ela volta, e a linha cai. */
const aceita = (q, k) => { k.on('data', (d) => { if ((d[0] & 15) === 8 && !k.destroyed) k.end(FECHA); }); k.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${aceite(q.headers['sec-websocket-key'])}\r\n\r\n`); k.write(quadro(1, Buffer.from('chegou um aviso'))); };
const recusa = (k, c, corpo = '') => k.end(`HTTP/1.1 ${c} ${http.STATUS_CODES[c]}\r\nConnection: close\r\nContent-Type: text/html\r\nContent-Length: ${Buffer.byteLength(corpo)}\r\n\r\n${corpo}`);

const tela = (t, prog, corpo = '') => `<!doctype html><html lang="pt-br"><head><meta charset="utf-8"><title>${t}</title><link rel="icon" href="data:,"></head><body><nav><a href="/">Início</a> <a href="/calma">Peças</a></nav><main><h1>${t}</h1><p>Ordens abertas hoje, e o que falta em cada uma delas.</p>${corpo}</main><script>const aqui='ws://'+location.host+'/ws/';${prog}</script></body></html>`;
/** O modo estrito do React, no desenvolvimento, monta cada tela duas vezes: abre a conexão, larga na mesma hora e abre outra. */
const estrito = (url) => `new WebSocket(${url}).close();new WebSocket(${url});`;
/** Tenta de novo cada vez que cai, como toda biblioteca de conexão ao vivo. */
const insiste = (url, vezes = 5, espera = 150) => `let n=0;const liga=()=>{new WebSocket(${url}).onclose=()=>{if(++n<${vezes})setTimeout(liga,${espera});};};liga();`;
const noFundo = (url) => `new Worker(URL.createObjectURL(new Blob(['new WebSocket("'+${url}+'")'])));`;

/** `morta`: uma porta em que ninguém atende. */
async function sobe({ morta }) {
  const fora = `'ws://127.0.0.1:${morta}/ao-vivo'`, TELAS = {
    '/': () => tela('Início', ''), '/calma': () => tela('Peças', ''),
    // dá certo
    '/boa': () => tela('Avisos', `new WebSocket(aqui+'boa');`), '/demora': () => tela('Demora a aceitar', `new WebSocket(aqui+'demora?ms=900');`), '/fecha': () => tela('Aceita e fecha', `new WebSocket(aqui+'fecha');`), '/cai': () => tela('Aceita e cai', `new WebSocket(aqui+'cai');`), '/worker': () => tela('No programa de fundo da tela', noFundo(`aqui+'boa'`)),
    '/estrito': () => tela('Modo estrito', estrito(`aqui+'boa'`)), '/estrito-lento': () => tela('Modo estrito, servidor lento', estrito(`aqui+'demora?ms=1800'`)), '/desiste': () => tela('Desiste antes de abrir', `{const w=new WebSocket(aqui+'demora?ms=900');setTimeout(()=>w.close(),100);}`), '/troca': () => tela('Troca de tela', `new WebSocket(aqui+'demora?ms=5000');setTimeout(()=>{location.href='/calma';},1900);`), '/volta': () => tela('Falha uma vez e abre', insiste(`aqui+'volta'`)),
    // nem sim, nem não
    '/nunca': () => tela('Nunca responde', `new WebSocket(aqui+'nunca');`),
    // dá errado
    '/desligado': () => tela('Servidor desligado', `new WebSocket(${fora});`), '/sem-nome': () => tela('Endereço que não existe', `new WebSocket('ws://nao-existe.invalid/ao-vivo');`), '/recusa-403': () => tela('Recusa', `new WebSocket(aqui+'403');`), '/recusa-404': () => tela('Caminho errado', `new WebSocket(aqui+'404');`), '/recusa-502': () => tela('O servidor de trás caiu', `new WebSocket(aqui+'502');`),
    '/pagina': () => tela('Responde uma página', `new WebSocket(aqui+'200');`), '/corta': () => tela('Corta sem responder', `new WebSocket(aqui+'corta');`), '/worker-desligado': () => tela('No fundo, desligado', noFundo(fora)), '/quadro-desligado': () => tela('Num quadro, desligado', '', '<iframe src="/desligado" width="320" height="120"></iframe>'),
    '/estrito-desligado': () => tela('Modo estrito, desligado', estrito(fora)),
    // no Windows, a porta em que ninguém atende só diz não depois de uns 2 segundos: aqui, a linha cai com essa demora
    '/tarde': () => tela('A recusa demora', `new WebSocket(aqui+'tarde');`), '/estrito-tarde': () => tela('Modo estrito, a recusa demora', estrito(`aqui+'tarde'`)),
    // o projeto grande no desenvolvimento: a recarga da ferramenta abre primeiro, e o programa da tela só chega, e só tenta, bem depois
    '/tarde-no-fim': () => tela('O programa demora, e a recusa também', `new WebSocket(aqui+'boa');`, '<script type="module" src="/programa.js"></script>'),
    '/cansa': () => tela('Espera, ninguém responde, e ela cansa', `{const w=new WebSocket(aqui+'nunca');setTimeout(()=>w.close(),1900);}`),
    '/caiu': () => tela('Abriu, e o servidor caiu', insiste(`aqui+'caiu'`)), '/duas': () => tela('Uma abre e a outra não', `new WebSocket(aqui+'boa');new WebSocket(${fora});`),
    // o navegador castiga a página que junta muitas falhas: segura as conexões seguintes por segundos. E a tela lembra, na janela, quantas vezes abriu
    '/muitas': () => tela('Falha muitas vezes', insiste(fora, 24, 5)), '/poucas': () => tela('Falha poucas vezes', insiste(fora, 5, 5)), '/lembra': () => tela('Lembra', `sessionStorage.n=Number(sessionStorage.n||0)+1;document.querySelector('h1').textContent='Aberta '+sessionStorage.n+' vez';`),
  };
  const vezes = {}, vivos = new Set(), abertas = [];
  const s = http.createServer((q, r) => { const c = new URL(q.url, 'http://x').pathname, t = TELAS[c]; if (c === '/programa.js') { setTimeout(() => r.writeHead(200, { 'content-type': 'text/javascript' }).end(`new WebSocket(aqui+'tarde');`), 2200); return; } r.writeHead(t ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' }); r.end(t ? t() : ''); });
  s.on('upgrade', (q, k) => {
    const u = new URL(q.url, 'http://x'), c = u.pathname.slice(4), n = vezes[c] = (vezes[c] ?? 0) + 1, sim = () => { if (!k.destroyed) { abertas.push(c); aceita(q, k); } }; vivos.add(k); k.on('error', () => undefined); k.on('close', () => vivos.delete(k));
    if (c === 'boa' || (c === 'volta' && n > 1)) sim(); else if (c === 'demora') setTimeout(sim, Number(u.searchParams.get('ms')));
    else if (c === 'fecha') { sim(); setTimeout(() => k.end(FECHA), 60); } else if (c === 'cai' || (c === 'caiu' && n === 1)) { sim(); setTimeout(() => k.destroy(), 60); }
    else if (c === 'corta') k.destroy(); else if (c === 'tarde') setTimeout(() => k.destroy(), 2000); else if (c !== 'nunca') recusa(k, Number(c) || 503, '<h1>Oficina</h1>');
  });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${s.address().port}`, abertas, fecha: () => { for (const k of vivos) k.destroy(); s.closeAllConnections?.(); s.close(); } };
}
module.exports = { sobe };
