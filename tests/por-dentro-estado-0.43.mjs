// Por dentro (0.43): as leituras em memória. Uma ponte de mentira no lugar do app, com a ordem das respostas na mão do teste.
// Confere: uma leitura por vez, trocar o ponto no meio, parar, erro que não apaga o mapa de antes, não recomeçar sozinha,
// andamento só de quem está lendo, mesmo mapa quando nada mudou e o que é esquecido da memória.
// Uso: node tests/por-dentro-estado-0.43.mjs
import { criarLeituras, situacaoDe } from '../src/components/pordentro/leituras.ts';

let n = 0; const erros = [];
const certo = (c, nome, veio) => { n++; if (!c) erros.push(`FALHOU: ${nome}${veio === undefined ? '' : `\n   veio: ${JSON.stringify(veio)}`}`); };
const igual = (a, b, nome) => certo(JSON.stringify(a) === JSON.stringify(b), nome, a);
const vira = () => new Promise((r) => setTimeout(r, 0));

const sistema = (...telas) => ({ modo: 'sistema', pecas: telas.map((t) => ({ id: `tela:${t}`, tipo: 'tela', nome: t })), fios: [], lacunas: [] });
const leitura = (s, desde) => ({ sistema: s, arquivos: 3, cortado: false, ms: 10, quando: Date.now(), git: null, mudou: desde ? { desde, arquivos: 0, antigas: [], fios: { entrou: [], saiu: [] }, pecas: { entrou: [], saiu: [], mudou: [] } } : null });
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

if (erros.length) { console.log(erros.join('\n')); console.log(`\npor-dentro-estado: ${n - erros.length} ok, ${erros.length} falha(s)`); process.exit(1); }
console.log(`por-dentro-estado: ${n} verificações ok`);
