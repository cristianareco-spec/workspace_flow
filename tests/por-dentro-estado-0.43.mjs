// Por dentro (0.43): as leituras em memória. Uma ponte de mentira no lugar do app, com a ordem das respostas na mão do teste.
// Confere: uma leitura por vez, trocar o ponto no meio, parar, erro que não apaga o mapa de antes, não recomeçar sozinha,
// andamento só de quem está lendo, mesmo mapa quando nada mudou, o que é esquecido da memória e a atualização sozinha
// enquanto o código muda (com um relógio de mentira).
// Uso: node tests/por-dentro-estado-0.43.mjs
import { AO_VIVO, criarLeituras, situacaoDe } from '../src/components/pordentro/leituras.ts';

let n = 0; const erros = [];
const certo = (c, nome, veio) => { n++; if (!c) erros.push(`FALHOU: ${nome}${veio === undefined ? '' : `\n   veio: ${JSON.stringify(veio)}`}`); };
const igual = (a, b, nome) => certo(JSON.stringify(a) === JSON.stringify(b), nome, a);
const vira = () => new Promise((r) => setTimeout(r, 0));

const sistema = (...telas) => ({ modo: 'sistema', pecas: telas.map((t) => ({ id: `tela:${t}`, tipo: 'tela', nome: t })), fios: [], lacunas: [] });
const leitura = (s, desde) => ({ sistema: s, arquivos: 3, cortado: false, ms: 10, quando: Date.now(), git: null, mudou: desde ? { desde, arquivos: 0, antigas: [], semDestino: [], fios: { entrou: [], saiu: [] }, pecas: { entrou: [], saiu: [], mudou: [] } } : null });
function ponte() {
  const pedidos = [], paradas = []; let ouve;
  return {
    pedidos, paradas, anda: (...a) => ouve(...a), ouvidos: 0,
    sistema(pasta, antes) { return new Promise((ok, falha) => pedidos.push({ pasta, antes, ok, falha })); },
    async pararSistema(pasta) { paradas.push(pasta); for (const p of pedidos) if (p.pasta === pasta) p.falha(new Error("Error invoking remote method 'proj:sistema': Error: Leitura parada.")); return true; },
    onSistema(cb) { this.ouvidos++; ouve = cb; },
  };
}
const nova = () => { const p = ponte(), l = criarLeituras(p, (e) => `dito: ${e.message}`), de = (x) => l.st.getState()[x]; return { p, l, de, sit: (x) => situacaoDe(x, de(x)) }; };

/* ---------- uma leitura do começo ao fim ---------- */
{
  const { p, l, de, sit } = nova();
  igual([situacaoDe(undefined, undefined), sit('/a')], ['sem-pasta', 'parada'], 'antes de ler');
  const f = l.ler('/a');
  void l.ler('/a');
  igual([sit('/a'), p.pedidos.length], ['lendo', 1], 'pedir duas vezes a mesma leitura faz uma só');
  p.anda('/a', { fase: 'lendo', feito: 1, total: 3 }); p.anda('/b', { fase: 'lendo', feito: 9, total: 9 });
  igual([de('/a').andou.feito, de('/b')], [1, undefined], 'o andamento é só de quem está lendo');
  p.pedidos[0].ok(leitura(sistema('Início', 'Conta'))); await f;
  igual([sit('/a'), de('/a').ix.peca.size, de('/a').andou, de('/a').erro], ['pronta', 2, undefined, undefined], 'leu');
  p.anda('/a', { fase: 'ligando', feito: 3, total: 3 });
  igual(de('/a').andou, undefined, 'andamento atrasado não reabre a leitura');
  igual(p.ouvidos, 1, 'ouve o app uma vez só');
}

/* ---------- ler de novo ---------- */
{
  const { p, l, de } = nova();
  let f = l.ler('/a'); p.pedidos[0].ok(leitura(sistema('Início'))); await f;
  const ix = de('/a').ix, q = de('/a').leitura.quando;
  await new Promise((r) => setTimeout(r, 3));
  f = l.ler('/a');
  certo(de('/a').ix === ix, 'enquanto lê de novo, o mapa de antes continua na tela');
  p.pedidos[1].ok(leitura(sistema('Início'))); await f;
  certo(de('/a').ix === ix && de('/a').leitura.sistema === ix.s && de('/a').leitura.quando > q, 'nada mudou: o mesmo mapa, com a hora nova');
  f = l.ler('/a'); p.pedidos[2].ok(leitura(sistema('Início', 'Nova'))); await f;
  certo(de('/a').ix !== ix && de('/a').ix.peca.size === 2, 'mudou: mapa novo');
}

