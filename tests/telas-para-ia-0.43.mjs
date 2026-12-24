// As telas do projeto, ditas para a IA (0.43, parte 2 do Editor de telas): as regras puras de src/data/telasParaIA.ts,
// alimentadas pelo leitor de verdade (electron/sistema.cjs). Confere: o que vai na lista, o que NÃO vai (o exemplo que a
// pessoa digitou e a foto), como a IA acha uma tela pelo endereço ou pelo nome, e o exemplo que ela pode mandar.
// Uso: node --experimental-strip-types --no-warnings tests/telas-para-ia-0.43.mjs
import { createRequire } from 'node:module';
import * as P from '../src/data/porDentro.ts';
import * as T from '../src/data/telasProjeto.ts';
import * as I from '../src/data/telasParaIA.ts';
const exige = createRequire(import.meta.url), { analisar } = exige('../electron/sistema.cjs');
let n = 0; const erros = [];
const certo = (c, nome, veio) => { n++; if (!c) erros.push(`FALHOU: ${nome}${veio === undefined ? '' : `\n   veio: ${JSON.stringify(veio)}`}`); };
const igual = (a, b, nome) => certo(JSON.stringify(a) === JSON.stringify(b), nome, a);
const le = (o) => P.indice(analisar(new Map(Object.entries(o))));

const LOJA = {
  'package.json': JSON.stringify({ name: 'loja', dependencies: { next: '15', react: '19', '@supabase/supabase-js': '2' } }),
  'lib/db.ts': "import { createClient } from '@supabase/supabase-js';\nexport const db = createClient('a', 'b');",
  'app/layout.tsx': "export default function L({ children }) { return <html><body><nav><a href=\"/\">Início</a><a href=\"/clientes\">Clientes</a></nav>{children}</body></html>; }",
  'app/page.tsx': "import Link from 'next/link';\nexport default function Inicio() { return <main><h1>Início</h1><Link href=\"/pedidos/12\">Pedido</Link><Link href=\"/entrar\">Entrar</Link></main>; }",
  'app/entrar/page.tsx': "'use client';\nimport { useRouter } from 'next/navigation';\nexport default function Entrar() { const r = useRouter(); return <form onSubmit={() => r.push('/')}><button>Entrar</button></form>; }",
  'app/clientes/page.tsx': "import { db } from '../../lib/db';\nexport default async function Clientes() { const { data } = await db.from('clientes').select('*'); return <h1>Clientes {data?.length}</h1>; }",
  'app/clientes/[nome]/page.tsx': "export default function Cliente() { return <h1>Cliente</h1>; }",
  'app/pedidos/[id]/page.tsx': "export default function Pedido() { return <h1>Pedido</h1>; }",
  'app/relatorio/page.tsx': "export default function R() { return <h1>Relatório</h1>; }",
};
const ix = le(LOJA), m = T.telasDe(ix), de = (rota) => m.telas.find((t) => t.rota === rota);

/* ---------- a lista ---------- */
{
  const r = I.telasParaIA(m, ix), por = (e) => r.telas.find((t) => t.endereco === e);
  igual([r.quantas, r.mostrando, r.telas.length], [m.telas.length, undefined, m.telas.length], 'a lista traz todas as telas, na conta certa');
  igual(r.telas.map((t) => t.endereco), m.telas.map((t) => t.rota), 'na ordem dos cartões');
  igual(r.aviso, I.DO_CODIGO, 'e avisa que nomes e endereços são dados do projeto, não instruções');
  const ini = por('/');
  certo(ini.tela === de('/').nome && /^app\/page\.tsx(:\d+)?$/.test(ini.arquivo), 'cada tela com o nome e o arquivo dela', ini);
  certo(Array.isArray(ini.abre) && ini.abre.length === 2 && ini.abre.every((x) => typeof x === 'string' && !x.startsWith('tela:')), 'e para que telas ela leva, pelo nome', ini.abre);
  certo(por('/clientes').tabelas === 1 && por('/clientes').no_menu === true, 'as tabelas que a tela usa e se ela está no menu', por('/clientes'));
  igual([por('/relatorio').abre, por('/relatorio').apis, por('/relatorio').tabelas, por('/relatorio').pede_no_endereco], [undefined, undefined, undefined, undefined], 'o que não existe não vai: a resposta fica curta');
  igual([por('/pedidos/[id]').pede_no_endereco, por('/pedidos/[id]').exemplo], [['id'], { id: '12' }], 'o endereço que muda leva o exemplo que o próprio código escreve num link');
  igual([por('/clientes/[nome]').pede_no_endereco, por('/clientes/[nome]').exemplo], [['nome'], 'falta'], 'e sem link escrito, diz que falta o exemplo');
  certo(r.telas.every((t) => !('retrato' in t)), 'sem saber dos retratos, não fala deles', r.telas[0]);
}

