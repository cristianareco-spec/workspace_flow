// Primeira abertura (0.41): regras puras do que falta neste computador, do que a tela diz e de quando ela abre sozinha.
// Uso: node --experimental-strip-types tests/preparo-dados-0.41.mjs
import { createRequire } from 'node:module';
import { INFO, IDS, acaoDe, avisoFrota, deveAbrirPreparo, dizer, falta, fases, jeitoFio, lerPreparo, tearAgentes, vistos } from '../src/data/preparo.ts';
import { comProjetos, dizerConhecido, lerProjetos, mesmaPasta, nomeDoEndereco, nomeDePasta, nomeDaRaiz, parteDoClone, dizerFase, semProjeto, tempoClone } from '../src/data/comecar.ts';
import { montarTeia } from '../src/data/frotaTeia.ts';
const req = createRequire(import.meta.url);
const { LISTA } = req('../electron/programas.cjs');
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); }; const igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
const p = (id, estado, mais = {}) => ({ id, estado, ...mais });
const tudo = (estado, troca = {}) => IDS.map((id) => p(id, troca[id] ?? estado));

// a tela e o motor falam dos mesmos programas, na mesma ordem
igual(IDS, LISTA.map((x) => x.id), 'tela e motor têm listas diferentes');
ok(IDS.every((id) => INFO[id]?.nome), 'programa sem nome na tela');
const FROTA = ['claude', 'codex', 'cursor', 'antigravity', 'copilot'];
igual(IDS.filter((id) => INFO[id].frota), FROTA, 'quem trabalha na Frota');

// o que falta para seguir
igual(falta(tudo('procurando')), 'Procurando os agentes…', 'enquanto procura');
igual(falta(tudo('falta')), 'Falta o Git e um agente.', 'sem nada');
igual(falta(tudo('falta', { git: 'pronto' })), 'Falta um agente.', 'só com o Git');
igual(falta(tudo('falta', { git: 'pronto', claude: 'entrar' })), 'Falta entrar na conta do Claude Code.', 'agente sem conta');
igual(falta(tudo('falta', { claude: 'pronto' })), 'Falta o Git.', 'agente pronto sem Git');
igual(falta(tudo('falta', { claude: 'pronto', git: 'velho' })), 'O Git deste computador é antigo.', 'Git antigo');
igual(falta(tudo('falta', { claude: 'pronto', git: 'pronto' })), '', 'um agente e o Git bastam');
igual(falta(tudo('procurando', { claude: 'pronto', git: 'pronto' })), '', 'não espera os outros agentes');
igual(falta(tudo('falta', { git: 'pronto', cursor: 'pronto' })), '', 'agente de terminal também serve para seguir');
igual(avisoFrota(tudo('falta', { git: 'pronto', cursor: 'pronto' })), '', 'o Cursor trabalha na Frota: nada a avisar');
for (const id of ['opencode', 'aider', 'gemini']) { const a = avisoFrota(tudo('falta', { git: 'pronto', [id]: 'pronto' })); ok(a.includes(INFO[id].nome) && FROTA.every((x) => a.includes(INFO[x].nome.replace('GitHub ', ''))), `${id} só abre no terminal, e o aviso diz quem trabalha na Frota: ${a}`); }
igual(avisoFrota(tudo('falta', { git: 'pronto', aider: 'pronto', codex: 'pronto' })), '', 'aviso da Frota sobrando');
igual(avisoFrota(tudo('falta', { git: 'pronto' })), '', 'aviso da Frota sem agente nenhum');

