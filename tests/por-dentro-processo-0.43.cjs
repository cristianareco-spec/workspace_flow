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

function app({ limite, pergunta, copias = {}, origem, conferiu = [] } = {}) {
  const fn = {}, filhos = [], enviados = [], vigia = { vigiando: null, pedidos: [], largou: [] };
  const { soltar } = setup({ origem, vigia: ({ avisa }) => ({ vigiar: async (b) => { vigia.pedidos.push(b); vigia.vigiando = b; vigia.avisa = (k) => avisa(b, k); return !/sem-lugar/.test(b); }, largar: (b) => { vigia.largou.push(b); if (vigia.vigiando === b) vigia.vigiando = null; } }),
    ipcMain: { handle: (k, f) => { fn[k] = f; } }, trusted: (e) => { if (!e.dono) throw new Error('Sem permissão.'); }, ensure: async (r) => { conferiu.push(r); if (r === 'proibida') throw new Error('Pasta não liberada.'); if (pergunta && r === A) await pergunta; if (r.startsWith('frota:')) { if (!copias[r]) throw new Error('Não achei esta tarefa.'); return path.resolve(copias[r]); } return path.resolve(r); }, send: (...a) => enviados.push(a), limite,
    abre: () => { const f = new EventEmitter(); f.morto = 0; f.pedido = null; f.kill = () => { f.morto++; setImmediate(() => f.emit('exit', 0)); }; f.postMessage = (m) => { f.pedido = m; }; filhos.push(f); return f; },
  });
  const e = { dono: true };
  return { filhos, enviados, soltar, vigia, conferiu, vigiar: (r) => fn['proj:sistema-vigiar'](e, r), desvigiar: (r) => fn['proj:sistema-desvigiar'](e, r), ler: (r, antes) => fn['proj:sistema'](e, r, antes), parar: (r) => fn['proj:sistema-parar'](e, r), cru: fn };
}

