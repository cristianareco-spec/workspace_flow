// Retratos das telas (0.43): a fila, a memória e o disco de electron/retratos.cjs, com uma câmera de mentira no lugar da
// janela escondida. Confere: só endereço deste computador entra, uma foto por vez e na ordem, o que vai para a tela, o que
// fica guardado no disco, o pedido novo que toma o lugar do antigo, o projeto que parou de responder, a página que tenta
// sair do computador, e a faxina que só apaga fotos velhas. A câmera de verdade é conferida no app (telas-projeto-app-0.43).
// Uso: node tests/retratos-0.43.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const R = createRequire(import.meta.url)('../electron/retratos.cjs');
let n = 0; const erros = [];
const certo = (c, nome, veio) => { n++; if (!c) erros.push(`FALHOU: ${nome}${veio === undefined ? '' : `\n   veio: ${JSON.stringify(veio)?.slice(0, 600)}`}`); };
const igual = (a, b, nome) => certo(JSON.stringify(a) === JSON.stringify(b), nome, a);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-retratos-')), dorme = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- só endereço deste computador ---------- */
for (const u of ['http://localhost:3000/', 'https://localhost/painel', 'http://127.0.0.1:5173/a?b=1', 'http://[::1]:8080/', 'http://app.localhost:3000/x']) certo(R.local(u) !== '', `aceita ${u}`);
for (const u of ['https://exemplo.com/', 'http://localhost.exemplo.com/', 'http://127.0.0.1.nip.io/', 'http://usuario:senha@localhost:3000/', 'file:///etc/passwd', 'javascript:alert(1)', 'data:text/html,oi', 'ftp://localhost/', 'localhost:3000', '', null, undefined, 'http://192.168.0.10:3000/', 'http://0.0.0.0:3000/']) igual(R.local(u), '', `recusa ${String(u)}`);
{
  const muitos = Array.from({ length: 90 }, (_, i) => ({ id: `tela:/t${i}`, url: `http://localhost:3000/t${i}` }));
  igual(R.pedidos(muitos).length, R.MAX_TELAS, 'no máximo sessenta telas por pedido');
  igual(R.pedidos([{ id: 'a', url: 'http://localhost:1/' }, { id: 'a', url: 'http://localhost:1/de-novo' }, { id: 'b', url: 'https://fora.com/' }, { id: '', url: 'http://localhost:1/' }, { id: 'x'.repeat(500), url: 'http://localhost:1/' }, null, 'texto', { id: 7, url: 'http://localhost:1/' }]), [{ id: 'a', url: 'http://localhost:1/' }], 'o pedido repetido, o de fora e o malformado ficam de fora');
  igual(R.pedidos('nada'), [], 'o que não é lista vira lista vazia'); igual(R.pedidos(undefined), [], 'sem pedido, lista vazia');
}

/* ---------- duas fotos pequenas: mudou ou não ---------- */
{
  const a = Buffer.alloc(24 * 15 * 4, 200), igualzinha = Buffer.from(a), ruido = Buffer.from(a), bloco = Buffer.from(a), cursor = Buffer.from(a);
  for (let i = 0; i < ruido.length; i += 7) ruido[i] += 2; // a mesma tela, com o chiado de sempre
  for (let i = 0; i < 4; i++) cursor[i] = 0; // um ponto só (um cursor piscando)
  for (let i = 0; i < 400; i++) bloco[i] = 20; // um pedaço inteiro da tela
  certo(!R.difere(a, igualzinha), 'a mesma foto não mudou'); certo(!R.difere(a, ruido), 'um chiado leve não é mudança'); certo(!R.difere(a, cursor), 'um ponto só não é mudança');
  certo(R.difere(a, bloco), 'um bloco diferente é mudança'); certo(!R.difere(a, Buffer.alloc(10)), 'tamanhos diferentes não se comparam'); certo(!R.difere(undefined, a), 'sem a foto de antes, não há o que comparar');
}