// o que a linha diz e o botão que ela tem
igual(dizer(p('claude', 'procurando')).texto, 'Procurando…', 'procurando');
igual(dizer(p('claude', 'pronto', { versao: '2.1.355' })), { texto: 'Versão 2.1.355', tom: 'neutro' }, 'pronto com versão: quem diz "Pronto" é a etiqueta verde');
igual(dizer(p('claude', 'pronto')), { texto: INFO.claude.faz, tom: 'neutro' }, 'pronto sem versão: conta o que ele é');
igual(dizer(p('claude', 'entrar')), { texto: 'Falta entrar na conta', tom: 'atencao' }, 'sem conta');
ok(dizer(p('copilot', 'instalado')).tom === 'neutro' && /ao abrir/.test(dizer(p('copilot', 'instalado')).texto), 'Copilot não pode dizer que está pronto sem saber da conta');
ok(/chave de API/.test(dizer(p('aider', 'instalado')).texto), 'Aider usa chave de API');
ok(/empresa/.test(dizer(p('gemini', 'falta')).texto + INFO.gemini.nota), 'Gemini CLI: falta dizer que ficou só para empresas');
igual(dizer(p('codex', 'falta', { rodando: { acao: 'instalar', terminal: 'x' } })), { texto: 'Instalando…', tom: 'ia' }, 'instalando');
ok(/entrar/i.test(dizer(p('codex', 'entrar', { rodando: { acao: 'entrar', terminal: 'x' } })).texto), 'entrando na conta');
ok(dizer(p('codex', 'falta', { rodando: { acao: 'instalar', terminal: 'x', saiu: 1 } })).tom === 'erro', 'instalação que falhou não aparece como erro');
igual(acaoDe(p('claude', 'falta'))?.texto, 'Instalar', 'botão instalar');
igual(acaoDe(p('git', 'velho'))?.texto, 'Atualizar', 'botão atualizar');
igual(acaoDe(p('claude', 'entrar'))?.texto, 'Entrar na conta', 'botão entrar');
igual(acaoDe(p('claude', 'pronto')), null, 'pronto não tem botão');
igual(acaoDe(p('claude', 'procurando')), null, 'procurando não tem botão');
igual(acaoDe(p('aider', 'instalado')), null, 'Aider não tem conta para entrar');
igual(acaoDe(p('copilot', 'instalado'))?.acao, 'entrar', 'Copilot oferece entrar');
igual(acaoDe(p('codex', 'falta', { rodando: { acao: 'instalar', terminal: 'x' } })), null, 'sem segundo clique enquanto instala');
igual(acaoDe(p('opencode', 'falta', { precisa: 'node' }))?.acao, 'site', 'sem Node: leva para a página oficial');

// a lista curta: quem trabalha na Frota e o que já existe no computador; a ordem não muda quando o estado muda
igual(vistos(tudo('procurando'), false).map((x) => x.id), FROTA, 'lista curta');
igual(vistos(tudo('falta', { aider: 'instalado' }), false).map((x) => x.id), [...FROTA, 'aider'], 'achado entra na lista curta');
igual(vistos(tudo('falta').map((x) => (x.id === 'aider' ? { ...x, rodando: { acao: 'instalar', terminal: 'x' } } : x)), false).map((x) => x.id), [...FROTA, 'aider'], 'quem está instalando não some da lista');
igual(vistos(tudo('falta', { gemini: 'pronto' }), true).map((x) => x.id), IDS.filter((id) => INFO[id].papel === 'agente'), 'lista inteira na ordem fixa');

