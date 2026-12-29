// Agentes no código (0.20): regras puras e o portão de permissão.
// Uso: node tests/agente-0.20.mjs
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { aplicarTrocas, achado, caminho, conferir, evidencias, ordenar, recusa, termos } from '../src/data/agente.ts';
const require = createRequire(import.meta.url);
const { create, valida } = require('../electron/agente.cjs');
const { TOOLS } = require('../electron/tools.cjs');
const r = {};
const lanca = (f) => { try { f(); return ''; } catch (e) { return String(e.message); } };

// Caminhos e segredos
r.caminhoLimpo = caminho('./src\\App.tsx') === 'src/App.tsx';
r.naoSaiDaPasta = caminho('../fora.txt') === '' && caminho('/etc/passwd') === '' && caminho('C:\\Windows\\x') === '' && caminho('src/../../x') === '';
r.envRecusado = ['.env', '.env.local', 'apps/web/.env.production', 'certs/site.pem', 'id_rsa', 'k/id_ed25519.pub', '.npmrc', 'chaves.bin', 'a/b.p12'].every((f) => !!recusa(f));
r.gitRecusado = !!recusa('.git/config') && !!recusa('.ssh/known_hosts') && !!recusa('x/.aws/credentials');
r.codigoLiberado = ['src/App.tsx', 'README.md', 'env.ts', 'src/environment.ts', '.env.example.md', 'keys/readme.txt', 'package.json'].every((f) => !recusa(f) || f === '.env.example.md');
r.exemploDeEnv = !!recusa('.env.example'); // modelos de .env também ficam fora: a pessoa usa o botão de chaves
r.workflowSoGravar = !recusa('.github/workflows/ci.yml') && !!recusa('.github/workflows/ci.yml', true);

// Trocas exatas
const src = 'const a = 1;\nconst b = 2;\nconst a2 = 1;\n';
const t1 = aplicarTrocas(src, [{ de: 'const b = 2;', por: 'const b = 3;' }]);
r.troca = t1.texto === 'const a = 1;\nconst b = 3;\nconst a2 = 1;\n' && t1.linha === 2;
r.trocaAmbigua = /mais de uma vez/.test(lanca(() => aplicarTrocas(src, [{ de: ' = 1;', por: ' = 9;' }])));
r.trocaSumida = /não achei/.test(lanca(() => aplicarTrocas(src, [{ de: 'const z', por: '' }])));
r.trocaVazia = /vazio/.test(lanca(() => aplicarTrocas(src, [{ de: '', por: 'x' }]))) && /ao menos uma/.test(lanca(() => aplicarTrocas(src, [])));
r.trocasEmOrdem = aplicarTrocas('a\nb\nc', [{ de: 'b', por: 'B' }, { de: 'B\nc', por: 'fim' }]).texto === 'a\nfim';

// Raio-X
r.termos = JSON.stringify(termos('Como o login guarda a sessão do usuário?')) === JSON.stringify(['usuário', 'guarda', 'sessão', 'login']);
r.termosCodigo = termos('onde fica handleSubmit e api.post').includes('handleSubmit') && termos('onde fica handleSubmit e api.post').includes('api.post');
const arq = 'import x from "y";\n\nfunction entrar() {\n  salvar(sessao);\n}\n';
r.confere = conferir(arq, { arquivo: 'a.ts', linha: 4, trecho: 'salvar(sessao);' }).ok === true;
const perto = conferir(arq, { arquivo: 'a.ts', linha: 2, trecho: 'function entrar() {' });
r.corrigeLinha = perto.ok === true && perto.linha === 3;
const longe = conferir(arq + '\n'.repeat(30) + 'fim();\n', { arquivo: 'a.ts', linha: 1, trecho: 'fim();' });
r.achaLonge = longe.ok === true && longe.linha === 36;
r.inventado = conferir(arq, { arquivo: 'a.ts', linha: 4, trecho: 'apagarTudo();' }).ok === false;
r.espacos = conferir(arq, { arquivo: 'a.ts', linha: 4, trecho: '   salvar(sessao);  ' }).ok === true;
const ev = evidencias([{ arquivo: 'src/a.ts', linha: 3, trecho: 'x' }, { arquivo: '.env', linha: 1, trecho: 'SENHA=1' }, { arquivo: '../x', linha: 1, trecho: 'y' }, { arquivo: 'b.ts', trecho: '' }, 'lixo']);
r.evidenciasLimpas = ev.length === 1 && ev[0].arquivo === 'src/a.ts';
r.evidenciasLimite = evidencias(Array.from({ length: 80 }, (_, i) => ({ arquivo: `f${i}.ts`, linha: 1, trecho: 'x' }))).length === 40;

