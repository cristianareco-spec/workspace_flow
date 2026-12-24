// Projeto sem rotas no código, na aba Telas (0.43, parte 2 do Editor de telas). O leitor acha as telas pela pasta, mas o nome
// do arquivo não é endereço: só a entrada do projeto tem um. Confere, na tela: a entrada ganha retrato; a tela achada pela
// pasta aparece no cartão sem endereço, sem retrato e com o motivo escrito; a câmera não é mandada a um endereço inventado;
// e "Editar" abre o Editor de telas na entrada do projeto.
// A IA, pelas ferramentas de verdade, fica sabendo que a tela não tem endereço, e ao abrir cai na entrada, avisada.
// A leitura é a do leitor de verdade (electron/sistema.cjs). O app é uma ponte de mentira no lugar do Electron.
// Uso (precisa do servidor de desenvolvimento, para chamar as ferramentas da IA):
//   npx vite --port 5174 --strictPort & BASE=http://localhost:5174 node tests/telas-soltas-0.43.mjs [--fotos pasta]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const exige = createRequire(import.meta.url), { chromium, espera, abrirTela } = exige('./apoio/ponte-tela.cjs'), { analisar } = exige('../electron/sistema.cjs');
let n = 0; const erros = [], ok = (c, m, veio) => { n++; if (!c) erros.push(`${m}${veio === undefined ? '' : `: veio ${JSON.stringify(veio)?.slice(0, 400)}`}`); }, igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, a);
const args = process.argv.slice(2), pasta = args.includes('--fotos') ? args[args.indexOf('--fotos') + 1] : ''; if (pasta) fs.mkdirSync(pasta, { recursive: true });
const BASE = process.env.BASE || 'http://localhost:5174', RAIZ = '/p/abas';
/** A ferramenta, como a conversa chama: devolve a saída e a frase da linha do tempo, ou o erro que a IA recebe. */
const iaDe = (p) => (nome, a = {}) => p.evaluate(async ([x, y]) => { const { runTool } = await import('/src/ai/tools.ts'); try { const r = await runTool(x, y, 'app'); return { ...r.output, _frase: r.summary }; } catch (e) { return { _erro: String(e.message) }; } }, [nome, a]);

const tela = (nome, api) => `import { useEffect, useState } from 'react';\nexport default function ${nome}() { const [d, setD] = useState([]); useEffect(() => { fetch('${api}').then((r) => r.json()).then(setD); }, []); return <h1>${nome} {d.length}</h1>; }`;
/** Um app de abas: o App troca de tela por estado, sem roteador. É o que muita IA entrega num primeiro pedido. */
const ABAS = {
  'package.json': JSON.stringify({ name: 'abas', scripts: { dev: 'vite' }, dependencies: { react: '19', 'react-dom': '19', express: '4' }, devDependencies: { vite: '6' } }),
  'index.html': '<!doctype html><html><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>',
  'src/main.tsx': "import { createRoot } from 'react-dom/client';\nimport App from './App';\ncreateRoot(document.getElementById('root')!).render(<App />);",
  'src/App.tsx': "import { useState } from 'react';\nimport Painel from './pages/Painel';\nimport Clientes from './pages/Clientes';\nimport Sair from './pages/Sair';\nexport default function App() { const [aba, setAba] = useState('painel'); return <main><button onClick={() => setAba('clientes')}>Clientes</button>{aba === 'painel' ? <Painel /> : aba === 'sair' ? <Sair /> : <Clientes />}</main>; }",
  'src/pages/Painel.tsx': tela('Painel', '/api/vendas'), 'src/pages/Clientes.tsx': tela('Clientes', '/api/clientes'), 'src/pages/Sair.tsx': 'export default function Sair() { return <h1>Até logo</h1>; }',
  'server/index.js': "const express = require('express');\nconst app = express();\napp.get('/api/vendas', (req, res) => res.json([]));\napp.get('/api/clientes', (req, res) => res.json([]));\napp.listen(3000);",
};
const sistema = analisar(new Map(Object.entries(ABAS)));
igual(sistema.pecas.filter((p) => p.tipo === 'tela').map((p) => [p.rota, !!p.suposta]).sort(), [['/', false], ['/clientes', true], ['/painel', true], ['/sair', true]], 'o leitor marca o que achou só pela pasta, e põe o App na entrada');