// a teia da esquerda: cada agente é um fio do urdume; Git, GitHub e o projeto são a trama que passa por eles
igual(jeitoFio(p('claude', 'procurando')), 'procurando', 'fio procurando');
igual(jeitoFio(p('claude', 'falta')), 'solto', 'fio solto');
igual(jeitoFio(p('claude', 'entrar')), 'meio', 'fio com vão');
igual(jeitoFio(p('claude', 'pronto')), 'firme', 'fio firme');
igual(jeitoFio(p('claude', 'falta', { rodando: { acao: 'instalar', terminal: 'x' } })), 'puxando', 'fio sendo puxado');
igual(jeitoFio(p('claude', 'falta', { rodando: { acao: 'instalar', terminal: 'x', saiu: 1 } })), 'solto', 'instalação que falhou solta o fio');
const T = (l, x = {}) => tearAgentes(l, { larg: 440, esq: 84, topo: 46, degrau: 64, projetos: [], ...x });
const t = T(tudo('falta', { git: 'pronto', gh: 'entrar', claude: 'pronto', codex: 'pronto' }));
igual(t.fios.length, 8, 'um fio por agente');
igual(t.faixas.map((l) => [l.id, l.jeito]), [['git', 'firme'], ['gh', 'meio'], ['projeto', 'solto']], 'as três faixas da trama');
ok(t.fios.every((c, i) => c.x >= 84 + 23 && c.x <= 440 - 23 && (!i || c.x > t.fios[i - 1].x)), 'fios fora do lugar');
// 46 px de logo: na mesma altura ninguém encosta, e o fio de cima passa livre entre os dois de baixo
ok(t.fios.every((c, i) => !t.fios[i + 2] || (t.fios[i + 2].y === c.y && t.fios[i + 2].x - c.x >= 54)), 'logos encostados na mesma altura');
ok(t.fios.every((c, i) => !t.fios[i + 1] || (t.fios[i + 1].y !== c.y && t.fios[i + 1].x - c.x > 23 + 4)), 'fio passando por cima de um logo');
igual(T(tudo('falta', { git: 'pronto', claude: 'pronto' }), { projetos: ['loja'] }).faixas[2], { id: 'projeto', nome: 'loja', jeito: 'firme' }, 'com o projeto escolhido a última faixa fecha');
igual(T(tudo('falta'), { projetos: ['loja', 'site'] }).faixas[2].nome, '2 projetos', 'vários projetos numa faixa só');
igual(T(tudo('falta'), { clone: { nome: 'loja', parte: 0.42 } }).faixas[2], { id: 'projeto', nome: 'loja', jeito: 'puxando', parte: 0.42 }, 'a faixa cresce com o que já foi baixado');

// quando abre sozinha
igual(lerPreparo('nada disso'), { v: 1, visto: false, feito: false }, 'guardado estragado');
igual(lerPreparo('{"v":1,"visto":true}'), { v: 1, visto: true, feito: false }, 'guardado bom');
ok(deveAbrirPreparo({ v: 1, visto: false, feito: false }, { real: true, lida: true, tarefas: 0 }), 'primeira vez na Frota');
ok(!deveAbrirPreparo({ v: 1, visto: true, feito: false }, { real: true, lida: true, tarefas: 0 }), 'abre de novo depois de pular');
ok(!deveAbrirPreparo({ v: 1, visto: false, feito: false }, { real: true, lida: true, tarefas: 3 }), 'interrompe quem já usa a Frota');
ok(!deveAbrirPreparo({ v: 1, visto: false, feito: false }, { real: true, lida: false, tarefas: 0 }), 'abre antes de saber se há tarefas');
ok(!deveAbrirPreparo({ v: 1, visto: false, feito: false }, { real: false, lida: true, tarefas: 4 }), 'abre sozinha na versão web');
igual(tearAgentes([], { larg: 440, esq: 88, topo: 44, degrau: 64, projetos: [], pendente: 'velho' }).faixas.at(-1), { id: 'projeto', nome: 'velho', jeito: 'meio' }, 'projeto sem histórico: a faixa leva o nome dele, mas não fecha');
igual(['preparar', 'ferramentas', 'comecar'].map((x) => fases(x).atual), [0, 1, 2], 'três passos na ordem'); igual(fases('preparar').lista.length, 3, 'três passos');