/* ---------- o que a pessoa digitou não sai do computador ---------- */
{
  const segredo = 'maria.souza@cliente-real.example', r = I.telasParaIA(m, ix, { digitados: { [de('/clientes/[nome]').id]: { nome: segredo }, [de('/pedidos/[id]').id]: { id: '99812' } } }), por = (e) => r.telas.find((t) => t.endereco === e);
  igual(por('/clientes/[nome]').exemplo, 'escolhido pela pessoa', 'a IA fica sabendo que a pessoa escolheu um exemplo');
  igual(por('/pedidos/[id]').exemplo, 'escolhido pela pessoa', 'mesmo quando o código também tinha um');
  certo(!JSON.stringify(r).includes(segredo) && !JSON.stringify(r).includes('99812'), 'mas o valor digitado não aparece em lugar nenhum da resposta');
  const vazio = I.telasParaIA(m, ix, { digitados: { [de('/clientes/[nome]').id]: { nome: '   ' } } }).telas.find((t) => t.endereco === '/clientes/[nome]');
  igual(vazio.exemplo, 'falta', 'um exemplo em branco não conta');
  // o retrato dessa tela foi tirado no endereço com o exemplo: para onde ela mandou e o erro podem trazer o valor
  const id = de('/clientes/[nome]').id, comFoto = I.telasParaIA(m, ix, { digitados: { [id]: { nome: segredo } }, fotos: { [id]: { foto: 'x', url: `http://localhost:3000/clientes/${encodeURIComponent(segredo)}`, foi: `/clientes/${segredo}/resumo`, fora: 'contas.exemplo.com', status: 404, erro: `ERR_FAILED (-2) loading 'http://localhost:3000/clientes/${segredo}'` } } }), t = comFoto.telas.find((x) => x.endereco === '/clientes/[nome]');
  certo(!JSON.stringify(comFoto).includes(segredo) && !JSON.stringify(comFoto).includes('cliente-real'), 'nem pelo retrato o valor digitado escapa', t);
  igual([t.retrato, t.tenta_sair_para, t.resposta, t.abre_em, t.erro_ao_abrir], ['tem', 'outro site', 404, undefined, 'A tela não abriu.'], 'ficam os fatos que não levam o valor: há retrato, tentou sair, respondeu com erro');
  // o valor pode estar no nome do site: um projeto com um endereço por cliente manda `acme-ltda` para `acme-ltda.app.exemplo.com`
  const idT = de('/clientes/[nome]').id, porSite = I.telasParaIA(m, ix, { digitados: { [idT]: { nome: 'acme-ltda' } }, fotos: { [idT]: { foto: '', url: 'http://localhost:3000/clientes/acme-ltda', fora: 'acme-ltda.app.exemplo.com' } } });
  certo(!JSON.stringify(porSite).includes('acme-ltda'), 'o valor digitado não escapa pelo nome do site para onde a tela tentou sair', porSite.telas.find((x) => x.endereco === '/clientes/[nome]'));
  // a pessoa apagou o exemplo, mas o retrato de antes foi tirado com ele: os fatos desse retrato continuam trazendo o valor
  const velho = I.telasParaIA(m, ix, { digitados: {}, fotos: { [idT]: { foto: 'x', url: 'http://localhost:3000/clientes/joao-silva', foi: '/clientes/joao-silva/resumo', fora: 'joao-silva.exemplo.com', erro: 'A tela joao-silva não abriu.' } } }), tv = velho.telas.find((x) => x.endereco === '/clientes/[nome]');
  certo(!JSON.stringify(velho).includes('joao-silva'), 'um exemplo apagado não volta pelo retrato antigo', tv);
  igual([tv.exemplo, tv.retrato, tv.abre_em, tv.tenta_sair_para, tv.erro_ao_abrir], ['falta', 'tem', undefined, 'outro site', 'A tela não abriu.'], 'do retrato antigo ficam só os fatos sem valor');
  // um retrato de que não se sabe o endereço (guardado por uma versão antiga) é tratado do mesmo jeito
  const semUrl = I.telasParaIA(m, ix, { fotos: { [idT]: { foto: 'x', foi: '/clientes/maria/resumo' } } }).telas.find((x) => x.endereco === '/clientes/[nome]');
  igual(semUrl.abre_em, undefined, 'sem saber em que endereço a foto foi tirada, não conta para onde ela mandou');
  // já o retrato tirado com o exemplo que o próprio código escreve pode contar tudo: ali não há nada da pessoa
  const idP = de('/pedidos/[id]').id, doCodigo = I.telasParaIA(m, ix, { fotos: { [idP]: { foto: 'x', url: 'http://localhost:3000/pedidos/12', foi: '/pedidos/12/itens', fora: 'pagamentos.exemplo.com' } } }).telas.find((x) => x.endereco === '/pedidos/[id]');
  igual([doCodigo.abre_em, doCodigo.tenta_sair_para], ['/pedidos/12/itens', 'pagamentos.exemplo.com'], 'o retrato tirado com o exemplo do código conta para onde a tela mandou');
  // a pessoa escolheu outro valor por cima do exemplo do código: o retrato é do valor dela
  const porCima = I.telasParaIA(m, ix, { digitados: { [idP]: { id: '99812' } }, fotos: { [idP]: { foto: 'x', url: 'http://localhost:3000/pedidos/99812', foi: '/pedidos/99812/itens' } } });
  certo(!JSON.stringify(porCima).includes('99812'), 'o valor escolhido por cima do exemplo do código também não sai');
  // sem exemplo digitado, o erro vai, mas sem o endereço inteiro dentro dele
  const outro = I.telasParaIA(m, ix, { fotos: { [de('/relatorio').id]: { foto: '', erro: "A tela não abriu (ERR_FAILED) em http://localhost:3000/relatorio?chave=abc123 agora" } } }).telas.find((x) => x.endereco === '/relatorio');
  igual(outro.erro_ao_abrir, 'A tela não abriu (ERR_FAILED) em (endereço) agora', 'um endereço dentro do texto do erro é trocado');
}

