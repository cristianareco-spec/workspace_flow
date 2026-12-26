/**
 * O que a tela diz sobre as novidades do repositório (0.46), sem abrir tela nenhuma: o selo, o que cada caso oferece, as telas que
 * mudam, o sino e o exemplo da versão web. As regras moram em src/data/novidades.ts.
 *   node --experimental-strip-types --no-warnings tests/novidades-dados-0.46.mjs
 */
import fs from 'node:fs';
import { avisoDeNovidades, casaDe, casoDe, contagem, dizAtualizou, enderecoWeb, exemploNovidades, nomes, pedidoDeJuncao, quemJunta, repoDe, seloDe, telasQueMudam } from '../src/data/novidades.ts';
import { indice } from '../src/data/porDentro.ts';
const erros = []; let feitas = 0; const ok = (v, o) => { feitas++; if (!v) erros.push(o); }, igual = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), `${o}: veio ${JSON.stringify(a)}, esperava ${JSON.stringify(b)}`);
const AGORA = Date.UTC(2026, 11, 26, 12), NADA = { tem: true, lugar: 'github.com/ana/loja', github: 'ana/loja', ramo: 'main', la: 'main', aqui: 'a', quando: AGORA, quantas: 0, minhas: 0, commits: [], arquivos: [], total: 0, bibliotecas: [], mexidos: [], soltos: 0, prefixo: '', jeito: 'em-dia' };
const com = (x) => ({ ...NADA, ...x }), novas = (x) => com({ quantas: 3, novo: 'b', total: 12, jeito: 'reto', commits: [{ sha: 'b', autor: 'Bia', quando: AGORA, titulo: 'Botão novo' }], ...x });
const tarefa = (x) => ({ id: 't1', raiz: '/p/loja', vinda: 'b', atividade: 'trabalhando', ...x });

/* ---------- nomes ---------- */
igual([nomes([]), nomes(['src/app.txt']), nomes(['app.txt', 'x/loja.txt']), nomes(['a.ts', 'b.ts', 'c.ts', 'd.ts', 'e.ts']), nomes(['a', 'b', 'c'], 3)], ['', 'app.txt', 'app.txt e loja.txt', 'a.ts, b.ts e mais 3', 'a, b e c'], 'os arquivos numa frase');
igual(nomes(['src/foto\u202Egpj.exe', 'a\u200Bb.ts']), 'fotogpj.exe e ab.ts', 'sem letra escondida no nome');
igual([casaDe(NADA), casaDe({ lugar: 'gitlab.com/ana/loja', github: '' }), casaDe({ lugar: 'gitlab.empresa.exemplo/x', github: '' }), casaDe({ lugar: 'bitbucket.org/a/b', github: '' }), casaDe({ lugar: 'git.exemplo/a', github: '' }), casaDe({ lugar: '', github: '' })], ['GitHub', 'GitLab', 'GitLab', 'Bitbucket', 'git.exemplo', 'repositório'], 'a casa do repositório');
igual([repoDe(NADA), repoDe({ lugar: 'gitlab.com/ana/loja', github: '' }), repoDe({ lugar: 'loja', github: '' })], ['ana/loja', 'ana/loja', 'loja'], 'o nome curto');
igual([enderecoWeb(NADA, '/pulls'), enderecoWeb({ github: '' }, '/x')], ['https://github.com/ana/loja/pulls', ''], 'só o GitHub tem página para abrir');

/* ---------- quem está juntando ---------- */
igual(quemJunta([tarefa({ vinda: undefined }), tarefa({ id: 'x', raiz: '/p/outro' }), tarefa({ id: 'j', juntada: AGORA }), tarefa({ id: 'certa', raiz: '/p/loja/' })], '/p/loja')?.id, 'certa', 'a tarefa que junta é a deste projeto, com novidade e por terminar');
igual(quemJunta([], '/p/loja'), undefined, 'sem tarefa, ninguém junta');