/** A Frota com o projeto `/p/abas`, a leitura dele, e uma câmera que anota o que mandaram fotografar. */
const montar = (F, cfg) => {
  const P = window.trama.proj, sai = (ms) => new Promise((r) => setTimeout(r, ms));
  P.sistema = async (r, antes) => { F.reg('sistema', r, antes ?? null); await sai(40); return JSON.parse(JSON.stringify({ sistema: cfg.sistema, arquivos: 8, cortado: false, ms: 30, quando: Date.now(), git: { ramo: 'main', base: null, commits: [] }, mudou: null })); };
  P.pararSistema = async () => undefined; P.onSistema = () => () => undefined; P.vigiar = async () => true; P.desvigiar = async () => undefined; P.onMexeu = () => () => undefined;
  const ouvem = new Set(), PONTO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
  window.trama.retratos = {
    ver: async (r) => { F.reg('retratos.ver', r); return {}; },
    tirar: async (r, itens, junta) => { F.reg('retratos.tirar', r, itens, !!junta); for (const i of itens) { for (const cb of ouvem) cb(r, i.id, { andando: true }); await sai(60); for (const cb of ouvem) cb(r, i.id, { foto: PONTO, quando: Date.now() }); } return {}; },
    parar: async (r) => { F.reg('retratos.parar', r); }, onRetrato: (cb) => { ouvem.add(cb); return () => ouvem.delete(cb); },
  };
  // a pessoa libera a leitura do projeto para a IA
  window.trama.agente.permitir = async (r, acao, via) => { F.reg('permitir', r, acao, via); return true; };
  // o Editor de telas escuta as teclas da página: a ponte de mentira precisa devolver como parar de escutar
  window.trama.live.aoTeclar = () => () => undefined;
  // e pergunta ao leitor antigo que telas há, para o seletor "Ir para outra tela": aqui, nenhuma
  const scan = P.scan; P.scan = async (r) => ({ ...(await scan(r)), screens: [], apis: [], tables: [] });
  F.lista = [F.tarefa('a', { titulo: 'Tela de clientes', root: cfg.raiz, raiz: cfg.raiz, projeto: 'abas', atividade: 'parado', resposta: 'Pronto.' })];
};

const nav = await chromium.launch();
const abrir = async (nome, o = {}) => {
  const x = await abrirTela(nav, { montar, onde: `/frota?dentro=${encodeURIComponent(`p:${RAIZ}`)}&ver=telas`, w: 1440, h: 900, cfg: { sistema, raiz: RAIZ }, ls: { 'trama.telas.endereco': JSON.stringify({ [RAIZ]: `${BASE}/` }) }, ...o });
  return { ...x, foto: async (f) => { if (pasta) await x.p.screenshot({ path: `${pasta}/${nome}-${f}.png` }); }, fecha: async () => { erros.push(...x.erros.map((e) => `${nome}: ${e}`)); await x.fecha(); } };
};
const cartao = (p, nome) => p.locator('.tq-card', { has: p.locator('h3', { hasText: new RegExp(`^${nome}$`) }) });
const MOTIVO = 'Sem endereço próprio. O trama não tem como abrir esta tela sozinho, e por isso ela fica sem retrato.';