/* ---------- a câmera de mentira ---------- */
const jpg = (t) => Buffer.from(`foto de ${t}`), marca = (v) => Buffer.alloc(24 * 15 * 4, v);
function camera(respostas = {}) {
  const c = { pedidos: [], pressas: [], comecos: [], abertas: 0, maximo: 0, fechou: 0, demora: 5, respostas,
    async tirar(url, o) { c.pedidos.push(url); c.pressas.push(!!o?.pressa); c.comecos.push(o?.comeco ?? ''); c.abertas++; c.maximo = Math.max(c.maximo, c.abertas); await dorme(c.demora); c.abertas--; const r = c.respostas[url]; if (r instanceof Error) throw r; return typeof r === 'function' ? r() : r ?? { jpg: jpg(url), marca: marca(100) }; },
    fechar() { c.fechou++; } };
  return c;
}
const U = (p) => `http://localhost:3000${p}`, itens = (...ps) => ps.map((p) => ({ id: `tela:${p}`, url: U(p) }));
const dado = (foto) => Buffer.from(String(foto).split(',')[1] ?? '', 'base64').toString();

/* ---------- uma rodada comum ---------- */
{
  const c = camera(), avisos = [], m = R.criar({ camera: c, pasta: path.join(dir, 'a'), avisa: (quem, id, r) => avisos.push([quem, id, r.andando ? 'andando' : r.foto ? 'foto' : 'sem']), agora: () => 1000 });
  igual(await m.ver('/proj/um'), {}, 'projeto novo: nenhuma foto guardada');
  const fim = await m.tirar('/proj/um', 'UM', itens('/', '/clientes', '/entrar'));
  igual(fim, { total: 3, feitos: 3 }, 'a rodada responde quando termina, com a conta');
  igual(c.pedidos, [U('/'), U('/clientes'), U('/entrar')], 'fotografa na ordem pedida'); igual(c.maximo, 1, 'uma tela por vez');
  igual(avisos, [['UM', 'tela:/', 'andando'], ['UM', 'tela:/', 'foto'], ['UM', 'tela:/clientes', 'andando'], ['UM', 'tela:/clientes', 'foto'], ['UM', 'tela:/entrar', 'andando'], ['UM', 'tela:/entrar', 'foto']], 'avisa a tela antes e depois de cada foto');
  certo(c.fechou >= 1, 'no fim, a janela escondida fecha');
  const v = await m.ver('/proj/um');
  igual(Object.keys(v), ['tela:/', 'tela:/clientes', 'tela:/entrar'], 'as três ficam na memória');
  igual([dado(v['tela:/clientes'].foto), v['tela:/clientes'].quando, v['tela:/clientes'].url], [`foto de ${U('/clientes')}`, 1000, U('/clientes')], 'cada uma com a foto, a hora e o endereço');
  certo(/^data:image\/jpeg;base64,/.test(v['tela:/'].foto), 'a foto vai para a tela como imagem JPEG');
  // outro programa do trama, amanhã: as fotos vêm do disco
  const m2 = R.criar({ camera: camera(), pasta: path.join(dir, 'a') }), v2 = await m2.ver('/proj/um');
  igual([Object.keys(v2).length, dado(v2['tela:/entrar'].foto), v2['tela:/entrar'].quando], [3, `foto de ${U('/entrar')}`, 1000], 'depois de fechar e abrir, as fotos voltam do disco');
  igual(await m2.ver('/proj/outro'), {}, 'e as de um projeto não aparecem em outro');
  certo(fs.readdirSync(path.join(dir, 'a')).every((x) => /^[0-9a-f]{16}$/.test(x)), 'no disco, o nome da pasta não revela o caminho do projeto', fs.readdirSync(path.join(dir, 'a')));
  igual(await m.tirar('/proj/um', 'UM', []), { total: 0, feitos: 0 }, 'pedido vazio termina na hora');
}

