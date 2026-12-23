// Por dentro (0.43): o processo que lê o projeto, do lado do app (electron/pordentro.cjs). Aqui o processo é de mentira, para
// provocar o que é raro: parar no meio, passar do tempo, cair, pedir duas vezes e parar quem ainda está na fila.
// O leitor de verdade está em por-dentro-leitor-0.43.cjs.
// Uso: node tests/por-dentro-processo-0.43.cjs
const { EventEmitter } = require('node:events'), path = require('node:path');
const { setup } = require('../electron/pordentro.cjs');

let n = 0; const erros = [];
const certo = (c, nome, veio) => { n++; if (!c) erros.push(`FALHOU: ${nome}${veio === undefined ? '' : `\n   veio: ${JSON.stringify(veio)}`}`); };
const igual = (a, b, nome) => certo(JSON.stringify(a) === JSON.stringify(b), nome, a);
const vira = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const erro = (p) => p.then(() => 'não falhou', (e) => e.message);
const A = path.resolve('/projetos/a'), B = path.resolve('/projetos/b');

function app({ limite, pergunta } = {}) {
  const fn = {}, filhos = [], enviados = [];
  setup({
    ipcMain: { handle: (k, f) => { fn[k] = f; } }, trusted: (e) => { if (!e.dono) throw new Error('Sem permissão.'); }, ensure: async (r) => { if (r === 'proibida') throw new Error('Pasta não liberada.'); if (pergunta && r === A) await pergunta; return path.resolve(r); }, send: (...a) => enviados.push(a), limite,
    abre: () => { const f = new EventEmitter(); f.morto = 0; f.pedido = null; f.kill = () => { f.morto++; setImmediate(() => f.emit('exit', 0)); }; f.postMessage = (m) => { f.pedido = m; }; filhos.push(f); return f; },
  });
  const e = { dono: true };
  return { filhos, enviados, ler: (r, antes) => fn['proj:sistema'](e, r, antes), parar: (r) => fn['proj:sistema-parar'](e, r), cru: fn };
}

(async () => {
  {
    const a = app(), p = a.ler(A, 'HEAD'); await vira();
    igual(a.filhos[0].pedido, { base: A, antes: 'HEAD' }, 'o processo recebe a pasta e o ponto');
    a.filhos[0].emit('message', { p: { fase: 'lendo', feito: 1, total: 2 } });
    igual(a.enviados, [['proj:sistema-andou', A, { fase: 'lendo', feito: 1, total: 2 }]], 'o andamento vai para a tela');
    a.filhos[0].emit('message', { ok: { arquivos: 2 } });
    igual([await p, a.filhos[0].morto], [{ arquivos: 2 }, 1], 'devolve a leitura e fecha o processo');
    await vira(5);
    certo(await erro(a.cru['proj:sistema']({}, A)) === 'Sem permissão.', 'só a janela do app pede');
    certo(await erro(a.ler('proibida')) === 'Pasta não liberada.' && a.filhos.length === 1, 'pasta sem liberação não abre processo');
  }
  {
    const a = app(), p1 = a.ler(A), p2 = a.ler(A), p3 = a.ler(B); await vira();
    igual([a.filhos.length, a.filhos[0].pedido.base], [1, A], 'o mesmo pedido não abre outro processo, e outra pasta espera a vez');
    a.filhos[0].emit('message', { ok: 1 });
    igual([await p1, await p2], [1, 1], 'os dois pedidos recebem a mesma leitura'); await vira();
    igual([a.filhos.length, a.filhos[1].pedido.base], [2, B], 'a vez da outra pasta');
    a.filhos[1].emit('message', { ok: 2 }); igual(await p3, 2, 'e ela termina');
  }
  {
    const a = app(), p = erro(a.ler(A)), q = a.ler(B); await vira();
    await a.parar(A);
    igual([await p, a.filhos[0].morto], ['Leitura parada.', 1], 'parar fecha o processo'); await vira();
    igual(a.filhos[1].pedido.base, B, 'parar uma libera a próxima da fila');
    const r = erro(a.ler(A)); void a.parar(A);
    igual(await Promise.race([r, vira(20).then(() => 'esperando')]), 'Leitura parada.', 'pedir e parar no mesmo instante, com outra leitura na frente: responde na hora');
    const s = a.ler(A);
    igual(a.filhos.length, 2, 'e a que foi parada não abre processo');
    a.filhos[1].emit('message', { ok: 'b' }); igual(await q, 'b', 'a da frente não é incomodada'); await vira(5);
    igual([a.filhos.length, a.filhos[2]?.pedido.base], [3, A], 'pedir de novo depois de parar começa outra leitura');
    a.filhos[2].emit('message', { ok: 'a' }); igual(await s, 'a', 'e essa termina');
    igual(await a.parar(A), true, 'parar sem nada acontecendo');
  }
  {
    let responde; const a = app({ pergunta: new Promise((ok) => { responde = ok; }) }), p = erro(a.ler(A)), q = a.ler(B); await vira();
    igual(a.filhos.map((f) => f.pedido.base), [B], 'a pergunta de permissão aberta não segura a leitura de outra pasta');
    await a.parar(A); igual(await p, 'Leitura parada.', 'parar com a pergunta ainda aberta');
    responde(); await vira(); a.filhos[0].emit('message', { ok: 'b' }); await q; await vira(5);
    igual(a.filhos.length, 1, 'permitir depois de parar não começa a leitura sozinha');
  }
  {
    const a = app({ limite: 30 }), m = await erro(a.ler(A));
    certo(/^A leitura passou de dois minutos/.test(m) && a.filhos[0].morto === 1, 'passou do tempo: para e explica', m);
    const p = erro(a.ler(A)); await vira(); a.filhos[1].emit('exit', 139);
    certo(/^A leitura parou no meio/.test(await p), 'o processo caiu: aviso claro');
    const q = erro(a.ler(A)); await vira(); a.filhos[2].emit('message', { erro: 'Pasta não encontrada.' });
    igual(await q, 'Pasta não encontrada.', 'o erro do leitor chega como ele disse');
    const r = a.ler(A); await vira(); a.filhos[3].emit('message', { ok: 7 }); igual(await r, 7, 'depois de falhar, ler de novo funciona');
  }
  if (erros.length) { console.log(erros.join('\n')); console.log(`\npor-dentro-processo: ${n - erros.length} ok, ${erros.length} falha(s)`); process.exit(1); }
  console.log(`por-dentro-processo: ${n} verificações ok`);
})();