/* ---------- trocar o ponto de comparação no meio ---------- */
{
  const { p, l, de, sit } = nova();
  const f1 = l.ler('/a', 'aaa'), f2 = l.ler('/a', 'bbb');
  igual([p.paradas, p.pedidos.map((x) => x.antes)], [['/a'], ['aaa', 'bbb']], 'para a de antes e pede a nova');
  await f1; await vira();
  igual([sit('/a'), de('/a').lendo, de('/a').erro, de('/a').parou], ['lendo', { desde: 'bbb' }, undefined, undefined], 'a parada da antiga não derruba a nova');
  p.pedidos[1].ok(leitura(sistema('Início'), 'bbb')); await f2;
  igual([sit('/a'), de('/a').leitura.mudou.desde], ['pronta', 'bbb'], 'vale a última pedida');
}
{
  const { p, l, de } = nova(); p.pararSistema = async () => true; // o app não conseguiu parar a tempo
  const f1 = l.ler('/a', 'aaa'), f2 = l.ler('/a', 'bbb');
  p.pedidos[1].ok(leitura(sistema('B'), 'bbb')); await f2;
  p.pedidos[0].ok(leitura(sistema('A'), 'aaa')); await f1;
  igual([de('/a').leitura.mudou.desde, [...de('/a').ix.peca.keys()]], ['bbb', ['tela:B']], 'resposta velha que chega depois não troca a nova');
}

/* ---------- parar e errar ---------- */
{
  const { p, l, de, sit } = nova();
  let f = l.ler('/a'); l.parar('/a'); await f;
  igual([sit('/a'), de('/a').erro, de('/a').parou], ['parada', undefined, {}], 'parar não é erro');
  f = l.ler('/a'); p.pedidos[1].ok(leitura(sistema('Início'))); await f;
  igual(de('/a').parou, undefined, 'leu depois: esquece que tinha parado');
  f = l.ler('/a', 'zzz'); p.pedidos[2].falha(new Error('Não achei este commit no projeto.')); await f;
  igual([sit('/a'), de('/a').erro, de('/a').parou, de('/a').ix.peca.size], ['pronta', 'dito: Não achei este commit no projeto.', { desde: 'zzz' }, 1], 'o erro aparece e o mapa de antes fica');
  f = l.ler('/a', 'yyy');
  igual([de('/a').erro, de('/a').parou], [undefined, undefined], 'pedir de novo limpa o erro');
  l.parar('/a'); await f;
  igual([sit('/a'), de('/a').parou], ['pronta', { desde: 'yyy' }], 'parou a comparação: volta ao mapa e lembra qual foi');
  l.parar('/a'); l.parar('/nunca');
  igual(p.paradas.length, 2, 'sem leitura acontecendo, parar não faz nada');
  const g = l.ler('/b'); p.pedidos.at(-1).falha(new Error('Pasta não encontrada.')); await g;
  igual(sit('/b'), 'erro', 'a primeira leitura falhou');
}

/* ---------- o que fica na memória ---------- */
{
  const { p, l } = nova(), tem = () => Object.keys(l.st.getState()).sort(), le = async (x) => { const f = l.ler(x); p.pedidos.at(-1).ok(leitura(sistema(x))); await f; };
  const solta = {};
  for (const x of ['/a', '/b', '/c', '/d']) { solta[x] = l.olhar(x); await le(x); }
  igual(tem(), ['/a', '/b', '/c', '/d'], 'à vista ninguém é esquecido, mesmo com quatro projetos no quadro');
  solta['/a'](); solta['/b']();
  igual(tem(), ['/a', '/b', '/c', '/d'], 'duas fora da vista continuam guardadas');
  solta['/c'](); solta['/c']();
  igual(tem(), ['/b', '/c', '/d'], 'a mais velha sai, e soltar duas vezes conta uma');
  const volta = l.olhar('/b'); volta(); solta['/d']();
  igual(tem(), ['/b', '/d'], 'olhar de novo renova');
  const s2 = l.olhar('/d'), s3 = l.olhar('/d'); s2(); await le('/e'); await le('/f');
  igual(tem(), ['/d', '/e', '/f'], 'card e tela mostram a mesma pasta: ela só sai quando os dois fecham');
  s3();
}