/* ---------- o que a câmera conta de cada tela ---------- */
{
  const c = camera({ [U('/painel')]: { jpg: jpg('painel'), marca: marca(1), foi: '/entrar' }, [U('/sair')]: { fora: 'contas.exemplo.com' }, [U('/nada')]: { jpg: jpg('nada'), marca: marca(1), status: 404 }, [U('/ok')]: { jpg: jpg('ok'), marca: marca(1), status: 200 }, [U('/quebra')]: new Error('A foto saiu vazia.') });
  const m = R.criar({ camera: c, pasta: path.join(dir, 'b'), agora: () => 5 });
  igual(await m.tirar('/p', 'P', itens('/painel', '/sair', '/nada', '/ok', '/quebra')), { total: 5, feitos: 3 }, 'conta só as fotos que saíram');
  const v = await m.ver('/p');
  igual(v['tela:/painel'].foi, '/entrar', 'a tela que mandou para outra conta para qual');
  igual([v['tela:/sair'].foto, v['tela:/sair'].fora, v['tela:/sair'].quando], ['', 'contas.exemplo.com', 0], 'a que tentou sair do computador fica sem foto, e diz para onde ia');
  igual(v['tela:/nada'].status, 404, 'a que não existe guarda o motivo'); certo(!('status' in v['tela:/ok']), 'a que abriu bem não guarda número nenhum', v['tela:/ok']);
  igual([v['tela:/quebra'].foto, v['tela:/quebra'].erro], ['', 'A foto saiu vazia.'], 'a que deu erro diz o erro');
  // a foto de antes continua quando a nova falha; some quando a tela passa a sair do computador
  c.respostas[U('/ok')] = new Error('A tela demorou demais para abrir.'); c.respostas[U('/painel')] = { fora: 'fora.com' };
  await m.tirar('/p', 'P', itens('/ok', '/painel'));
  const w = await m.ver('/p');
  igual([dado(w['tela:/ok'].foto), w['tela:/ok'].erro, w['tela:/ok'].quando], ['foto de ok', 'A tela demorou demais para abrir.', 5], 'se a foto nova falha, a de antes continua, com o aviso');
  igual([w['tela:/painel'].foto, w['tela:/painel'].fora], ['', 'fora.com'], 'se a tela passou a sair do computador, a foto antiga some');
  // a foto que ficou continua contando o que contava: para onde a tela mandou, para onde tentou sair, o motivo
  c.respostas[U('/vai')] = { jpg: jpg('vai'), marca: marca(1), foi: '/entrar', fora: 'pagamentos.exemplo.com', status: 404 };
  await m.tirar('/p', 'P', itens('/vai')); c.respostas[U('/vai')] = new Error('A tela demorou demais para abrir.'); await m.tirar('/p', 'P', itens('/vai'));
  { const z = (await m.ver('/p'))['tela:/vai']; igual([dado(z.foto), z.foi, z.fora, z.status, z.erro], ['foto de vai', '/entrar', 'pagamentos.exemplo.com', 404, 'A tela demorou demais para abrir.'], 'a foto que ficou continua dizendo para onde a tela mandou e para onde tentou sair'); }
  const d = await R.criar({ camera: camera(), pasta: path.join(dir, 'b') }).ver('/p');
  igual([d['tela:/sair'].fora, d['tela:/nada'].status, 'erro' in d['tela:/quebra']], ['contas.exemplo.com', 404, false], 'o disco guarda para onde ia e o motivo, e não guarda o erro de uma vez');
}

/* ---------- mudou de cara ---------- */
{
  let v = 10; const c = camera({ [U('/')]: () => ({ jpg: jpg('a'), marca: marca(v) }) }), avisos = [], m = R.criar({ camera: c, pasta: path.join(dir, 'c'), avisa: (_q, _id, r) => { if (!r.andando) avisos.push(!!r.mudou); } });
  await m.tirar('/p', 'P', itens('/')); await m.tirar('/p', 'P', itens('/')); v = 200; await m.tirar('/p', 'P', itens('/')); await m.tirar('/p', 'P', itens('/'));
  igual(avisos, [false, false, true, false], 'só avisa que mudou quando a foto nova é diferente da anterior');
  certo(!('mudou' in JSON.parse(fs.readFileSync(path.join(dir, 'c', fs.readdirSync(path.join(dir, 'c'))[0], 'indice.json'), 'utf8')).itens['tela:/']), 'e isso não vai para o disco');
}

/* ---------- o pedido novo toma o lugar do antigo; parar larga o que esperava ---------- */
{
  const c = camera(); c.demora = 30; const m = R.criar({ camera: c, pasta: path.join(dir, 'd') });
  const a = m.tirar('/p', 'P', itens('/1', '/2', '/3', '/4')); await dorme(10);
  const b = m.tirar('/p', 'P', itens('/9')), outro = m.tirar('/q', 'Q', itens('/7'));
  igual(await a, { total: 4, feitos: 1, parou: 'trocado' }, 'o pedido antigo termina a foto que estava tirando e larga o resto');
  igual(await b, { total: 1, feitos: 1 }, 'o novo é atendido inteiro'); igual(await outro, { total: 1, feitos: 1 }, 'e o de outro projeto não é largado');
  igual(c.pedidos, [U('/1'), U('/9'), U('/7')], 'ninguém fotografa o que foi largado');
  igual(c.maximo, 1, 'mesmo com pedidos chegando no meio, é uma foto por vez');
  const p = m.tirar('/p', 'P', itens('/a', '/b', '/c')); await dorme(10); m.parar('/p');
  igual(await p, { total: 3, feitos: 1, parou: 'parado' }, 'parar deixa terminar a foto do momento e larga as outras');
}