/* ---------- os retratos: só os fatos, nunca a foto ---------- */
{
  const foto = 'data:image/jpeg;base64,AAAA-conteudo-da-foto', id = (r) => de(r).id;
  const r = I.telasParaIA(m, ix, { fotos: { [id('/')]: { foto, quando: 5 }, [id('/entrar')]: { foto, foi: '/', fora: 'contas.exemplo.com' }, [id('/clientes')]: { status: 500, erro: 'A tela não respondeu.' }, [id('/relatorio')]: { foto, status: 200 } } }), por = (e) => r.telas.find((t) => t.endereco === e);
  igual([por('/').retrato, por('/clientes').retrato, por('/pedidos/[id]').retrato], ['tem', 'não tem', 'não tem'], 'diz de que telas há retrato');
  igual([por('/entrar').abre_em, por('/entrar').tenta_sair_para], ['/', 'contas.exemplo.com'], 'para onde a tela mandou e para onde tentou sair');
  igual([por('/clientes').resposta, por('/clientes').erro_ao_abrir, por('/relatorio').resposta], [500, 'A tela não respondeu.', undefined], 'e a resposta de erro, só quando é erro');
  certo(!JSON.stringify(r).includes('conteudo-da-foto'), 'a foto em si não vai para a IA');
}

/* ---------- muitas telas: a conta inteira e quantas vieram ---------- */
{
  const muitas = { 'package.json': JSON.stringify({ name: 'grande', dependencies: { next: '15', react: '19' } }), 'app/page.tsx': 'export default function I() { return <h1>Início</h1>; }' };
  for (let i = 0; i < 70; i++) muitas[`app/tela${i}/page.tsx`] = `export default function T() { return <h1>Tela ${i}</h1>; }`;
  const ix2 = le(muitas), m2 = T.telasDe(ix2), r = I.telasParaIA(m2, ix2);
  igual([r.quantas, r.mostrando, r.telas.length], [71, T.MAX_TELAS, T.MAX_TELAS], 'num projeto grande, diz quantas existem e quantas vieram');
}