// endereço colado: o nome da pasta aparece antes de clonar, e o motor lê igual
const { lerEndereco } = req('../electron/comecar.cjs');
for (const [txt, nome, url] of [
  ['https://github.com/ana/loja', 'loja', 'https://github.com/ana/loja.git'],
  ['  https://github.com/ana/loja.git  ', 'loja', 'https://github.com/ana/loja.git'],
  ['https://github.com/ana/loja/tree/main/src?tab=readme#topo', 'loja', 'https://github.com/ana/loja.git'],
  ['github.com/ana/loja/', 'loja', 'https://github.com/ana/loja.git'],
  ['ana/loja.js', 'loja.js', 'https://github.com/ana/loja.js.git'],
  ['git clone https://github.com/ana/loja.git', 'loja', 'https://github.com/ana/loja.git'],
  ['gh repo clone ana/loja', 'loja', 'https://github.com/ana/loja.git'],
  ['git@github.com:ana/loja.git', 'loja', 'git@github.com:ana/loja.git'],
  ['ssh://git@git.empresa.com:2222/time/loja.git', 'loja', 'ssh://git@git.empresa.com:2222/time/loja.git'],
  ['https://gitlab.com/time/sub/loja/-/tree/main', 'loja', 'https://gitlab.com/time/sub/loja.git'],
  ['https://git.empresa.com/time/loja', 'loja', 'https://git.empresa.com/time/loja'],
]) {
  igual(nomeDoEndereco(txt), nome, `nome de ${txt}`);
  igual(lerEndereco(txt), { url, nome }, `endereço de ${txt}`);
}
for (const [txt, re] of [
  ['', /Cole o endereço/], ['loja', /endereço/], ['http://github.com/ana/loja', /https/], ['https://ana:segredo@github.com/ana/loja', /senha|chave/],
  ['https://segredo@github.com/ana/loja', /senha|chave/], ['file:///etc', /endereço/], ['ext::sh -c id', /endereço/], ['--upload-pack=x', /endereço/], ['-x/y', /endereço/],
  ['https://github.com/ana', /endereço/], ['C:\\projetos\\loja', /endereço/], ['/home/ana/loja', /endereço/], ['../loja', /endereço/], ['git@-oProxyCommand=x:ana/loja', /endereço/], ['https://github.com/ana/..', /endereço/],
]) {
  let e = ''; try { e = 'aceitou ' + JSON.stringify(lerEndereco(txt)); } catch (x) { e = x.message; }
  ok(re.test(e) && !/aceitou/.test(e), `endereço ruim "${txt}": ${e}`);
  ok(!/segredo/.test(e), 'a senha do endereço apareceu na mensagem');
  igual(nomeDoEndereco(txt), '', `nome de endereço ruim "${txt}"`);
}
igual(nomeDePasta('Loja da Ana'), 'loja-da-ana', 'pasta do projeto novo'); igual(nomeDePasta('  Pão & Café 2! '), 'pao-cafe-2', 'pasta sem acento nem sinal');
igual(nomeDePasta('...'), '', 'nome vazio'); igual(nomeDePasta('CON'), 'con-projeto', 'nome proibido no Windows'); igual(nomeDePasta('a'.repeat(90)).length, 60, 'nome comprido');
igual(nomeDePasta('.git'), 'git', 'nome com ponto na frente');

// clonar: o progresso só anda para a frente e diz o que está acontecendo
const partes = [['ligando', 0], ['contando', 50], ['baixando', 0], ['baixando', 42], ['baixando', 100], ['montando', 10], ['arquivos', 50], ['arquivos', 100]].map(([f, n]) => parteDoClone(f, n));
ok(partes.every((x, i) => x >= 0 && x <= 1 && (!i || x >= partes[i - 1])), 'progresso volta para trás: ' + partes.join(' '));
ok(partes.at(-1) === 1, 'progresso não termina em 1');
ok(['ligando', 'contando', 'baixando', 'montando', 'arquivos'].every((f) => dizerFase(f).length > 4), 'fase sem nome');
igual(tempoClone(18_400), '18 s', 'segundos'); igual(tempoClone(80_000), '1 min 20 s', 'minutos'); igual(tempoClone(120_000), '2 min', 'minuto cheio');

