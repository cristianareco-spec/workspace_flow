// Trilha de commits e ramos dos agentes: regras puras (src/data/commits.ts). Uso: node tests/commits-dados.mjs
import { lerLog, tipoDoCommit, autoria, agenteDe, haQuanto, ramoDoMerge, trilha, grafo, caminhoAresta, TIPOS } from '../src/data/commits.ts';

let falhas = 0;
const ok = (c, m) => { if (!c) { falhas++; console.log('- ' + m); } };

const S = '\x1f', R = '\x1e';
const reg = (h, pais, autor, email, t, assunto, corpo = '') => [h, pais, autor, email, String(t), assunto, corpo].join(S) + R + '\n';
const H = (c) => c.repeat(40);

// 1) lerLog: campos, corpo com várias linhas, registro torto ignorado, sem duplicar
const txt = reg(H('a'), H('b'), 'Ana', 'ana@x.com', 1700000000, 'feat: novo checkout', 'linha 1\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>')
  + 'lixo sem campos' + R + reg(H('a'), '', 'X', '', 1, 'dup') + reg(H('b'), '', 'Bia', 'b@x', 1699990000, 'Corrige o login');
const log = lerLog(txt);
ok(log.length === 2, 'lerLog devia ler 2 commits: ' + log.length);
ok(log[0].curto === 'aaaaaaa' && log[0].pais[0] === H('b') && log[0].quando === 1700000000000, 'campos do commit');
ok(/Co-Authored-By/.test(log[0].corpo), 'corpo mantém as linhas');
ok(log[1].pais.length === 0, 'commit raiz sem pais');
ok(lerLog('').length === 0 && lerLog(null).length === 0, 'vazio não quebra');

// 2) tipo de mudança
const casos = [
  ['feat(crm): funil novo', 'feat'], ['fix: botão', 'fix'], ['docs: readme', 'docs'], ['refactor!: store', 'refactor'], ['perf: lista', 'refactor'],
  ['test: novelos', 'test'], ['chore(deps): vite', 'chore'], ['ci: windows', 'chore'],
  ['Corrige o login no Windows', 'fix'], ['Conserta a tela', 'fix'], ['Tela em branco na página Novelos quando a placa de vídeo falha', 'fix'],
  ['Adiciona testes do CRM', 'test'], ['Adiciona o funil do CRM', 'feat'], ['Cria a tela de boas-vindas', 'feat'], ['AffectUI: folhas de estilo da integração', 'feat'],
  ['Atualiza o guia de uso', 'docs'], ['Documentação dos pipes', 'docs'], ['Reorganiza a store', 'refactor'], ['Renomeia arquivos', 'refactor'],
  ['Versão 0.36.1', 'chore'], ['Publicar 0.36.1 em Releases [release]', 'chore'], ['Merge branch \'x\' of github', 'chore'], ['Ajuste qualquer', 'outro'],
];
for (const [m, t] of casos) ok(tipoDoCommit(m) === t, `tipo de "${m}": ${tipoDoCommit(m)} (esperava ${t})`);
for (const t of ['feat', 'fix', 'docs', 'refactor', 'test', 'chore', 'outro']) ok(TIPOS[t]?.rotulo, 'rótulo do tipo ' + t);

// 3) autoria: pessoa, agentes por coautoria e por autor
ok(agenteDe('Claude Opus 5.5', 'noreply@anthropic.com') === 'claude', 'Claude pelo nome');
ok(agenteDe('x', 'codex@openai.com') === 'codex' && agenteDe('Gemini CLI') === 'gemini' && agenteDe('cursoragent') === 'cursor', 'Codex, Gemini, Cursor');
ok(agenteDe('Ana Souza', 'ana@cursos.com.br') === null, 'cursos.com.br não é o Cursor');
const a1 = autoria(log[0]);
ok(a1.pessoa === 'Ana' && a1.agentes.join() === 'claude', 'pessoa + Claude coautor: ' + JSON.stringify(a1));
const a2 = autoria({ autor: 'Codex', email: 'codex@openai.com', corpo: 'co-authored-by: Bia <b@x>\nCo-authored-by: Gemini <gemini@google.com>' });
ok(a2.pessoa === '' && a2.agentes.join() === 'codex,gemini' && a2.coautores.join() === 'Bia', 'agente autor, pessoa coautora: ' + JSON.stringify(a2));