// QA
const a1 = achado({ titulo: 'Trava ao salvar', tipo: 'Bug', gravidade: 'Crítico', passos: ['abrir', 'salvar'] }, 'a', 1);
r.achado = a1.gravidade === 'critico' && a1.tipo === 'bug' && a1.passos.length === 2;
r.achadoApelidos = achado({ titulo: 'x', tipo: 'UX', gravidade: 'high' }, 'b', 2).tipo === 'experiencia' && achado({ titulo: 'x', tipo: 'sugestão', gravidade: 'qualquer' }, 'c', 3).gravidade === 'medio';
r.achadoSemTitulo = /título/.test(lanca(() => achado({ titulo: '  ' }, 'd', 4)));
const ord = ordenar([{ ...a1, id: '1', gravidade: 'baixo' }, { ...a1, id: '2', gravidade: 'critico', feito: true }, { ...a1, id: '3', gravidade: 'alto' }]);
r.ordem = ord.map((x) => x.id).join('') === '312';

// Portão de permissão
const perguntas = [];
let resposta = true, relogio = 0;
const g = create({ confirm: async (p) => { perguntas.push(p); return resposta; }, agora: () => relogio });
const proj = path.join(os.tmpdir(), 'meu-projeto');
r.perguntaUmaVez = (await g.permitir(proj, 'ler', 'mcp')) === true && (await g.permitir(proj, 'ler', 'mcp')) === true && perguntas.length === 1;
r.textoDaPergunta = /de fora do trama/.test(perguntas[0].detalhe) && perguntas[0].codigo === proj && /\.env/.test(perguntas[0].nota);
r.lerNaoLiberaEditar = (await g.permitir(proj, 'editar', 'app')) === true && perguntas.length === 2 && /ALTERAR/.test(perguntas[1].detalhe) && /chat do trama/.test(perguntas[1].detalhe) && /ponto de restauração/.test(perguntas[1].nota);
r.rodarEhSeparado = (await g.permitir(proj, 'rodar', 'app')) === true && perguntas.length === 3;
const outro = path.join(os.tmpdir(), 'outro');
r.editarCobreLer = (await g.permitir(outro, 'editar', 'mcp')) && (await g.permitir(outro, 'ler', 'mcp')) && perguntas.length === 4;
resposta = false;
const neg = path.join(os.tmpdir(), 'negado');
r.recusa = (await g.permitir(neg, 'editar', 'mcp')) === false;
r.naoInsiste = (await g.permitir(neg, 'editar', 'mcp')) === false && perguntas.length === 5;
relogio = 130000;
r.perguntaDeNovoDepois = (await g.permitir(neg, 'editar', 'mcp')) === false && perguntas.length === 6;
// A licença é de quem pediu (0.47.1): a que a pessoa deu à IA do chat não serve para a de fora, nem a de uma ligação para outra.
{
  const vistos = []; let sim = true;
  const l = create({ confirm: async (p) => { vistos.push(p); return p.opcoes ? sim : sim === true; }, agora: () => relogio });
  await l.permitir(proj, 'editar', { via: 'app' });
  await l.permitir(proj, 'editar', 'mcp'); r.licencaDeQuemPediu = vistos.length === 2;
  await l.permitir(proj, 'editar', { via: 'mcp', id: 'lig1', nome: 'Claude Desktop' }); await l.permitir(proj, 'editar', { via: 'mcp', id: 'lig1' }); await l.permitir(proj, 'editar', { via: 'mcp', id: 'lig2', nome: 'Claude Desktop' });
  r.licencaDaLigacao = vistos.length === 4 && /se apresenta como “Claude Desktop”/.test(vistos[2].detalhe);
  // depois de ler algo de fora, a licença dada antes não vale: pergunta a cada mudança, com ela inteira à vista
  const antes = vistos.length;
  for (const m of ['- a\n+ b', '- c\n+ d']) await l.permitir(proj, 'editar', { via: 'app', deFora: true, mudanca: m });
  await l.permitir(proj, 'rodar', { via: 'app', deFora: true }); await l.permitir(proj, 'rodar', { via: 'app', deFora: true });
  r.deForaPerguntaSempre = vistos.length === antes + 4 && vistos[antes].codigo.includes('+ b') && vistos[antes + 1].codigo.includes('+ d') && /leu conteúdo de fora/.test(vistos[antes].detalhe);
  await l.permitir(proj, 'rodar', 'app'); r.deForaNaoViraLicenca = vistos.length === antes + 5;
  r.mudancaQueNaoCabe = /grande demais/.test(await l.permitir(proj, 'editar', { via: 'app', deFora: true, mudanca: 'x'.repeat(700000) }).catch((e) => e.message)) && vistos.length === antes + 5;
  // uma mudança comprida aparece inteira, com rolagem, em vez de ser recusada
  const grande = 'y'.repeat(300000); r.mudancaGrandeInteira = (await l.permitir(proj, 'editar', { via: 'app', deFora: true, mudanca: grande }).catch(() => false)) === true && vistos.at(-1).codigo.endsWith(grande);
  // a pergunta da conversa: só desta vez, até o fim, ou não
  sim = 0; r.perguntaUma = (await l.permitir('', 'pergunta', { titulo: 'Abrir?', codigo: 'https://a.test/x', tambem: 'Este site' })) === true;
  sim = 1; r.perguntaTambem = (await l.permitir('', 'pergunta', { titulo: 'Abrir?', codigo: 'https://a.test/y', tambem: 'Este site' })) === 'tambem';
  sim = true; r.perguntaSim = (await l.permitir('', 'pergunta', { titulo: 'Mudar?', codigo: 'x' })) === true;
  sim = false; r.perguntaNao = (await l.permitir('', 'pergunta', { titulo: 'Abrir?', codigo: 'https://b.test/', tambem: 'Este site' })) === false;
  const n = vistos.length; r.perguntaNaoInsiste = (await l.permitir('', 'pergunta', { titulo: 'Abrir?', codigo: 'https://b.test/', tambem: 'Este site' })) === false && vistos.length === n;
}
// Menos perguntas (0.47.1): ler e editar na mesma pergunta, o resto do motor avisado, e várias edições de uma vez
{
  const vistos = [], avisos = []; let sim = 0;
  const m = create({ confirm: async (p) => { vistos.push(p); return p.opcoes ? sim : true; }, agora: () => relogio, comando: () => 'npm run dev', aoLiberar: (...a) => avisos.push(a) });
  const chat = { via: 'app', id: 'chat:geral:1' };
  r.lerEEditarJuntos = (await m.permitir(proj, 'ler', chat)) === true && (await m.permitir(proj, 'editar', chat)) === true && vistos.length === 1 && /Ler e editar/.test(vistos[0].opcoes?.[0]) && /Só ler/.test(vistos[0].opcoes?.[1]);
  r.rodarMostraOComando = (await m.permitir(proj, 'rodar', chat)) === true && vistos.length === 2 && vistos[1].codigo === `${proj}\nComando: npm run dev` && /podem mexer no seu computador/.test(vistos[1].nota);
  r.segundaVezZero = (await m.permitir(proj, 'ler', { ...chat, id: 'chat:geral:2' })) && (await m.permitir(proj, 'editar', { ...chat, id: 'chat:e1:9' })) && (await m.permitir(proj, 'rodar', chat)) && vistos.length === 2;
  r.avisaOMotor = JSON.stringify(avisos) === JSON.stringify([[proj, 'editar', false], [proj, 'rodar', false]]);
  sim = 1; const so = path.join(os.tmpdir(), 'so-ler'); await m.permitir(so, 'ler', chat); await m.permitir(so, 'editar', chat); r.soLerNaoEdita = vistos.length === 4 && !vistos[3].opcoes && avisos[2].join() === `${so},ler,false`;
  const fora = { ...chat, deFora: true }, lote = ['a.ts\n\n- a\n+ b', 'b.ts\n\n- c\n+ d'], n = vistos.length;
  r.loteNumaPergunta = (await m.permitir(proj, 'editar', { ...fora, lote })) === true && (await m.permitir(proj, 'editar', { ...fora, mudanca: lote[0] })) === true && (await m.permitir(proj, 'editar', { ...fora, mudanca: lote[1] })) === true && vistos.length === n + 1 && lote.every((x) => vistos[n].codigo.includes(x));
  await m.permitir(proj, 'editar', { ...fora, mudanca: lote[0] }); await m.permitir(proj, 'editar', { ...fora, mudanca: `${lote[1]} mais` }); r.loteValeUmaVez = vistos.length === n + 3;
  await m.permitir(proj, 'editar', { ...fora, id: 'chat:outra:1', lote }); await m.permitir(proj, 'editar', { ...fora, mudanca: lote[0] }); r.loteEDaConversa = vistos.length === n + 5;
}
r.lista = g.lista().length === 2 && g.lista()[0].acoes.join() === 'ler,editar,rodar';
r.revogar = g.revogar(proj).length === 1 && g.revogar().length === 0;
r.acaoInvalida = /desconhecida/.test(await g.permitir(proj, 'apagar', 'mcp').catch((e) => e.message));
r.pastaAmpla = [os.homedir(), path.parse(os.homedir()).root, 'relativo/x', '', 'a\nb'].every((p) => !!lanca(() => valida(p)));
r.github = valida('github:dono/repo@claude/ramo') === 'github:dono/repo@claude/ramo' && !!lanca(() => valida('github:x'));