// os projetos da Frota: vários, sem repetir, e o que foi guardado antes continua valendo
igual(lerProjetos(null, null), [], 'nada guardado'); igual(lerProjetos('quebrado', '/p/loja'), ['/p/loja'], 'lista estragada não perde o projeto antigo');
igual(lerProjetos('["/p/site","/p/loja"]', '/p/loja'), ['/p/site', '/p/loja'], 'o antigo já está na lista'); igual(lerProjetos('["/p/site",3,"",null]', '/p/loja'), ['/p/site', '/p/loja'], 'só textos');
igual(comProjetos(['/p/a'], ['/p/b', '/p/a/', '/p/b']), ['/p/a', '/p/b'], 'juntar sem repetir'); igual(semProjeto(['/p/a', '/p/b'], '/p/a/'), ['/p/b'], 'tirar da lista');
ok(comProjetos(Array.from({ length: 60 }, (_, i) => `/p/${i}`), ['/p/novo']).length === 40 && comProjetos(Array.from({ length: 60 }, (_, i) => `/p/${i}`), ['/p/novo']).at(-1) === '/p/novo', 'a lista tem limite e o novo fica');
ok(mesmaPasta('C:\\Projetos\\Loja', 'c:/projetos/loja/') && !mesmaPasta('/p/Loja', '/p/loja'), 'no Windows a maiúscula e a barra não importam; no resto importam');
igual(nomeDaRaiz('C:\\Projetos\\loja\\'), 'loja', 'nome da pasta no Windows'); igual(nomeDaRaiz('/p/loja'), 'loja', 'nome da pasta');
const dia = 86400000, hoje = new Date().setHours(12, 0, 0, 0); // meio-dia: o teste não muda de resultado conforme a hora em que roda
igual(dizerConhecido({ root: '/p/a', nome: 'a', conversas: 1, ultima: hoje - 2 * dia, agentes: ['claude'], git: true }, hoje), '1 conversa. A última há 2 dias', 'uma conversa');
igual(dizerConhecido({ root: '/p/a', nome: 'a', conversas: 12, ultima: hoje - 1000, agentes: ['claude'], git: true }, hoje), '12 conversas. A última hoje', 'várias conversas, hoje');
igual(dizerConhecido({ root: '/p/a', nome: 'a', conversas: 3, ultima: hoje - 1.2 * dia, agentes: [], git: false }, hoje), '3 conversas. A última ontem', 'ontem');

// projeto escolhido e ainda sem tarefa: aparece na teia, com o fio solto
const teia = montarTeia([], { propostas: [], agora: hoje, alturas: new Map(), movidos: {}, projetos: [['/p/loja', 'loja'], ['/p/site', 'site']] });
igual(teia.nos.map((n) => [n.id, n.data.nome, n.data.vazio]), [['r:/p/loja', 'loja', true], ['r:/p/site', 'site', true]], 'projetos sem tarefa na teia');
ok(teia.nos[1].position.y >= teia.nos[0].position.y + 132, 'projetos vazios um por cima do outro');
const uma = { id: 't1', root: '/p/loja', raiz: '/p/loja', projeto: 'loja', titulo: 'T', pedido: 'P', agente: 'claude', ramo: 'x', base: 'main', criada: hoje, viva: true, atividade: 'trabalhando', desde: hoje, ultimoSinal: hoje, mudou: { arquivos: 0, mais: 0, menos: 0 } };
const mista = montarTeia([uma], { propostas: [], agora: hoje, alturas: new Map(), movidos: {}, projetos: [['/p/site', 'site'], ['/p/loja', 'loja']] });
igual(mista.nos.filter((n) => n.type === 'projeto').map((n) => [n.data.nome, !!n.data.vazio]), [['loja', false], ['site', true]], 'quem tem tarefa vem antes, sem repetir o projeto');

console.log(JSON.stringify({ erros }, null, 1)); process.exit(erros.length ? 1 : 0);