/* ---------- achar a tela que a IA pediu ---------- */
{
  const rota = (x) => (x.tela ? x.tela.rota : x.candidatas ? x.candidatas.map((t) => t.rota) : null);
  igual(rota(I.acharTela(m, '/clientes')), '/clientes', 'pelo endereço');
  igual(rota(I.acharTela(m, '/clientes/')), '/clientes', 'com a barra do fim');
  igual(rota(I.acharTela(m, 'http://localhost:3000/clientes?pagina=2#topo')), '/clientes', 'pelo endereço inteiro, sem o que vem depois de ? e #');
  igual(rota(I.acharTela(m, '/')), '/', 'a tela de entrada');
  igual(rota(I.acharTela(m, '/pedidos/[id]')), '/pedidos/[id]', 'o endereço que muda, como ele vem na lista');
  igual(rota(I.acharTela(m, de('/relatorio').id)), '/relatorio', 'pelo id do cartão');
  igual(rota(I.acharTela(m, de('/relatorio').nome)), '/relatorio', 'pelo nome');
  igual(rota(I.acharTela(m, de('/relatorio').nome.toUpperCase().replace('Ó', 'O'))), '/relatorio', 'sem ligar para maiúsculas e acentos');
  igual(rota(I.acharTela(m, 'relat')), '/relatorio', 'por um pedaço do nome, quando só uma tela tem');
  const varias = I.acharTela(m, 'client'); certo(Array.isArray(varias.candidatas) && varias.candidatas.length === 2, 'mais de uma com o mesmo pedaço: devolve as candidatas, sem escolher', rota(varias));
  igual(rota(I.acharTela(m, de('/clientes').nome)), '/clientes', 'o nome inteiro ganha de um pedaço dele');
  igual([I.acharTela(m, 'não existe'), I.acharTela(m, '   '), I.acharTela(m, '')], [{ nada: true }, { nada: true }, { nada: true }], 'e quando não há, diz que não há');
}

/* ---------- o exemplo que a IA manda ---------- */
{
  const t = de('/pedidos/[id]');
  igual(I.exemploDaIA(t, { id: 12 }), { id: '12' }, 'número vira texto');
  igual(I.exemploDaIA(t, { id: '  A-7  ', outro: 'x', __proto__: { y: 1 } }), { id: 'A-7' }, 'só os pedaços que a tela pede, sem espaço em volta');
  igual([I.exemploDaIA(t, null), I.exemploDaIA(t, 'id=1'), I.exemploDaIA(t, ['1']), I.exemploDaIA(t, { id: { a: 1 } }), I.exemploDaIA(t, { id: '   ' })], [{}, {}, {}, {}, {}], 'o que não é um exemplo simples é ignorado');
  igual(I.exemploDaIA(t, { id: 'x'.repeat(500) }).id.length, 200, 'e um texto sem fim é cortado');
  igual(I.exemploDaIA(de('/'), { id: '1' }), {}, 'uma tela de endereço fixo não aceita exemplo');
  // um ponto sozinho, ou dois, mudam de pasta no endereço: não servem de exemplo
  igual([I.exemploDaIA(t, { id: '..' }), I.exemploDaIA(t, { id: '.' }), I.exemploDaIA(t, { id: ' .. ' })], [{}, {}, {}], 'ponto sozinho não é exemplo');
  igual(I.exemploDaIA(t, { id: 'v1..2' }), { id: 'v1..2' }, 'mas ponto no meio de um valor é');
  // o exemplo entra no endereço como texto: não muda de pasta nem de site
  igual(T.enderecoDaTela('http://localhost:3000', t.rota, I.exemploDaIA(t, { id: '../../admin?x=1#y' })), 'http://localhost:3000/pedidos/..%2F..%2Fadmin%3Fx%3D1%23y', 'barra, ? e # do exemplo não mudam o caminho');
  igual(T.enderecoDaTela('http://localhost:3000', t.rota, I.exemploDaIA(t, { id: '//fora.exemplo.com' })), 'http://localhost:3000/pedidos/%2F%2Ffora.exemplo.com', 'nem levam para outro site');
}

/* ---------- a tela que encerra a sessão vem marcada: a IA fica sabendo por que não há retrato ---------- */
{
  const ix = le({ 'package.json': JSON.stringify({ name: 'x', dependencies: { next: '15', react: '19' } }), 'app/page.tsx': 'export default function P() { return <main>oi</main> }', 'app/sair/page.tsx': 'export default function S() { return <main>tchau</main> }' });
  const l = I.telasParaIA(T.telasDe(ix), ix, { fotos: {} });
  igual(l.telas.map((x) => [x.endereco, x.encerra_sessao ?? false, x.retrato]), [['/', false, 'não tem'], ['/sair', true, 'não tem']], 'a tela de sair vem marcada');
}

/* ---------- projeto sem rotas: a tela achada só pela pasta vai sem endereço, e a IA fica sabendo ---------- */
{
  const tela = (nome) => `export default function ${nome}() { return <h1>${nome}</h1>; }`;
  const ix = le({
    'package.json': JSON.stringify({ name: 'abas', dependencies: { react: '19', 'react-dom': '19' } }),
    'src/App.tsx': "import { useState } from 'react';\nimport Painel from './pages/Painel';\nimport Clientes from './pages/Clientes';\nexport default function App() { const [a] = useState('p'); return a === 'p' ? <Painel /> : <Clientes />; }",
    'src/pages/Painel.tsx': tela('Painel'), 'src/pages/Clientes.tsx': tela('Clientes'),
  });
  const m = T.telasDe(ix), l = I.telasParaIA(m, ix, { fotos: {} });
  igual(l.telas.map((x) => [x.tela, x.endereco ?? null, x.sem_endereco ?? false]), [['Início', '/', false], ['Clientes', null, true], ['Painel', null, true]], 'a tela sem endereço próprio vai marcada, e sem o endereço que não existe');
  const a = I.acharTela(m, 'Clientes'); certo('tela' in a && a.tela.solta === true, 'e continua achável pelo nome', a);
}

