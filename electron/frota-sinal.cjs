// Mensageiro dos ganchos do Codex (0.41). O Codex chama este script a cada evento e manda os dados pela entrada;
// aqui eles seguem para o trama (127.0.0.1) e a resposta volta pela saída (só o pedido de permissão tem resposta).
// Qualquer falha termina em silêncio: o agente nunca para por causa do trama.
const http = require('node:http');
let corpo = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => { corpo += c; });
process.stdin.on('error', () => process.exit(0));
process.stdin.on('end', () => {
  let url; try { url = new URL(process.env.TRAMA_FROTA_URL); } catch { process.exit(0); }
  const req = http.request(url, { method: 'POST', headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(corpo), 'x-trama-frota': process.env.TRAMA_FROTA_PASSE || '' } }, (res) => {
    let r = '';
    res.setEncoding('utf8');
    res.on('data', (c) => { r += c; });
    res.on('end', () => { if (res.statusCode === 200 && r && r !== '{}') process.stdout.write(r); });
  });
  req.on('error', () => process.exit(0));
  req.end(corpo);
});