/* ---------- o pedido que entra na fila sem largar ninguém: uma tela só, a pedido da pessoa ---------- */
{
  const c = camera(); c.demora = 30; const m = R.criar({ camera: c, pasta: path.join(dir, 'j') });
  const a = m.tirar('/p', 'P', itens('/1', '/2', '/3')); await dorme(10);
  const b = m.tirar('/p', 'P', itens('/9'), true), de = m.tirar('/p', 'P', itens('/3'), true);
  igual(await a, { total: 3, feitos: 2 }, 'a rodada em curso segue até o fim; só a tela pedida de novo sai dela, sem contar como trocada');
  igual([await b, await de], [{ total: 1, feitos: 1 }, { total: 1, feitos: 1 }], 'os pedidos que entraram na fila são atendidos');
  igual(c.pedidos, [U('/1'), U('/2'), U('/9'), U('/3')], 'cada tela é fotografada uma vez só, na ordem da fila'); igual(c.maximo, 1, 'e continua sendo uma foto por vez');
}

/* ---------- o projeto parou de responder ---------- */
{
  const mudo = () => Object.assign(new Error('ERR_CONNECTION_REFUSED (-102)'), { calado: true });
  const c = camera({ [U('/2')]: mudo(), [U('/3')]: mudo() }), m = R.criar({ camera: c, pasta: path.join(dir, 'e') });
  igual(await m.tirar('/p', 'P', itens('/1', '/2', '/3', '/4', '/5')), { total: 5, feitos: 1, parou: 'sem-resposta' }, 'duas telas seguidas sem resposta: a rodada para');
  igual(c.pedidos, [U('/1'), U('/2'), U('/3')], 'e não insiste nas outras');
  igual((await m.ver('/p'))['tela:/2'].erro, 'O projeto não respondeu.', 'a tela diz o motivo em palavras simples');
  // uma falha só, no meio, não para ninguém
  const c2 = camera({ [U('/2')]: mudo() }), m2 = R.criar({ camera: c2, pasta: path.join(dir, 'e2') });
  igual(await m2.tirar('/p', 'P', itens('/1', '/2', '/3')), { total: 3, feitos: 2 }, 'uma tela sem resposta entre duas que respondem não para a rodada');
}

/* ---------- as fotos eram de outro projeto: esquecer ---------- */
{
  const c = camera(), avisos = [], pasta = path.join(dir, 'esq'), m = R.criar({ camera: c, pasta, avisa: (quem, id, r) => { if (!r.andando) avisos.push(id); } });
  await m.tirar('/p', 'P', itens('/1', '/2')); await m.tirar('/outro', 'O', itens('/1'));
  igual([Object.keys(await m.ver('/p')).length, fs.readdirSync(pasta).length], [2, 2], 'dois projetos com fotos guardadas');
  await m.esquecer('/p');
  igual([await m.ver('/p'), Object.keys(await m.ver('/outro')).length, fs.readdirSync(pasta).length], [{}, 1, 1], 'esquecer um projeto apaga as fotos dele da memória e do disco, e só as dele');
  igual(await R.criar({ camera: camera(), pasta }).ver('/p'), {}, 'amanhã, ao abrir o trama, elas não voltam');
  // no meio de uma rodada: a foto que estava sendo tirada não é guardada nem mostrada, e o resto da fila é largado
  c.demora = 40; avisos.length = 0; c.pedidos.length = 0;
  const rodada = m.tirar('/p', 'P', itens('/1', '/2', '/3')); await dorme(15);
  await m.esquecer('/p');
  igual(await rodada, { total: 3, feitos: 0, parou: 'parado' }, 'a rodada em curso para');
  igual([c.pedidos, avisos, await m.ver('/p')], [[U('/1')], [], {}], 'a foto que estava no meio não aparece na tela nem fica guardada, e as outras nem são tiradas');
  // e o projeto volta a ser fotografado normalmente depois
  c.demora = 5; igual(await m.tirar('/p', 'P', itens('/1')), { total: 1, feitos: 1 }, 'depois de esquecer, uma rodada nova funciona');
  igual(Object.keys(await m.ver('/p')), ['tela:/1'], 'e a foto nova fica guardada');
}