setTimeout(() => { console.log([...erros, `por-dentro-processo: parou no meio depois de ${n} verificações (uma resposta que nunca veio)`].join('\n')); process.exit(1); }, 12000).unref();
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
  {
    // A cópia de um agente da Frota: a tela só conhece "frota:<id>". O caminho dela e o commit de onde ela saiu ficam no app.
    const C = 'frota:abcd-1234', D = 'frota:efgh-5678', a = app({ copias: { [C]: '/dados/copias/x', [D]: '/dados/copias/y' }, origem: async (r) => (r === C ? 'a1b2c3d4' : 'ffff0000') });
    const p = a.ler(C, 'origem'); await vira();
    igual(a.filhos[0].pedido, { base: path.resolve('/dados/copias/x'), antes: 'a1b2c3d4' }, 'cópia: o processo recebe a pasta de verdade e o commit de origem');
    a.filhos[0].emit('message', { p: { fase: 'lendo', feito: 1, total: 2 } });
    igual(a.enviados, [['proj:sistema-andou', C, { fase: 'lendo', feito: 1, total: 2 }]], 'cópia: o andamento sai com o nome dela, nunca com o caminho');
    a.filhos[0].emit('message', { ok: { arquivos: 2, mudou: { desde: 'a1b2c3d4', arquivos: 1 } } });
    igual(await p, { arquivos: 2, mudou: { desde: 'origem', arquivos: 1 } }, 'cópia: a comparação volta com o nome que a tela pediu');
    // A tela não escolhe com que commit a cópia se compara: qualquer pedido de comparação vira a origem.
    const q = a.ler(C, 'HEAD'); await vira(); igual(a.filhos[1].pedido.antes, 'a1b2c3d4', 'cópia: a comparação é sempre com a origem'); a.filhos[1].emit('message', { ok: { mudou: null } }); igual(await q, { mudou: null }, 'cópia: sem mudança também volta');
    const r = a.ler(C); await vira(); igual(a.filhos[2].pedido, { base: path.resolve('/dados/copias/x') }, 'cópia: sem comparar, só lê'); a.filhos[2].emit('message', { ok: 3 }); await r;
    const x = erro(a.ler(C, 'origem')), y = a.ler(D, 'origem'); await vira(); await a.parar(C); igual(await x, 'Leitura parada.', 'cópia: parar pelo nome dela'); await vira();
    igual(a.filhos.at(-1).pedido, { base: path.resolve('/dados/copias/y'), antes: 'ffff0000' }, 'cópia: a de outro agente continua a dela'); a.filhos.at(-1).emit('message', { ok: 4 }); igual(await y, 4, 'e termina');
    certo(await erro(a.ler('frota:nao-existe')) === 'Não achei esta tarefa.', 'cópia que não existe: a frase de quem sabe');
    // Juntar ou descartar apaga a pasta: o Windows não apaga pasta com arquivo aberto, então a leitura dela sai antes.
    const z = erro(a.ler(C, 'origem')), w = a.ler(A); await vira(); const n0 = a.filhos.length; a.soltar(path.resolve('/dados/copias/x')); igual([await z, a.filhos[n0 - 1].morto], ['Leitura parada.', 1], 'soltar a pasta fecha a leitura dela'); await vira();
    igual(a.filhos.at(-1).pedido.base, A, 'soltar uma pasta não mexe na leitura de outra'); a.soltar(path.resolve('/dados/copias/xis')); a.filhos.at(-1).emit('message', { ok: 5 }); igual(await w, 5, 'nem uma de nome parecido');
    // Sem a Frota (app ainda abrindo), a frase é clara e nada trava.
    const s = app({ copias: { [C]: '/dados/copias/x' } }); certo(/Frota/.test(await erro(s.ler(C, 'origem'))) && s.filhos.length === 0, 'cópia sem a Frota pronta: avisa e não lê');
  }
  {
    // Entre pedir e chegar a vez, a cópia pode ter sido juntada, descartada ou ter o .git trocado: quem confere é a Frota, na hora de ler.
    const C = 'frota:abcd-1234', copias = { [C]: '/dados/copias/x' }, a = app({ copias, origem: async () => 'a1b2c3d4' });
    const p = a.ler(A), q = erro(a.ler(C, 'origem')); await vira();
    igual([a.filhos.length, a.conferiu.filter((r) => r === C).length], [1, 1], 'na fila: a pasta foi conferida ao pedir');
    delete copias[C]; a.filhos[0].emit('message', { ok: 1 }); await p;
    igual([await q, a.filhos.length], ['Não achei esta tarefa.', 1], 'a cópia saiu enquanto esperava: a frase da Frota, e nenhum processo aberto');
    copias[C] = '/dados/copias/x'; const r = a.ler(C, 'origem'); await vira(); copias[C] = '/dados/copias/x2'; a.filhos[1].emit('message', { ok: 2 }); igual(await r, 2, 'leu');
    igual(a.conferiu.filter((x) => x === C).length, 4, 'cada leitura confere ao pedir e ao começar');
  }
  {
    // Vigiar o projeto que está na tela, para o mapa se atualizar sozinho.
    const C = 'frota:abcd-1234', a = app({ copias: { [C]: '/dados/copias/x' } });
    igual([await a.vigiar(A), a.vigia.vigiando], [true, A], 'vigia o projeto da tela');
    a.vigia.avisa(7); igual(a.enviados, [['proj:sistema-mexeu', A, 7]], 'mexeu: a tela recebe o nome do projeto e o número');
    igual([await a.vigiar(C), a.vigia.pedidos], [false, [A]], 'a cópia de um agente já é acompanhada pela Frota: sem segundo vigia');
    await a.desvigiar(A); igual([a.vigia.largou, a.vigia.vigiando], [[A], null], 'saiu da tela: larga');
    igual(await a.vigiar(path.resolve('/projetos/sem-lugar')), false, 'o sistema não deixou: a tela fica sabendo');
    certo(await erro(a.cru['proj:sistema-vigiar']({}, A)) === 'Sem permissão.' && await erro(a.cru['proj:sistema-desvigiar']({}, A)) === 'Sem permissão.', 'vigiar: só a janela do app pede');
    certo(await erro(a.vigiar('proibida')) === 'Pasta não liberada.', 'vigiar: pasta sem liberação');
  }
  {
    // Saiu da tela antes de responder à pergunta da pasta: nada fica vigiando sozinho.
    let responde; const a = app({ pergunta: new Promise((ok) => { responde = ok; }) }), p = a.vigiar(A); await a.desvigiar(A); responde();
    igual([await p, a.vigia.pedidos], [false, []], 'saiu antes de permitir: não começa a vigiar');
    // a tela monta, desmonta e monta de novo num instante: vale a última
    const b = app(), l = [b.vigiar(A), b.desvigiar(A), b.vigiar(A)]; await Promise.all(l); igual([await l[2], b.vigia.vigiando], [true, A], 'montou de novo: vigia');
    const c = app(), m = [c.vigiar(A), c.vigiar(B), c.desvigiar(A)]; igual([await m[1], c.vigia.vigiando], [true, B], 'trocou de projeto: a saída do antigo não larga o novo');
    c.soltar(B); igual(c.vigia.vigiando, null, 'a pasta vai ser apagada: o vigia dela sai antes');
  }
  if (erros.length) { console.log(erros.join('\n')); console.log(`\npor-dentro-processo: ${n - erros.length} ok, ${erros.length} falha(s)`); process.exit(1); }
  console.log(`por-dentro-processo: ${n} verificações ok`);
})();