/* ---------- ao vivo: o código muda e o mapa acompanha ---------- */
{
  const { ASSENTA, TETO, DESCANSO, VEZES, ERRO } = AO_VIVO;
  function relogio() {
    let t = 1000, id = 0; const l = new Map();
    return { agora: () => t, daqui: (ms, f) => { const k = ++id; l.set(k, { em: t + ms, f }); return () => l.delete(k); }, espera: () => l.size,
      async passa(ms) { const fim = t + ms; for (;;) { const x = [...l].filter(([, v]) => v.em <= fim).sort((a, b) => a[1].em - b[1].em)[0]; if (!x) break; l.delete(x[0]); t = Math.max(t, x[1].em); x[1].f(); await vira(); } t = fim; await vira(); } };
  }
  const viva = () => { const p = ponte(), r = relogio(), l = criarLeituras(p, (e) => `dito: ${e.message}`, r), de = (x) => l.st.getState()[x]; return { p, l, r, de, sit: (x) => situacaoDe(x, de(x)), responde: async (s, desde) => { p.pedidos.at(-1).ok(leitura(s, desde)); await vira(); await vira(); } }; };
  /** Já leu uma vez, com alguém olhando e o sinal "1". */
  const lida = async (op = {}) => { const v = viva(); v.solta = v.l.olhar('/a'); v.l.acompanhar('/a', '1', { desde: 'origem', sozinho: true, ...op }); void v.l.ler('/a', 'origem'); await v.responde(sistema('Início'), 'origem'); return v; };

  {
    const { p, l, r, de, sit, responde } = viva(); l.olhar('/a');
    l.acompanhar('/a', '1', { sozinho: true }); await r.passa(60000);
    igual([p.pedidos.length, sit('/a')], [0, 'parada'], 'antes da primeira leitura, acompanhar não lê por conta própria');
    void l.ler('/a'); await responde(sistema('Início'));
    l.acompanhar('/a', '1', { sozinho: true }); await r.passa(60000);
    igual([p.pedidos.length, de('/a').novo], [1, undefined], 'o mesmo sinal: nada mudou, nada é lido');
  }
  {
    const { p, l, r, de, sit, responde } = await lida(), ix = de('/a').ix; await r.passa(60000);
    l.acompanhar('/a', '2', { desde: 'origem', sozinho: true });
    igual([p.pedidos.length, de('/a').novo], [1, true], 'mudou: avisa na hora e espera assentar');
    await r.passa(ASSENTA - 1); igual(p.pedidos.length, 1, 'ainda esperando'); await r.passa(1);
    igual([p.pedidos.length, p.pedidos.at(-1).antes, sit('/a'), de('/a').lendo], [2, 'origem', 'pronta', { desde: 'origem', sozinho: true }], 'lê sozinho, comparando com o mesmo ponto, e a tela continua pronta');
    certo(de('/a').ix === ix, 'o mapa de antes fica na tela enquanto isso');
    await responde(sistema('Início', 'Nova'), 'origem');
    igual([de('/a').ix.peca.size, de('/a').novo, de('/a').lendo, r.espera()], [2, undefined, undefined, 0], 'o mapa novo entra e não sobra nada marcado para depois');
  }
  {
    const { p, l, r, responde } = await lida(); await r.passa(60000);
    for (let i = 2; i < 6; i++) { l.acompanhar('/a', `${i}`, { desde: 'origem', sozinho: true }); await r.passa(ASSENTA - 100); }
    igual(p.pedidos.length, 1, 'mudanças seguidas: espera a última'); await r.passa(200); igual(p.pedidos.length, 2, 'e lê uma vez só'); await responde(sistema('B'), 'origem');
    await r.passa(60000); let k = 10; const t0 = r.agora();
    while (p.pedidos.length === 2 && r.agora() - t0 < 60000) { l.acompanhar('/a', `${k++}`, { desde: 'origem', sozinho: true }); await r.passa(200); }
    certo(p.pedidos.length === 3 && r.agora() - t0 <= TETO + 200, 'o agente não para de escrever: lê assim mesmo, sem esperar para sempre', r.agora() - t0);
  }
  {
    const { p, l, r, responde } = await lida(); await r.passa(60000);
    l.acompanhar('/a', '2', { desde: 'origem', sozinho: true }); await r.passa(ASSENTA); await r.passa(4000); // esta leitura leva 4 s
    l.acompanhar('/a', '3', { desde: 'origem', sozinho: true }); await r.passa(100); igual([p.pedidos.length, p.paradas.length], [2, 0], 'mudou durante a leitura: não interrompe');
    await responde(sistema('B'), 'origem'); const fim = r.agora();
    while (p.pedidos.length === 2 && r.agora() - fim < 120000) await r.passa(100);
    const demorou = r.agora() - fim; certo(demorou >= 4000 * VEZES && demorou <= 4100 * VEZES + 200, 'depois lê de novo, com descanso conforme o tamanho do projeto', demorou);
    await responde(sistema('C'), 'origem'); await r.passa(120000); igual(p.pedidos.length, 3, 'e para aí');
    l.acompanhar('/a', '4', { desde: 'origem', sozinho: true }); await r.passa(ASSENTA); await responde(sistema('D'), 'origem'); l.acompanhar('/a', '5', { desde: 'origem', sozinho: true });
    await r.passa(DESCANSO - 10); igual(p.pedidos.length, 4, 'projeto pequeno também descansa'); await r.passa(20); igual(p.pedidos.length, 5, 'mas pouco');
  }
  {
    const { p, l, r, de, solta, responde } = await lida(); await r.passa(60000);
    solta(); l.acompanhar('/a', '2', { desde: 'origem', sozinho: true }); await r.passa(60000);
    igual([p.pedidos.length, de('/a').novo], [1, true], 'ninguém olhando: não gasta o computador');
    l.olhar('/a'); await r.passa(ASSENTA); igual(p.pedidos.length, 2, 'voltou a olhar: atualiza'); await responde(sistema('B'), 'origem'); igual(de('/a').novo, undefined, 'e fica em dia');
  }
  {
    const { p, l, r, de, responde } = await lida({ sozinho: false }); await r.passa(60000);
    l.acompanhar('/a', '2', { desde: 'origem', sozinho: false }); await r.passa(60000);
    igual([p.pedidos.length, de('/a').novo], [1, true], 'modo leve: só avisa que mudou');
    void l.ler('/a', 'origem'); igual(situacaoDe('/a', de('/a')), 'lendo', 'e lê quando a pessoa pede'); await responde(sistema('B'), 'origem'); igual(de('/a').novo, undefined, 'em dia');
    l.acompanhar('/a', '3', { desde: 'origem', sozinho: false }); await r.passa(60000); igual(p.pedidos.length, 2, 'outra mudança no modo leve: continua esperando a pessoa');
    l.acompanhar('/a', '3', { desde: 'origem', sozinho: true }); await r.passa(ASSENTA); igual(p.pedidos.length, 3, 'saiu do modo leve: volta a acompanhar');
  }
  {
    const { p, l, r, de, responde } = await lida(); await r.passa(60000);
    l.acompanhar('/a', '2', { desde: 'origem', sozinho: true }); await r.passa(ASSENTA); l.parar('/a'); await vira(); await vira();
    igual([de('/a').parou, de('/a').erro, de('/a').ix.peca.size], [{ desde: 'origem' }, undefined, 1], 'a pessoa parou a atualização: o mapa fica');
    l.acompanhar('/a', '3', { desde: 'origem', sozinho: true }); await r.passa(120000); igual([p.pedidos.length, de('/a').novo], [2, true], 'e ela não recomeça sozinha');
    void l.ler('/a', 'origem'); await responde(sistema('B'), 'origem'); l.acompanhar('/a', '4', { desde: 'origem', sozinho: true }); await r.passa(60000); igual(p.pedidos.length, 4, 'pediu para ler: volta a acompanhar');
  }
  {
    const { p, l, r, de, sit, responde } = await lida(); await r.passa(60000);
    l.acompanhar('/a', '2', { desde: 'origem', sozinho: true }); await r.passa(ASSENTA); p.pedidos.at(-1).falha(new Error('A leitura parou no meio.')); await vira(); await vira();
    igual([sit('/a'), de('/a').erro, de('/a').ix.peca.size, de('/a').novo], ['pronta', 'dito: A leitura parou no meio.', 1, true], 'a atualização falhou: diz, e o mapa de antes fica');
    await r.passa(120000); igual(p.pedidos.length, 2, 'não insiste sem motivo');
    l.acompanhar('/a', '3', { desde: 'origem', sozinho: true }); await r.passa(ASSENTA); igual(p.pedidos.length, 3, 'mudou de novo: tenta de novo'); p.pedidos.at(-1).falha(new Error('x')); await vira(); await vira();
    l.acompanhar('/a', '4', { desde: 'origem', sozinho: true }); await r.passa(ERRO - 100); igual(p.pedidos.length, 3, 'depois de falhar, espera mais'); await r.passa(200); igual(p.pedidos.length, 4, 'e tenta');
    await responde(sistema('B'), 'origem'); igual([de('/a').erro, de('/a').novo], [undefined, undefined], 'deu certo: o erro sai');
  }
  {
    const { p, l, r, sit, de, responde } = await lida(); await r.passa(60000);
    l.acompanhar('/a', '2', { desde: 'origem', sozinho: true }); void l.ler('/a', 'origem'); await responde(sistema('B'), 'origem'); await r.passa(60000);
    igual(p.pedidos.length, 2, 'a pessoa leu antes: a marcada para depois não acontece');
    l.acompanhar('/a', '3', { desde: 'origem', sozinho: true }); await r.passa(ASSENTA); void l.ler('/a', 'origem');
    igual([p.pedidos.length, p.paradas.length, sit('/a')], [3, 0, 'lendo'], 'pediu no meio da que começou sozinha: é a mesma, agora com o andamento à vista');
    await responde(sistema('C'), 'origem');
    l.acompanhar('/a', '4', { desde: 'abc', sozinho: true }); await r.passa(60000); igual(p.pedidos.at(-1).antes, 'abc', 'compara com o ponto que a tela mostra agora'); await responde(sistema('C'), 'abc'); igual(de('/a').leitura.mudou.desde, 'abc', 'e guarda');
  }
  {
    const { p, l, r } = await lida(); await r.passa(60000);
    l.acompanhar('/a', '2', { desde: 'origem', sozinho: true });
    for (const x of ['/b', '/c', '/d']) { const s = l.olhar(x); void l.ler(x); p.pedidos.at(-1).ok(leitura(sistema(x))); await vira(); s(); }
    const n0 = p.pedidos.length; await r.passa(ASSENTA); igual(p.pedidos.length, n0 + 1, 'outras pastas no caminho não atrapalham a que está à vista');
  }
  {
    const v = viva(), s = v.l.olhar('/x'); v.l.acompanhar('/x', '1', { sozinho: true }); void v.l.ler('/x'); await v.responde(sistema('X')); await v.r.passa(60000); v.l.acompanhar('/x', '2', { sozinho: true }); s();
    for (const x of ['/b', '/c', '/d']) { const t = v.l.olhar(x); void v.l.ler(x); v.p.pedidos.at(-1).ok(leitura(sistema(x))); await vira(); await vira(); t(); }
    const n0 = v.p.pedidos.length; await v.r.passa(120000); igual([v.de('/x'), v.p.pedidos.length, v.r.espera()], [undefined, n0, 0], 'pasta esquecida não volta nem deixa relógio ligado');
  }
}

/* ---------- respondeu sem a comparação pedida ---------- */
{
  const { p, l, de, sit } = nova(), sem = (git) => ({ ...leitura(sistema('A')), git });
  let f = l.ler('/a', 'abc1234'); p.pedidos[0].ok(sem({ ramo: 'main', commits: [], base: null })); await f;
  igual([sit('/a'), de('/a').parou], ['pronta', { desde: 'abc1234' }], 'o mapa aparece, e a tela sabe que não adianta pedir de novo sozinha');
  f = l.ler('/a', 'abc1234'); p.pedidos[1].ok(leitura(sistema('A'), 'abc1234')); await f;
  igual([de('/a').parou, de('/a').leitura.mudou.desde], [undefined, 'abc1234'], 'a pessoa pediu de novo e veio: volta ao normal');
  f = l.ler('/b', 'HEAD'); p.pedidos[2].ok(sem(null)); await f; igual(de('/b').parou, undefined, 'pasta sem git: não falta nada');
}

if (erros.length) { console.log(erros.join('\n')); console.log(`\npor-dentro-estado: ${n - erros.length} ok, ${erros.length} falha(s)`); process.exit(1); }
console.log(`por-dentro-estado: ${n} verificações ok`);