// Um sistema do Debug (0.44): a pessoa vê o nome e o endereço dele, lidos do motor, e não do que a tela mandou
{
  const vistos = []; let sim = true, sis = { id: 's1', nome: 'Loja da Ana', url: 'https://staging.loja.test/painel?x=1', ambiente: 'teste' };
  const d = create({ confirm: async (p) => { vistos.push(p); return sim; }, agora: () => relogio, sistema: async (id) => (id === sis.id ? sis : null) });
  r.debugPergunta = (await d.permitir('debug:s1', 'ler', 'mcp')) === true && vistos.length === 1 && /Loja da Ana/.test(vistos[0].codigo) && vistos[0].codigo.includes('https://staging.loja.test') && /de fora do trama/.test(vistos[0].detalhe) && /abrir as telas de novo/.test(vistos[0].detalhe);
  r.debugDizOQueVai = /fotos/i.test(vistos[0].nota) && /senha/i.test(vistos[0].nota) && !/arquivos de código|\.env/.test(vistos[0].detalhe + vistos[0].nota);
  r.debugUmaVezSo = (await d.permitir('debug:s1', 'ler', 'mcp')) === true && vistos.length === 1;
  sis = { ...sis, url: 'https://outro.test/' }; // a pessoa trocou o endereço: o "sim" era para o outro sistema
  r.debugOutroEndereco = (await d.permitir('debug:s1', 'ler', 'mcp')) === true && vistos.length === 2 && vistos[1].codigo.includes('https://outro.test');
  sis = { ...sis, id: 's2', url: 'https://www.loja.test/', ambiente: 'producao' };
  await d.permitir('debug:s2', 'ler', 'mcp'); r.debugProducaoSoLe = !/abrir as telas/.test(vistos[2].detalhe);
  r.debugSoLer = (await Promise.all(['editar', 'rodar'].map((a) => d.permitir('debug:s2', a, 'mcp').catch((e) => e.message)))).every((x) => /Ação desconhecida/.test(x)) && vistos.length === 3;
  r.debugSumiu = /não está mais/.test(await d.permitir('debug:s9', 'ler', 'mcp').catch((e) => e.message)) && /inválid/.test(await d.permitir('debug:../x', 'ler', 'mcp').catch((e) => e.message));
  sim = false; sis = { ...sis, id: 's3' }; r.debugRecusou = (await d.permitir('debug:s3', 'ler', 'mcp')) === false && (await d.permitir('debug:s3', 'ler', 'mcp')) === false && vistos.length === 4;
  r.debugSemMotor = /inválid|não está mais/.test(await create({ confirm: async () => true }).permitir('debug:s1', 'ler', 'mcp').catch((e) => e.message));
}