/* ---------- a tela que demora demais não segura as outras ---------- */
{
  const lenta = () => Object.assign(new Error('A tela demorou demais para abrir.'), { lento: true });
  const c = camera({ [U('/2')]: lenta(), [U('/3')]: lenta() }), m = R.criar({ camera: c, pasta: path.join(dir, 'l1') });
  igual(await m.tirar('/p', 'P', itens('/1', '/2', '/3', '/4', '/5')), { total: 5, feitos: 3 }, 'duas telas lentas seguidas não param a rodada');
  igual(c.pressas, [false, false, false, true, false], 'depois de duas lentas seguidas, a próxima ganha um prazo curto; quando uma responde, a paciência volta');
  igual((await m.ver('/p'))['tela:/2'].erro, 'A tela demorou demais para abrir.', 'a tela lenta diz o motivo');
  const todas = Object.fromEntries(['/1', '/2', '/3', '/4', '/5', '/6', '/7', '/8'].map((x) => [U(x), lenta()])), c2 = camera(todas), m2 = R.criar({ camera: c2, pasta: path.join(dir, 'l2') });
  igual(await m2.tirar('/p', 'P', itens('/1', '/2', '/3', '/4', '/5', '/6', '/7', '/8')), { total: 8, feitos: 0, parou: 'sem-resposta' }, 'seis lentas seguidas: o projeto não está respondendo, e a rodada para');
  igual(c2.pedidos.length, 6, 'e não insiste nas outras');
}

/* ---------- sem a janela do trama, ninguém vê as fotos: a fila para ---------- */
{
  let aberto = true; const c = camera(); c.demora = 30; const m = R.criar({ camera: c, pasta: path.join(dir, 'v'), vivo: () => aberto });
  const a = m.tirar('/p', 'P', itens('/1', '/2', '/3')); await dorme(10); aberto = false;
  igual(await a, { total: 3, feitos: 1, parou: 'parado' }, 'a janela do trama fechou no meio: termina a foto do momento e larga as outras');
  igual(c.pedidos, [U('/1')], 'a câmera não abre mais nenhuma tela');
  aberto = true; igual(await m.tirar('/p', 'P', itens('/2')), { total: 1, feitos: 1 }, 'com a janela de volta, a fila anda de novo');
}