// 4) há quanto tempo
const agora = 1_800_000_000_000;
ok(haQuanto(agora - 10_000, agora) === 'agora', 'agora');
ok(haQuanto(agora - 5 * 60000, agora) === 'há 5 min', 'min');
ok(haQuanto(agora - 3 * 3600000, agora) === 'há 3 h', 'h');
ok(haQuanto(agora - 2 * 86400000, agora) === 'há 2 d', 'd');
ok(haQuanto(agora - 21 * 86400000, agora) === 'há 3 sem', 'sem');
ok(haQuanto(agora - 400 * 86400000, agora) === 'há 1 ano', 'ano');
ok(haQuanto(0, agora) === '', 'sem data');

// 5) ramo do merge
ok(ramoDoMerge("Merge branch 'claude/busy-gates' of https://github.com/x/y into main") === 'claude/busy-gates', 'merge do git');
ok(ramoDoMerge('Merge pull request #12 from dono/feature/pix') === 'dono/feature/pix', 'merge do GitHub');
ok(ramoDoMerge('Corrige') === '', 'não é merge');

// 6) trilha: o merge dobra os commits do ramo juntado
//    M (merge de B2 em m1)  ← principal
//    |\
//    | B2 ← B1 (ramo)
//    m1 ← m0
const c = (h, pais, s, t) => ({ hash: H(h), curto: h.repeat(7), pais: pais.map(H), autor: 'Ana', email: '', quando: t, assunto: s, corpo: '' });
const G = [
  c('m', ['1', '4'], "Merge branch 'feature/pix'", 9),
  c('4', ['3'], 'Corrige o pix', 8),
  c('1', ['0'], 'Docs do checkout', 7),
  c('3', ['0'], 'Adiciona o pix', 6),
  c('0', [], 'Primeiro commit', 1),
];
const tr = trilha(G);
ok(tr.map((x) => x.c.hash[0]).join('') === 'm10', 'trilha segue o primeiro pai: ' + tr.map((x) => x.c.hash[0]).join(''));
ok(tr[0].merge && tr[0].ramoJuntado === 'feature/pix', 'merge com o nome do ramo');
ok(tr[0].dobrados.map((x) => x.hash[0]).join('') === '43', 'merge dobra os commits do ramo: ' + tr[0].dobrados.map((x) => x.hash[0]).join(''));
ok(tr[1].tipo === 'docs' && tr[1].dobrados.length === 0, 'commit comum sem dobra');
ok(trilha(G, H('4')).map((x) => x.c.hash[0]).join('') === '430', 'trilha a partir da ponta do ramo');
ok(trilha([]).length === 0, 'trilha vazia');

// 7) grafo: principal na faixa 0, o ramo sai para a faixa 1 e volta no merge
const g = grafo(G, { principal: H('m'), ramo: H('4') });
const faixa = (h) => g.nos.find((n) => n.hash === H(h)).faixa;
ok(faixa('m') === 0 && faixa('1') === 0 && faixa('0') === 0, 'principal na faixa 0');
ok(faixa('4') === 1 && faixa('3') === 1, 'ramo na faixa 1: ' + faixa('4') + faixa('3'));
ok(g.faixas === 2, 'duas faixas: ' + g.faixas);
ok(!g.esperando, 'ramo já juntado não espera');
ok(g.arestas.some((a) => a.de === 0 && a.faixa === 1 && a.paraFaixa === 1), 'merge curva para a faixa do ramo');
ok(g.arestas.some((a) => a.deFaixa === 1 && a.paraFaixa === 0 && a.para === 4), 'ramo volta ao principal onde saiu');
// ramo ainda não juntado: o principal espera
const g2 = grafo([c('5', ['4'], 'Adiciona teste', 10), c('4', ['3'], 'Corrige', 8), c('1', ['0'], 'Docs', 7), c('3', ['0'], 'Pix', 6), c('0', [], 'raiz', 1)], { principal: H('1'), ramo: H('5') });
ok(g2.esperando, 'ramo com commits fora do principal espera');
ok(g2.nos[0].faixa === 1 && g2.nos.find((n) => n.hash === H('1')).faixa === 0, 'ramo à direita, principal à esquerda mesmo vindo depois');
ok(g2.linhaRamo === 0 && g2.linhaPrincipal === 2, 'linhas das pontas');
// pai fora da janela
const g3 = grafo([c('a', ['z'], 'x', 1)]);
ok(g3.arestas[0].fora && g3.arestas[0].para === 1, 'pai fora da janela desce até a borda');
const d = caminhoAresta(g.arestas.find((a) => a.faixa === 1 && a.deFaixa === 0), 14, 22);
ok(/^M7 11 C/.test(d), 'caminho da aresta curva logo ao sair: ' + d);

console.log(falhas ? `commits-dados: ${falhas} falha(s)` : 'commits-dados: sem falhas');
process.exit(falhas ? 1 : 0);
