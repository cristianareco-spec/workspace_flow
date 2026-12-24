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
  const c = { pedidos: [], abertas: 0, maximo: 0, fechou: 0, demora: 5, respostas,
    async tirar(url) { c.pedidos.push(url); c.abertas++; c.maximo = Math.max(c.maximo, c.abertas); await dorme(c.demora); c.abertas--; const r = c.respostas[url]; if (r instanceof Error) throw r; return typeof r === 'function' ? r() : r ?? { jpg: jpg(url), marca: marca(100) }; },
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

/* ---------- a faxina só apaga fotos velhas, e só na pasta das fotos ---------- */
{
  const pasta = path.join(dir, 'f'), dia = 864e5, agora = 100 * dia, m = R.criar({ camera: camera(), pasta, agora: () => agora });
  await m.tirar('/novo', 'N', itens('/')); await m.tirar('/velho', 'V', itens('/'));
  const [x, y] = fs.readdirSync(pasta), velho = JSON.stringify(JSON.parse(fs.readFileSync(path.join(pasta, x, 'indice.json'), 'utf8')).itens).includes('localhost') ? x : y;
  fs.utimesSync(path.join(pasta, velho, 'indice.json'), new Date(agora - 60 * dia), new Date(agora - 60 * dia)); fs.utimesSync(path.join(pasta, [x, y].find((k) => k !== velho), 'indice.json'), new Date(agora - dia), new Date(agora - dia));
  fs.mkdirSync(path.join(pasta, 'minha-pasta')); fs.writeFileSync(path.join(pasta, 'minha-pasta', 'nota.txt'), 'não é foto'); fs.writeFileSync(path.join(pasta, 'solto.txt'), 'x');
  await m.faxina();
  igual(fs.readdirSync(pasta).sort(), [[x, y].find((k) => k !== velho), 'minha-pasta', 'solto.txt'].sort(), 'a pasta parada há dois meses some; a recente e o que não é do trama ficam');
  await R.criar({ camera: camera(), pasta: path.join(dir, 'nao-existe') }).faxina(); certo(true, 'faxina sem pasta não quebra');
}

/* ---------- a ligação com o app: quem pode pedir e o que é conferido ---------- */
{
  const maos = {}, enviados = [], c = camera();
  const m = R.setup({ ipcMain: { handle: (nome, f) => { maos[nome] = f; } }, trusted: (e) => { if (!e.dono) throw new Error('Sem permissão.'); }, ensure: async (root) => { if (root !== '/proj/liberado') throw new Error('Pasta não liberada.'); return '/proj/liberado'; }, send: (...a) => enviados.push(a), userData: path.join(dir, 'g'), camera: c });
  igual(Object.keys(maos).sort(), ['telas:retratar', 'telas:retratos', 'telas:retratos-parar'], 'três pedidos, e mais nenhum');
  const falha = async (f) => { try { await f(); return ''; } catch (e) { return e.message; } };
  igual(await falha(() => maos['telas:retratar']({ dono: false }, '/proj/liberado', itens('/'))), 'Sem permissão.', 'só a janela do trama pode pedir');
  igual(await falha(() => maos['telas:retratar']({ dono: true }, '/outra/pasta', itens('/'))), 'Pasta não liberada.', 'e só de uma pasta que a pessoa abriu');
  igual(await falha(() => maos['telas:retratos']({ dono: true }, 'frota:abc')), 'Os retratos são do projeto, não da cópia de um agente.', 'a cópia de um agente não tem retrato próprio');
  igual(await maos['telas:retratar']({ dono: true }, '/proj/liberado', [...itens('/'), { id: 'tela:/fora', url: 'https://exemplo.com/' }, { id: 'tela:/arquivo', url: 'file:///etc/passwd' }]), { total: 1, feitos: 1 }, 'endereço de fora do computador nem entra na fila');
  igual(c.pedidos, [U('/')], 'a câmera só recebeu o endereço local');
  igual(enviados.map((a) => [a[0], a[1], a[2], a[3].andando ? 'andando' : 'foto']), [['telas:retrato', '/proj/liberado', 'tela:/', 'andando'], ['telas:retrato', '/proj/liberado', 'tela:/', 'foto']], 'a tela recebe cada foto pelo nome do projeto que ela pediu');
  igual(Object.keys(await maos['telas:retratos']({ dono: true }, '/proj/liberado')), ['tela:/'], 'e pode pedir as que já existem');
  igual(await maos['telas:retratos-parar']({ dono: true }, '/proj/liberado'), undefined, 'parar não devolve nada'); void m;
}

fs.rmSync(dir, { recursive: true, force: true });
console.log(erros.length ? `${erros.join('\n')}\nretratos: ${erros.length} de ${n} falharam` : `retratos: ${n} conferências, tudo certo`);
process.exit(erros.length ? 1 : 0);