/* ---------- a guarda das fotos: as mais novas ficam, e nada some no meio de uma rodada ---------- */
{
  // mais telas do que cabe guardar: ficam as mais novas, e a foto das que saem é apagada
  let t = 0; const pasta = path.join(dir, 'g1'), m = R.criar({ camera: camera(), pasta, agora: () => ++t }), muitas = Array.from({ length: 130 }, (_, i) => `/t${i}`);
  await m.tirar('/p', 'P', itens(...muitas));
  const sub = path.join(pasta, fs.readdirSync(pasta)[0]), guardadas = Object.keys(JSON.parse(fs.readFileSync(path.join(sub, 'indice.json'), 'utf8')).itens);
  igual([guardadas.length, guardadas.includes('tela:/t129'), guardadas.includes('tela:/t0')], [R.MAX_TELAS * 2, true, false], 'o índice guarda as mais novas, e larga as mais antigas');
  igual(fs.readdirSync(sub).filter((x) => x.endsWith('.jpg')).length, R.MAX_TELAS * 2, 'a foto de quem saiu do índice é apagada do disco');
  const v = await R.criar({ camera: camera(), pasta }).ver('/p');
  igual([Object.keys(v).length, !!v['tela:/t129']?.foto, 'tela:/t0' in v], [R.MAX_TELAS * 2, true, false], 'e ao abrir de novo voltam as mais novas');
  // um índice antigo, maior que o limite e fora de ordem: também voltam as mais novas
  const ix = JSON.parse(fs.readFileSync(path.join(sub, 'indice.json'), 'utf8')); for (let i = 0; i < 40; i++) ix.itens = { [`tela:/velha${i}`]: { quando: -5, url: U(`/velha${i}`) }, ...ix.itens };
  fs.writeFileSync(path.join(sub, 'indice.json'), JSON.stringify(ix));
  const v2 = await R.criar({ camera: camera(), pasta }).ver('/p');
  igual([Object.keys(v2).length, 'tela:/t129' in v2, Object.keys(v2).some((k) => k.startsWith('tela:/velha'))], [R.MAX_TELAS * 2, true, false], 'de um índice grande demais, entram as fotos mais novas');
}
{
  // a foto que está sendo tirada não perde o lugar quando a pessoa olha outros projetos
  const pasta = path.join(dir, 'g2'), c = camera(); c.demora = 60; const m = R.criar({ camera: c, pasta });
  const a = m.tirar('/p1', 'P1', itens('/1')); await dorme(10);
  for (const outro of ['/p2', '/p3', '/p4', '/p5', '/p6']) await m.ver(outro);
  igual(await a, { total: 1, feitos: 1 }, 'a rodada termina');
  certo(!!(await m.ver('/p1'))['tela:/1']?.foto, 'a foto continua na memória', Object.keys(await m.ver('/p1')));
  certo(!!(await R.criar({ camera: camera(), pasta }).ver('/p1'))['tela:/1']?.foto, 'e foi para o disco, com o índice');
}
{
  // a faxina passa no meio da primeira rodada de um projeto: a pasta ainda não tem índice, mas não é lixo
  const pasta = path.join(dir, 'g3'), c = camera(); c.demora = 50; const m = R.criar({ camera: c, pasta });
  const a = m.tirar('/novo', 'N', itens('/1', '/2')); await dorme(75); await m.faxina();
  igual(await a, { total: 2, feitos: 2 }, 'a rodada termina');
  const v = await R.criar({ camera: camera(), pasta }).ver('/novo');
  igual([!!v['tela:/1']?.foto, !!v['tela:/2']?.foto], [true, true], 'as duas fotos estão no disco: a faxina não apagou a pasta no meio');
  // e uma pasta sem índice, parada há meses, continua sendo lixo
  const orfa = path.join(pasta, '0123456789abcdef'); fs.mkdirSync(orfa); fs.writeFileSync(path.join(orfa, 'x.jpg'), 'x'); const velho = new Date(Date.now() - 90 * 864e5); fs.utimesSync(path.join(orfa, 'x.jpg'), velho, velho); fs.utimesSync(orfa, velho, velho);
  await m.faxina(); certo(!fs.existsSync(orfa), 'pasta sem índice e parada há meses é apagada');
}

/* ---------- o que vem da página tem tamanho ---------- */
{
  igual(R.pedidos([{ id: 'a', url: `http://localhost:1/${'x'.repeat(3000)}` }, { id: 'b', url: 'http://localhost:1/b' }]).map((x) => x.id), ['b'], 'endereço grande demais nem entra na fila');
  const c = camera({ [U('/longa')]: { jpg: jpg('longa'), marca: marca(1), foi: `/${'a'.repeat(5000)}`, fora: `${'b'.repeat(900)}.exemplo.com` } }), pasta = path.join(dir, 'k'), m = R.criar({ camera: c, pasta });
  await m.tirar('/p', 'P', itens('/longa')); const z = (await m.ver('/p'))['tela:/longa'];
  certo(z.foi.length <= 300 && z.fora.length <= 300, 'o caminho e o site que a página conta chegam cortados', [z.foi.length, z.fora.length]);
  certo(fs.statSync(path.join(pasta, fs.readdirSync(pasta)[0], 'indice.json')).size < 2000, 'e o índice no disco não incha');
}