/* ---------- o selo ---------- */
const selo = (e, ...x) => { const s = seloDe(e, ...x); return s && [s.tom, s.texto]; };
igual(selo(undefined), null, 'sem olhada, sem selo'); igual(selo(com({ tem: false })), null, 'projeto sem repositório de fora: sem selo');
for (const [e, espera, oque, ...x] of [
  [NADA, ['quieto', 'Em dia'], 'nada novo'], [com({ quando: undefined }), ['quieto', 'Novidades'], 'nunca olhou'], [com({ quando: undefined, olhando: true }), ['anda', 'Olhando…'], 'olhando pela primeira vez'], [com({ olhando: true }), ['quieto', 'Em dia'], 'olhar de novo não faz o selo piscar'],
  [novas({ quantas: 1 }), ['novo', '1 novidade'], 'uma'], [novas({ quantas: 1234 }), ['novo', '1.234 novidades'], 'muitas'], [novas(), ['anda', 'Atualizando…'], 'depois do clique', 'atualizar'], [novas(), ['anda', 'Juntando…'], 'um agente junta', undefined, tarefa()], [novas(), ['novo', 'Pronto para juntar'], 'o agente terminou', undefined, tarefa({ atividade: 'parado' })], [NADA, ['quieto', 'Em dia'], 'já juntou: a tarefa não conta mais', undefined, tarefa()],
  [com({ fechado: true, erro: 'O repositório pediu para entrar.' }), ['atencao', 'Sem acesso'], 'repositório fechado'], [com({ sumiu: true }), ['quieto', 'Só aqui'], 'ramo que não foi enviado'], [com({ quando: undefined, erro: 'Sem internet.', semRede: true }), ['quieto', 'Não olhou'], 'sem internet não é alarme'], [com({ quando: undefined, erro: 'O Git falhou.' }), ['atencao', 'Não olhou'], 'erro de verdade chama atenção'], [com({ erro: 'Sem internet.', semRede: true }), ['quieto', 'Em dia'], 'caiu a internet depois de olhar: vale o que já sabia'],
]) igual(selo(e, ...x), espera, `selo, ${oque}`);