// Ferramentas publicadas para a IA
const nomes = TOOLS.map((t) => t.name);
r.ferramentas = ['listar_arquivos', 'ler_codigo', 'buscar_codigo', 'editar_codigo', 'rodar_projeto', 'registrar_investigacao', 'registrar_achado_qa'].every((n) => nomes.includes(n));
r.semPastaLivre = ['ler_codigo', 'editar_codigo', 'rodar_projeto', 'listar_arquivos', 'buscar_codigo'].every((n) => !('raiz' in TOOLS.find((t) => t.name === n).input_schema.properties) && !('root' in TOOLS.find((t) => t.name === n).input_schema.properties));
r.ferramentasDoDebug = ['ver_debug', 'consertar_debug', 'conferir_debug'].every((n) => nomes.includes(n)) && !JSON.stringify(TOOLS.filter((t) => /_debug$/.test(t.name)).map((t) => t.input_schema)).match(/"(url|endereco|senha|producao)"/);
r.esquemasValidos = TOOLS.every((t) => t.input_schema.type === 'object' && t.description.length > 20);

const bad = Object.entries(r).filter(([, v]) => v !== true).map(([k]) => k);
console.log(JSON.stringify({ ok: !bad.length, total: Object.keys(r).length, falhas: bad }, null, 1));
process.exit(bad.length ? 1 : 0);