/* ---------- a faxina só apaga fotos velhas, e só na pasta das fotos ---------- */
{
  const pasta = path.join(dir, 'f'), dia = 864e5, agora = 100 * dia, m = R.criar({ camera: camera(), pasta, agora: () => agora });
  await m.tirar('/novo', 'N', itens('/')); await m.tirar('/velho', 'V', itens('/'));
  const [x, y] = fs.readdirSync(pasta), velho = JSON.stringify(JSON.parse(fs.readFileSync(path.join(pasta, x, 'indice.json'), 'utf8')).itens).includes('localhost') ? x : y;
  fs.utimesSync(path.join(pasta, velho, 'indice.json'), new Date(agora - 60 * dia), new Date(agora - 60 * dia)); fs.utimesSync(path.join(pasta, [x, y].find((k) => k !== velho), 'indice.json'), new Date(agora - dia), new Date(agora - dia));
  fs.mkdirSync(path.join(pasta, 'minha-pasta')); fs.writeFileSync(path.join(pasta, 'minha-pasta', 'nota.txt'), 'não é foto'); fs.writeFileSync(path.join(pasta, 'solto.txt'), 'x');
  // quem tirou as fotos está com os dois projetos na memória: para ele, estão em uso, e nada é apagado
  await m.faxina(); igual(fs.readdirSync(pasta).length, 4, 'o projeto que está aberto agora não perde as fotos, mesmo antigas');
  // noutro dia, com o trama aberto de novo, a faxina passa
  await R.criar({ camera: camera(), pasta, agora: () => agora }).faxina();
  igual(fs.readdirSync(pasta).sort(), [[x, y].find((k) => k !== velho), 'minha-pasta', 'solto.txt'].sort(), 'a pasta parada há dois meses some; a recente e o que não é do trama ficam');
  await R.criar({ camera: camera(), pasta: path.join(dir, 'nao-existe') }).faxina(); certo(true, 'faxina sem pasta não quebra');
}

/* ---------- a ligação com o app: quem pode pedir e o que é conferido ---------- */
{
  const maos = {}, enviados = [], c = camera();
  const m = R.setup({ ipcMain: { handle: (nome, f) => { maos[nome] = f; } }, trusted: (e) => { if (!e.dono) throw new Error('Sem permissão.'); }, ensure: async (root) => { if (root !== '/proj/liberado') throw new Error('Pasta não liberada.'); return '/proj/liberado'; }, send: (...a) => enviados.push(a), userData: path.join(dir, 'g'), camera: c });
  igual(Object.keys(maos).sort(), ['telas:retratar', 'telas:retratos', 'telas:retratos-esquecer', 'telas:retratos-parar'], 'quatro pedidos, e mais nenhum');
  const falha = async (f) => { try { await f(); return ''; } catch (e) { return e.message; } };
  igual(await falha(() => maos['telas:retratar']({ dono: false }, '/proj/liberado', itens('/'))), 'Sem permissão.', 'só a janela do trama pode pedir');
  igual(await falha(() => maos['telas:retratar']({ dono: true }, '/outra/pasta', itens('/'))), 'Pasta não liberada.', 'e só de uma pasta que a pessoa abriu');
  igual(await falha(() => maos['telas:retratos']({ dono: true }, 'frota:abc')), 'Os retratos são do projeto, não da cópia de um agente.', 'a cópia de um agente não tem retrato próprio');
  igual([await falha(() => maos['telas:retratos-esquecer']({ dono: false }, '/proj/liberado')), await falha(() => maos['telas:retratos-esquecer']({ dono: true }, '/outra/pasta'))], ['Sem permissão.', 'Pasta não liberada.'], 'esquecer as fotos passa pelas mesmas duas portas');
  igual(await maos['telas:retratar']({ dono: true }, '/proj/liberado', [...itens('/'), { id: 'tela:/fora', url: 'https://exemplo.com/' }, { id: 'tela:/arquivo', url: 'file:///etc/passwd' }]), { total: 1, feitos: 1 }, 'endereço de fora do computador nem entra na fila');
  igual(c.pedidos, [U('/')], 'a câmera só recebeu o endereço local');
  igual(enviados.map((a) => [a[0], a[1], a[2], a[3].andando ? 'andando' : 'foto']), [['telas:retrato', '/proj/liberado', 'tela:/', 'andando'], ['telas:retrato', '/proj/liberado', 'tela:/', 'foto']], 'a tela recebe cada foto pelo nome do projeto que ela pediu');
  igual(Object.keys(await maos['telas:retratos']({ dono: true }, '/proj/liberado')), ['tela:/'], 'e pode pedir as que já existem');
  // o começo do projeto vem junto do pedido, é conferido aqui, e segue até a câmera
  c.pedidos.length = 0; c.comecos.length = 0;
  igual(await maos['telas:retratar']({ dono: true }, '/proj/liberado', [{ id: 'tela:/', url: U('/sair/') }, { id: 'tela:/sair', url: U('/sair/sair') }], false, '/sair'), { total: 1, feitos: 1 }, 'num projeto servido em /sair, a entrada dele ganha retrato e a tela de sair não');
  igual([c.pedidos, c.comecos], [[U('/sair/')], ['/sair']], 'e a câmera recebe o começo do projeto junto do endereço');
  igual(await maos['telas:retratar']({ dono: true }, '/proj/liberado', [{ id: 'tela:/', url: U('/sair/') }], false, '/../sair'), { total: 0, feitos: 0 }, 'um começo torto não vale: a regra de sempre continua');
  igual(await maos['telas:retratos-parar']({ dono: true }, '/proj/liberado'), undefined, 'parar não devolve nada'); void m;
}