try {
  { const { p, fecha, foto, chamadas } = await abrir('soltas');
    await p.locator('.tq-card').first().waitFor(); await espera(1500);
    igual(await p.locator('.tq-card h3').allInnerTexts(), ['Início', 'Clientes', 'Painel', 'Sair'], 'um cartão por tela, com a entrada na frente');
    igual(await p.getByRole('tab', { name: /^Telas/ }).locator('em').innerText(), '4', 'a aba conta as quatro');
    // a entrada: tem endereço, e é a única que vai para a câmera
    igual(await cartao(p, 'Início').locator('.tq-rota').innerText(), '/', 'a entrada mostra o endereço dela');
    const pedidos = (await chamadas('retratos.tirar')).map((a) => a[1]);
    igual(pedidos, [[{ id: 'tela:/', url: `${BASE}/` }]], 'a câmera só recebe a entrada: nenhum endereço tirado do nome de um arquivo');
    await cartao(p, 'Início').locator('.tq-foto img').waitFor(); ok(true, 'e a entrada ganha o retrato');
    ok(/No ar em localhost/.test(await p.locator('.tq-faixa').innerText()) && /1 retrato/.test(await p.locator('.tq-faixa').innerText()), 'a faixa conta só os retratos que podem existir', await p.locator('.tq-faixa').innerText());
    // as telas achadas pela pasta: sem endereço, sem retrato, com o motivo escrito
    for (const nome of ['Clientes', 'Painel', 'Sair']) {
      const c = cartao(p, nome);
      igual([await c.locator('.tq-rota').count(), await c.locator('.tq-selo', { hasText: 'sem endereço' }).count(), await c.locator('.tq-foto img').count()], [0, 1, 0], `${nome}: sem endereço e sem retrato`);
      igual((await c.locator('.tq-vazio').innerText()).trim(), MOTIVO, `${nome}: o cartão diz por que não há retrato`);
    }
    ok(!/encerrar|Tela de sair/.test(await cartao(p, 'Sair').innerText()), 'um arquivo chamado Sair não é a tela de sair de um endereço: sem o aviso de sessão');
    igual(await cartao(p, 'Clientes').locator('.tq-fatos').innerText(), '1 API', 'o que a tela usa continua à vista');
    ok(await cartao(p, 'Clientes').getByRole('button', { name: 'Código' }).isVisible() && await cartao(p, 'Clientes').getByRole('button', { name: 'Mapa' }).isVisible(), 'e os atalhos do cartão também');
    await foto('cartoes');
    // nada estoura no cartão, da maior janela à menor
    const mede = () => p.evaluate(() => [...document.querySelectorAll('.tq-card')].map((c) => { const a = c.querySelector('.tq-alto'), v = c.querySelector('.tq-vazio span'); return [a.scrollWidth <= a.clientWidth + 1, !v || v.scrollHeight <= v.parentElement.clientHeight + 1]; }));
    igual((await mede()).flat().every(Boolean), true, 'o selo e o motivo cabem no cartão');
    // Editar: o editor abre na entrada do projeto
    await cartao(p, 'Clientes').getByRole('button', { name: 'Editar' }).click(); await p.locator('.jn').waitFor(); await espera(900);
    igual(await p.locator('.jn .tl-web').getAttribute('src'), `${BASE}/`, 'Editar numa tela sem endereço abre o Editor de telas na entrada do projeto');
    igual((await chamadas('retratos.tirar')).length, 1, 'e nenhuma foto nova é pedida por isso'); await foto('editor');
    await fecha(); }
  { // a IA, pelas duas ferramentas
    const { p, fecha, chamadas } = await abrir('soltas-ia'), ia = iaDe(p);
    await p.locator('.tq-card').first().waitFor(); await cartao(p, 'Início').locator('.tq-foto img').waitFor();
    let r = await ia('ver_telas_do_projeto');
    igual([r.projeto, r.quantas, r.projeto_no_ar, r._frase], ['abas', 4, true, 'Viu 4 telas de abas'], 'a IA vê as quatro telas, com o projeto no ar', r);
    igual(r.telas?.map((x) => [x.tela, x.endereco ?? null, x.sem_endereco ?? false, x.retrato, x.encerra_sessao ?? false]), [['Início', '/', false, 'tem', false], ['Clientes', null, true, 'não tem', false], ['Painel', null, true, 'não tem', false], ['Sair', null, true, 'não tem', false]],
      'a entrada vai com o endereço; as outras vão marcadas sem endereço, sem o endereço inventado e sem retrato');
    ok(!/\/clientes|\/painel|\/sair/.test(JSON.stringify(r)), 'o nome tirado do arquivo não chega à IA como endereço', r.telas);
    igual((await chamadas('permitir')).map((a) => a.slice(0, 2)), [[RAIZ, 'ler']], 'a lista pede a licença de ler o projeto');
    r = await ia('abrir_tela_no_editor', { tela: 'Clientes' }); await p.locator('.jn .tl-web').waitFor();
    igual([r.aberta, r.sem_endereco, 'endereco' in r, r._frase], [true, true, false, 'Abriu a entrada do projeto no editor: a tela Clientes não tem endereço próprio'], 'abrir uma tela sem endereço: a IA é avisada de que abriu a entrada', r);
    ok(/entrada do projeto/.test(r.observacao ?? '') && /modo Usar/.test(r.observacao ?? ''), 'e de que quem chega até a tela é a pessoa', r.observacao);
    igual(await p.locator('.jn .tl-web').getAttribute('src'), `${BASE}/`, 'o editor abre na entrada do projeto');
    r = await ia('abrir_tela_no_editor', { tela: 'Sair' }); igual([r.aberta, r.sem_endereco, r.motivo ?? null], [true, true, null], 'um arquivo chamado Sair não é recusado como tela de sair: o que abre é a entrada', r);
    r = await ia('abrir_tela_no_editor', { tela: '/' }); igual([r.aberta, r.endereco, r.sem_endereco ?? false, r._frase], [true, '/', false, 'Abriu a tela Início no editor'], 'e a entrada abre como qualquer tela com endereço', r);
    igual((await chamadas('retratos.tirar')).length, 1, 'nada disso manda a câmera a outro endereço');
    await fecha(); }
  { // a menor janela
    const { p, fecha, foto } = await abrir('soltas-menor', { w: 1024, h: 640 });
    await p.locator('.tq-card').first().waitFor(); await espera(1500);
    const r = await p.evaluate(() => [...document.querySelectorAll('.tq-card')].map((c) => { const a = c.querySelector('.tq-alto'), v = c.querySelector('.tq-vazio span'); return a.scrollWidth <= a.clientWidth + 1 && (!v || v.scrollHeight <= v.parentElement.clientHeight + 1); }));
    igual([r.length, r.every(Boolean)], [4, true], 'na menor janela (1024 × 640) os quatro cartões continuam inteiros'); await foto('cartoes');
    await fecha(); }
} catch (e) { erros.push(`parou no meio: ${e?.stack ?? e}`); }
await nav.close();
console.log(erros.length ? `${erros.join('\n')}\ntelas-soltas: ${erros.length} problema(s) em ${n} conferências` : `telas-soltas: ${n} conferências, tudo certo`);
process.exit(erros.length ? 1 : 0);
