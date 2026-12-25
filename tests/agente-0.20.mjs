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
r.textoDaPergunta = /de fora do trama/.test(perguntas[0].mensagem) && perguntas[0].detalhe.includes(proj) && /\.env/.test(perguntas[0].detalhe);
r.lerNaoLiberaEditar = (await g.permitir(proj, 'editar', 'app')) === true && perguntas.length === 2 && /ALTERAR/.test(perguntas[1].mensagem) && /chat do trama/.test(perguntas[1].mensagem) && /ponto de restauração/.test(perguntas[1].detalhe);
r.rodarEhSeparado = (await g.permitir(proj, 'rodar', 'app')) === true && perguntas.length === 3;
const outro = path.join(os.tmpdir(), 'outro');
r.editarCobreLer = (await g.permitir(outro, 'editar', 'mcp')) && (await g.permitir(outro, 'ler', 'mcp')) && perguntas.length === 4;
resposta = false;
const neg = path.join(os.tmpdir(), 'negado');
r.recusa = (await g.permitir(neg, 'editar', 'mcp')) === false;
r.naoInsiste = (await g.permitir(neg, 'editar', 'mcp')) === false && perguntas.length === 5;
relogio = 130000;
r.perguntaDeNovoDepois = (await g.permitir(neg, 'editar', 'mcp')) === false && perguntas.length === 6;
r.lista = g.lista().length === 2 && g.lista()[0].acoes.join() === 'ler,editar,rodar';
r.revogar = g.revogar(proj).length === 1 && g.revogar().length === 0;
r.acaoInvalida = /desconhecida/.test(await g.permitir(proj, 'apagar', 'mcp').catch((e) => e.message));
r.pastaAmpla = [os.homedir(), path.parse(os.homedir()).root, 'relativo/x', '', 'a\nb'].every((p) => !!lanca(() => valida(p)));
r.github = valida('github:dono/repo@claude/ramo') === 'github:dono/repo@claude/ramo' && !!lanca(() => valida('github:x'));

// Um sistema do Debug (0.44): a pessoa vê o nome e o endereço dele, lidos do motor, e não do que a tela mandou
{
  const vistos = []; let sim = true, sis = { id: 's1', nome: 'Loja da Ana', url: 'https://staging.loja.test/painel?x=1', ambiente: 'teste' };
  const d = create({ confirm: async (p) => { vistos.push(p); return sim; }, agora: () => relogio, sistema: async (id) => (id === sis.id ? sis : null) });
  r.debugPergunta = (await d.permitir('debug:s1', 'ler', 'mcp')) === true && vistos.length === 1 && /Loja da Ana/.test(vistos[0].detalhe) && vistos[0].detalhe.includes('https://staging.loja.test') && /de fora do trama/.test(vistos[0].mensagem) && /abrir as telas de novo/.test(vistos[0].mensagem);
  r.debugDizOQueVai = /fotos/i.test(vistos[0].detalhe) && /senha/i.test(vistos[0].detalhe) && !/arquivos de código|\.env/.test(vistos[0].detalhe + vistos[0].mensagem);
  r.debugUmaVezSo = (await d.permitir('debug:s1', 'ler', 'app')) === true && vistos.length === 1;
  sis = { ...sis, url: 'https://outro.test/' }; // a pessoa trocou o endereço: o "sim" era para o outro sistema
  r.debugOutroEndereco = (await d.permitir('debug:s1', 'ler', 'mcp')) === true && vistos.length === 2 && vistos[1].detalhe.includes('https://outro.test');
  sis = { ...sis, id: 's2', url: 'https://www.loja.test/', ambiente: 'producao' };
  await d.permitir('debug:s2', 'ler', 'mcp'); r.debugProducaoSoLe = !/abrir as telas/.test(vistos[2].mensagem);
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