/* ---------- a tela de sair não entra na fila, e a câmera usa a sessão do Editor de telas ---------- */
{
  igual(R.pedidos([{ id: 'a', url: 'http://localhost:1/' }, { id: 'b', url: 'http://localhost:1/sair' }, { id: 'c', url: 'http://localhost:1/conta/logout?x=1' }, { id: 'd', url: 'http://localhost:1/saida' }]).map((x) => x.id), ['a', 'd'], 'endereço que encerra a sessão não é fotografado, nem se a tela pedir');
  for (const u of ['/encerrarsessao', '/encerrar-sessao', '/encerrar_sessão', '/Logout', '/conta/signout.php']) certo(R.encerra(`http://localhost:1${u}`), `${u} é tela de sair`);
  for (const u of ['/encerrar', '/sessao', '/sair-do-grupo', '/logoutros']) certo(!R.encerra(`http://localhost:1${u}`), `${u} não é tela de sair`);
  // o projeto servido num caminho: o começo dele não é uma tela. Um projeto servido em /sair não faz de toda tela uma tela de sair
  const emSair = [{ id: 'tela:/', url: 'http://localhost:5173/sair/' }, { id: 'tela:/clientes', url: 'http://localhost:5173/sair/clientes' }, { id: 'tela:/sair', url: 'http://localhost:5173/sair/sair' }, { id: 'tela:/conta/logout', url: 'http://localhost:5173/sair/conta/logout' }];
  igual(R.pedidos(emSair, '/sair').map((x) => x.id), ['tela:/', 'tela:/clientes'], 'num projeto servido em /sair, as telas dele são fotografadas, e a de sair de verdade continua de fora');
  igual(R.pedidos(emSair).map((x) => x.id), [], 'sem saber o começo do projeto, vale a regra de sempre');
  igual(R.pedidos(emSair, '/sair').map((x) => x.comeco), ['/sair', '/sair'], 'a câmera fica sabendo o começo, para a guarda dela');
  igual(R.pedidos([{ id: 'a', url: 'http://localhost:1/' }]), [{ id: 'a', url: 'http://localhost:1/' }], 'e sem começo o pedido conferido continua igual');
  for (const [u, c, v] of [['/loja/sair', '/loja', true], ['/loja/conta/logout', '/loja', true], ['/sair/clientes', '/sair', false], ['/sair', '/sair', false], ['/sair/', '/sair', false], ['/sair/sair', '/sair', true], ['/sairam/sair', '/sair', true], ['/logout', '/sair', true], ['/sair/clientes', '', true]]) igual(R.encerra(`http://localhost:1${u}`, c), v, `${u}, com o projeto em "${c}": ${v ? 'é' : 'não é'} tela de sair`);
  // o começo que não é um caminho simples não vale: a regra de sempre continua
  for (const torto of ['/sair/..', '//sair', 'sair', '/sair?x', '/sa ir', 7, null, { a: 1 }, '/' + 'x'.repeat(90)]) igual(R.pedidos(emSair.slice(0, 2), torto).length, 0, `começo torto (${JSON.stringify(torto)?.slice(0, 20)}) não muda a regra`);
  const quadro = fs.readFileSync(new URL('../src/components/telas/Quadro.tsx', import.meta.url), 'utf8'), doEditor = /partition: '([^']+)'/.exec(quadro)?.[1];
  certo(!!doEditor && R.PARTITION === doEditor, 'a câmera usa a mesma sessão do Editor de telas: o login feito lá vale para os retratos', [R.PARTITION, doEditor]);
  certo(!['persist:trama-navegador', 'persist:trama-conversas'].includes(R.PARTITION), 'e não a do navegador nem a das conversas: página de projeto não roda com as contas da pessoa', R.PARTITION);
}

fs.rmSync(dir, { recursive: true, force: true });
console.log(erros.length ? `${erros.join('\n')}\nretratos: ${erros.length} de ${n} falharam` : `retratos: ${n} conferências, tudo certo`);
process.exit(erros.length ? 1 : 0);
