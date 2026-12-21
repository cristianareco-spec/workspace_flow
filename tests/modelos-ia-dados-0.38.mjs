// 0.38: modelo de cada novelo. Opus/Sonnet/Haiku/Fable ou outro nome; o nome é limpo antes de ir para a
// linha de comando; modelo do Claude só vai para o Claude; trocar de IA volta ao padrão.
// Uso: node tests/modelos-ia-dados-0.38.mjs
import { MODELOS_CLAUDE, ajustarAoMotor, modeloPara, nomeDoModelo, normModelo, opcoesDoMotor } from '../src/data/modelosIA.ts';
import { normNovelo } from '../src/data/novelos.ts';
let falhas = 0;
const ok = (c, m) => { if (!c) { falhas++; console.log('- ' + m); } };

ok(MODELOS_CLAUDE.map((m) => m.nome).join(',') === 'Opus 5.5,Sonnet 5.5,Haiku 5.5,Fable 5.2', 'lista do Claude');
ok(opcoesDoMotor('claude').length === 4 && opcoesDoMotor('auto').length === 4 && opcoesDoMotor('api').length === 4, 'Claude, automático e chave mostram a lista');
ok(opcoesDoMotor('codex').length === 0 && opcoesDoMotor('gemini').length === 0, 'Codex e Gemini: só padrão e campo');
// Limpeza (vai para a linha de comando)
ok(normModelo('claude-sonnet-5-5') === 'claude-sonnet-5-5', 'id normal passa');
ok(normModelo('  gpt-x.1 ') === 'gpt-x.1', 'espaços em volta saem');
for (const ruim of ['a b', 'x;rm -rf', '"opus"', '--model', '$(x)', 'a'.repeat(80), '', 'é']) ok(normModelo(ruim) === '', `nome perigoso bloqueado: ${ruim.slice(0, 12)}`);
// Para onde vai
ok(modeloPara('claude-opus-5-5', 'claude', 'claude') === 'claude-opus-5-5', 'Claude Code recebe modelo do Claude');
ok(modeloPara('claude-opus-5-5', 'auto', 'claude') === 'claude-opus-5-5', 'automático rodando no Claude recebe');
ok(modeloPara('claude-opus-5-5', 'auto', 'codex') === '', 'automático rodando no Codex: padrão');
ok(modeloPara('claude-haiku-5-5', 'api', 'anthropic') === 'claude-haiku-5-5', 'chave da Anthropic recebe');
ok(modeloPara('claude-haiku-5-5', 'api', 'openai') === '', 'chave da OpenAI não recebe modelo do Claude');
ok(modeloPara('modelo-x', 'codex', 'codex') === 'modelo-x', 'Codex com nome digitado');
ok(modeloPara('modelo-x', 'auto', 'codex') === '', 'nome digitado não vale no automático');
ok(modeloPara('modelo-g', 'gemini', 'gemini') === 'modelo-g', 'Gemini com nome digitado');
ok(modeloPara('', 'claude', 'claude') === '', 'vazio = padrão');
// Trocar de IA
ok(ajustarAoMotor('claude-opus-5-5', 'codex') === undefined, 'Claude → Codex volta ao padrão');
ok(ajustarAoMotor('claude-opus-5-5', 'api') === 'claude-opus-5-5', 'Claude → chave mantém');
ok(ajustarAoMotor('modelo-x', 'claude') === undefined, 'nome do Codex → Claude volta ao padrão');
// Nome bonito
ok(nomeDoModelo('claude-sonnet-5-5') === 'Sonnet 5.5' && nomeDoModelo(undefined) === 'Padrão da assinatura' && nomeDoModelo('xyz') === 'xyz', 'nomes na tela');
// Contrato do novelo guarda o modelo limpo
const base = { id: 'nv1', oficio: 'proprio', nome: 'Teste', motor: 'claude' };
ok(normNovelo({ ...base, modelo: 'claude-opus-5-5' })?.modelo === 'claude-opus-5-5', 'novelo guarda o modelo');
ok(!('modelo' in normNovelo({ ...base, modelo: 'a b; x' })), 'novelo descarta modelo inválido');
ok(!('modelo' in normNovelo(base)), 'sem modelo = padrão');

// Linha de comando montada pelo app (electron/agents.cjs): o mesmo filtro.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../electron/agents.cjs', import.meta.url), 'utf8');
ok(/\.\.\.\(modelo \? \['--model', modelo\] : \[\]\)/.test(src), 'Claude Code recebe --model');
ok((src.match(/\.\.\.\(modelo \? \['-m', modelo\] : \[\]\)/g) || []).length === 2, 'Codex e Gemini recebem -m');
const re = new RegExp(/const modelo = \/(.+)\/\.test/.exec(src)[1]);
ok(re.test('claude-opus-5-5') && !re.test('a b') && !re.test('--x'), 'filtro do Electron igual');
console.log(falhas ? `modelos-ia: ${falhas} falha(s)` : 'modelos-ia: sem erros');
process.exit(falhas ? 1 : 0);