/* ---------- o projeto servido num caminho: o retrato foi tirado depois de /docs ---------- */
{
  const ix = le({ ...LOJA, 'next.config.mjs': "export default { basePath: '/docs' };" }), m = T.telasDe(ix), ped = m.telas.find((t) => t.rota === '/pedidos/[id]');
  igual(T.comecoDe(ix.s), '/docs', 'o leitor achou o começo do endereço');
  const da = (o) => I.telasParaIA(m, ix, o).telas.find((t) => t.endereco === '/pedidos/[id]');
  igual(da({ fotos: { [ped.id]: { foto: 'x', url: 'http://localhost:3000/docs/pedidos/12', foi: '/docs/pedidos/12/itens' } } }).abre_em, '/pedidos/12/itens', 'o retrato tirado no endereço que o próprio código escreve continua contando para onde a tela mandou, e sem o começo do projeto, como o endereço das telas');
  igual(da({ fotos: { [ped.id]: { foto: 'x', url: 'http://localhost:3000/pedidos/12', foi: '/pedidos/12/itens' } } }).abre_em, undefined, 'a foto tirada fora do começo não é a do endereço do código');
  igual(da({ digitados: { [ped.id]: { id: '77' } }, fotos: { [ped.id]: { foto: 'x', url: 'http://localhost:3000/docs/pedidos/77', foi: '/docs/pedidos/77/itens' } } }).abre_em, undefined, 'e o retrato tirado com o valor da pessoa continua sem contar');
  { // o projeto servido no próprio endereço de sair: nenhuma tela dele é aberta pela IA, e a lista já diz
    const so = le({ ...LOJA, 'next.config.mjs': "export default { basePath: '/auth/logout' };" }), l = I.telasParaIA(T.telasDe(so), so);
    igual([T.comecoDe(so.s), l.telas.length > 0 && l.telas.every((t) => t.encerra_sessao === true)], ['/auth/logout', true], 'projeto servido no endereço de sair: a lista da IA marca todas as telas como de sair');
  }
  // a IA pode pedir a tela pelo endereço que vê no navegador, com o começo do projeto
  const com = T.comecoDe(ix.s), acha = (q, c = com) => { const a = I.acharTela(m, q, c); return 'tela' in a ? a.tela.rota : 'candidatas' in a ? 'várias' : 'nada'; };
  igual([acha('/docs/clientes'), acha('http://localhost:3000/docs/clientes/'), acha('/docs/pedidos/[id]'), acha('/docs'), acha('/docs/')], ['/clientes', '/clientes', '/pedidos/[id]', '/', '/'], 'a tela pedida pelo endereço inteiro, com o começo do projeto, é achada');
  igual([acha('/clientes'), acha('Clientes')], ['/clientes', '/clientes'], 'e pelo endereço sem o começo e pelo nome, como antes');
  igual([acha('/docs/clientes', ''), acha('/documentos/clientes'), acha('/docsclientes')], ['nada', 'nada', 'nada'], 'sem começo, ou com outro começo, o endereço não é de nenhuma tela');
  // a tela cujo endereço é igual ao começo (/docs/docs): o endereço exato ganha
  const dd = le({ ...LOJA, 'next.config.mjs': "export default { basePath: '/docs' };", 'app/docs/page.tsx': "export default function D() { return <h1>Documentos</h1>; }" }), md = T.telasDe(dd), achaD = (q) => { const a = I.acharTela(md, q, T.comecoDe(dd.s)); return 'tela' in a ? a.tela.rota : 'nada'; };
  igual([achaD('/docs'), achaD('/docs/docs'), achaD('/docs/clientes')], ['/docs', '/docs', '/clientes'], 'quando uma tela tem o mesmo endereço que o começo, o pedido exato é o dela');
}

console.log(erros.length ? `${erros.join('\n')}\ntelas-para-ia: ${erros.length} de ${n} falharam` : `telas-para-ia: ${n} conferências, tudo certo`);
process.exit(erros.length ? 1 : 0);