/* ---------- o que cada caso oferece ---------- */
const caso = (e, j) => { const c = casoDe(e, j); return [c.acao ?? '', c.botao ?? '', c.tom ?? '']; }, diz = (e, j) => casoDe(e, j).texto;
for (const [e, espera, tem, oque, j] of [
  [NADA, ['', '', ''], /última versão/, 'em dia'], [com({ minhas: 1 }), ['', '', ''], /1 versão sua ainda não foi enviada/, 'em dia, com uma versão só daqui'], [com({ minhas: 4 }), ['', '', ''], /4 versões suas ainda não foram enviadas/, 'em dia, com várias'],
  [com({ quando: undefined }), ['olhar', 'Olhar agora', ''], /ainda não olhou/, 'nunca olhou'], [com({ erro: 'Sem internet.', semRede: true }), ['olhar', 'Olhar de novo', 'atencao'], /Sem internet/, 'não conseguiu olhar'], [com({ fechado: true, erro: 'Pediu para entrar.' }), ['olhar', 'Entrar e olhar', 'atencao'], /Pediu/, 'fechado: a pessoa entra'], [com({ fechado: true, propria: true, erro: 'Pediu a chave.' }), ['terminal', 'Abrir o terminal', 'atencao'], /chave/, 'fechado por chave própria: terminal'], [com({ sumiu: true }), ['', '', ''], /só existe neste computador/, 'ramo só daqui'],
  [novas(), ['atualizar', 'Atualizar o projeto', ''], /^$/, 'caminho comum: só o botão'], [novas({ jeito: 'junta', minhas: 2 }), ['atualizar', 'Atualizar o projeto', ''], /2 versões suas que não foram enviadas\. O trama junta com as de lá\./, 'os dois lados andaram, sem bater'], [novas({ soltos: 1 }), ['atualizar', 'Atualizar o projeto', ''], /^1 arquivo que você mexeu continua como está\.$/, 'o que ela mexeu não é tocado'], [novas({ soltos: 3 }), ['atualizar', 'Atualizar o projeto', ''], /^3 arquivos que você mexeu continuam como estão\.$/, 'o que ela mexeu, no plural'],
  [novas({ mexidos: ['src/a.ts'] }), ['gravar', 'Gravar o meu e atualizar', ''], /mexeu em a\.ts/, 'mexeu no mesmo arquivo, em outro lugar'], [novas({ jeito: 'conflito', conflito: ['x/preco.ts'] }), ['agente', 'Pedir a um agente', 'atencao'], /mesmo lugar em preco\.ts.*você aprova no fim\.$/, 'bateram no mesmo lugar'], [novas({ jeito: 'conflito', conflito: ['x/preco.ts'], mexidos: ['x/preco.ts'] }), ['agente-gravar', 'Gravar e pedir a um agente', 'atencao'], /Antes, o trama grava o que você mudou\./, 'bateram, com mudança por gravar'],
  [novas({ jeito: 'refeito', troca: true }), ['atualizar', 'Atualizar o projeto', ''], /histórico deste ramo foi refeito.*sem perder nada/, 'histórico refeito, sem nada só dela'], [novas({ jeito: 'refeito', minhas: 2 }), ['agente', 'Pedir a um agente', 'atencao'], /suas versões só existem aqui/, 'histórico refeito, com versões dela'], [novas({ jeito: 'refeito', troca: true, mexidos: ['a.ts'] }), ['terminal', 'Abrir o terminal', 'atencao'], /Grave ou guarde/, 'histórico refeito, com mudança por gravar'], [novas({ soltas: true }), ['', '', 'atencao'], /Clone de novo/, 'históricos sem nada em comum'],
  [novas({ jeito: 'conflito', conflito: ['a.ts'] }), ['tarefa', 'Ver a tarefa', ''], /só muda quando você aprovar/, 'um agente já está nisso', tarefa()], [novas({ jeito: 'conflito', conflito: ['a.ts'] }), ['tarefa', 'Ver e aprovar', ''], /Confira e aprove/, 'o agente terminou', tarefa({ atividade: 'parado' })],
]) { igual(caso(e, j), espera, `caso, ${oque}`); ok(tem.test(diz(e, j)), `caso, ${oque}: o texto diz o que importa: ${diz(e, j)}`); }
igual([contagem(novas()), contagem(novas({ quantas: 1, total: 1 }))], ['3 versões novas, 12 arquivos mudam', '1 versão nova, 1 arquivo muda'], 'a contagem');
ok(/ana\/loja/.test(pedidoDeJuncao(novas())) && /pode se perder/.test(pedidoDeJuncao(novas())), 'o pedido ao agente diz de onde vem e o que não pode acontecer');
igual(dizAtualizou({ ok: true, arquivos: 12 }), 'Atualizado. 12 arquivos mudaram.', 'atualizou'); igual(dizAtualizou({ ok: true, arquivos: 0 }), 'Atualizado. O projeto já tinha tudo.', 'nada a trocar'); ok(/não deixou apagar foto\.png/.test(dizAtualizou({ ok: true, arquivos: 1, presos: ['x/foto.png'] })), 'arquivo preso por outro programa'); ok(/submodule/.test(dizAtualizou({ ok: true, arquivos: 1, submodulos: true })), 'repositório dentro de repositório');

/* ---------- as telas que mudam ---------- */
const EX = JSON.parse(fs.readFileSync(new URL('../src/data/porDentroExemplo.json', import.meta.url), 'utf8')).projeto, ix = indice(EX.sistema), telas = (l, prefixo = '', x = ix) => telasQueMudam(x ?? undefined, { arquivos: l.map(([f, st = 'M']) => ({ f, st })), prefixo }).map((t) => [t.nome, t.st, !!t.id]);
igual(telas([['src/clientes/Lista.tsx']]), [['Clientes', 'M', true]], 'a tela do arquivo que mudou'); igual(telas([['README.md'], ['src/preco.ts']]), [], 'arquivo que não é de tela nenhuma'); igual(telas([['src/clientes/Lista.tsx', 'D']]), [['Clientes', 'D', true]], 'tela que sai');
ok(telas([['server/rotas/clientes.ts']]).some(([n]) => n === 'Clientes'), 'a API mudou: a tela que usa ela entra na lista'); igual(telas([['web/src/clientes/Lista.tsx'], ['api/src/clientes/Lista.tsx']], 'web/'), [['Clientes', 'M', true]], 'projeto que é um pedaço do repositório: só o que é dele');
igual(telas([['app/(loja)/trocas/page.tsx', 'A'], ['src/screens/PerfilScreen.tsx', 'A'], ['pages/meus-pedidos/[id].tsx', 'A'], ['pages/index.jsx', 'A'], ['pages/api/x.ts', 'A'], ['app/api/x/route.ts', 'A'], ['src/routes/ajuda/+page.svelte', 'A'], ['src/pages/_app.tsx', 'A']]), [['Ajuda', 'A', false], ['Início', 'A', false], ['Meus pedidos', 'A', false], ['Perfil', 'A', false], ['Trocas', 'A', false]], 'telas que ainda vão chegar, com nome de gente');
igual(telas([['app/novo\u202Eatog/page.tsx', 'A']]), [['Novoatog', 'A', false]], 'nome de tela nova também vem sem letra escondida'); igual(telas([['app/trocas/page.tsx', 'M'], ['app/x/page.tsx', 'A']], '', null), [['X', 'A', false], ['Trocas', 'M', false]], 'sem o mapa ainda, vale o nome do arquivo');

/* ---------- o sino ---------- */
{ const l = [{ root: '/p/loja', nome: 'Loja', e: novas() }], a = avisoDeNovidades(l, {}); igual([a.title, a.body, a.root, a.github], ['Novidades em Loja', '3 versões novas no GitHub. A mais recente: Botão novo', '/p/loja', true], 'um projeto'); igual(avisoDeNovidades([l[0], { root: '/p/g', nome: 'G', e: novas({ github: '', lugar: 'gitlab.com/ana/g' }) }], {}).github, false, 'com um projeto de outra casa, o aviso não leva a marca do GitHub'); igual(avisoDeNovidades(l, a.disse), null, 'a mesma versão só é contada uma vez'); ok(avisoDeNovidades([{ ...l[0], e: novas({ novo: 'c' }) }], a.disse), 'chegou outra: conta de novo'); igual(avisoDeNovidades([{ root: '/p/x', nome: 'X', e: NADA }], {}), null, 'nada novo, nada a dizer'); }
{ const l = ['A', 'B', 'C', 'D'].map((n, i) => ({ root: `/p/${n}`, nome: n, e: novas({ quantas: i + 1 }) })), a = avisoDeNovidades(l, {}); igual([a.title, a.body, a.root, Object.keys(a.disse).length], ['Novidades em 4 projetos', 'A (1), B (2), C (3) e mais 1. Abra o projeto para atualizar.', undefined, 4], 'vários projetos numa frase só'); }

/* ---------- o exemplo da web ---------- */
{ const e = exemploNovidades(AGORA), arquivos = new Set(EX.sistema.pecas.map((x) => x.arquivo)); igual(selo(e), ['novo', '3 novidades'], 'exemplo: tem o que ver'); igual(e.total, e.arquivos.length, 'exemplo: a conta fecha'); const t = telasQueMudam(ix, e).map((x) => x.nome); ok(['Trocas', 'Clientes', 'Relatorio', 'Checkout (detalhe)'].every((n) => t.includes(n)), 'exemplo: as telas que mudam são as do mapa: ' + t.join(', ')); for (const x of e.arquivos) if (x.st !== 'A' && x.f !== 'src/preco.ts') ok(arquivos.has(x.f), 'exemplo: o arquivo existe no projeto de exemplo: ' + x.f); }

console.log(erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : `${feitas} conferências, sem erros`); process.exit(erros.length ? 1 : 0);
