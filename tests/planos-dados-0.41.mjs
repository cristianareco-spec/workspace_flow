/**
 * Planos e travas (0.41): com o plano padrão nada fica trancado; sem plano, só CRIAR é travado; a IA recebe uma frase, não uma janela.
 *   node --experimental-strip-types tests/planos-dados-0.41.mjs
 */
import { readFileSync } from 'node:fs';
import * as P from '../src/data/planos.ts';
import * as T from '../src/data/travas.ts';
import { COBRANCA_LIGADA, assinarPlano } from '../src/data/pagamento.ts';
const erros = []; let n = 0; const ok = (v, o) => { n++; if (!v) erros.push(o); };
const janela = () => P.useJanelaPlano.getState().janela, plano = (p) => { P.definirAssinatura({ plano: p, situacao: 'ativa' }); P.fecharPlano(); };

// ---- o que o dono não pediu para mudar
ok(P.PLANOS.trama.centavos === 3990 && P.PLANOS.semente.centavos === 0 && P.PLANOS.teia.centavos === null, 'preços como vieram no kit');
ok(COBRANCA_LIGADA === false && P.OFERTA.mostrarGratis === false && P.OFERTA.diasDeTeste === 0, 'cobrança desligada, sem grátis e sem teste');
ok(P.useAssinatura.getState().plano === 'trama', 'todo mundo começa liberado');
await assinarPlano('trama').then(() => ok(false, 'sem cobrança ligada, assinar não pode dar certo'), (e) => ok(/não está ligada/.test(e.message), 'assinar avisa que a cobrança não está ligada'));

// ---- plano padrão: nada trancado para quem já usa
const CARDS = [['novelo'], ['pipe'], ['crm'], ['build'], ['cena'], ['dev', 'terminal'], ['dev', 'frota'], ['dev', 'n8n'], ['dev', 'passo'], ['dev', 'crm'], ['note'], ['step'], ['web'], ['dev', 'notion'], ['dev', 'clickup']];
for (const [t, k] of CARDS) { ok(T.liberado(T.recursoDoCard(t, k)) && !T.recusaDaIA(T.recursoDoCard(t, k)), `padrão: ${t} ${k ?? ''} livre`); }
let fez = 0; T.comEspaco(50, () => fez++); P.comPlano('automacoes', () => fez++); P.comPlano('dev', () => fez++);
ok(fez === 3 && janela() === null && T.recusaDeEspaco(50) === null, 'padrão: espaços sem limite, automações e modo dev livres, nenhuma janela');

// ---- sem plano: criar é travado, o resto não
plano(null);
for (const [t, k, r] of [['novelo', '', 'novelos'], ['pipe', '', 'pipes'], ['dev', 'crm', 'pipes'], ['build', '', 'cena3d'], ['cena', '', 'cena3d'], ['dev', 'n8n', 'automacoes'], ['dev', 'terminal', 'dev'], ['dev', 'frota', 'dev']]) {
  P.fecharPlano(); ok(T.recursoDoCard(t, k) === r, `${t} ${k} pede ${r}`); ok(!T.liberado(T.recursoDoCard(t, k)) && janela()?.recurso === r, `${t} ${k} abre a janela certa`);
}
for (const [t, k] of [['note'], ['step'], ['web'], ['widget'], ['dev', 'notion'], ['dev', 'clickup']]) ok(T.recursoDoCard(t, k) === null, `${t} ${k ?? ''} é livre em qualquer plano`);
P.fecharPlano(); fez = 0; T.comEspaco(0, () => fez++); ok(fez === 0 && janela()?.recurso === 'espacos', 'sem plano nenhum espaço novo');
P.fecharPlano(); const frase = T.recusaDosCards([{ type: 'note', data: {} }, { type: 'pipe', data: {} }]);
ok(/Pipes e CRM/.test(frase) && /plano trama/.test(frase) && /Nada foi criado/.test(frase) && janela() === null, 'a IA recebe a frase e a janela não abre no meio da conversa');
ok(T.recusaDosCards([{ type: 'note', data: {} }]) === null, 'o que é livre a IA continua criando'); ok(/Espaços/.test(T.recusaDeEspaco(0)), 'a IA também não cria espaço sem plano');

// ---- semente: um espaço
plano('semente'); fez = 0; T.comEspaco(0, () => fez++); ok(fez === 1 && T.recusaDeEspaco(0) === null, 'grátis: o primeiro espaço entra'); T.comEspaco(1, () => fez++); ok(fez === 1 && janela()?.recurso === 'espacos' && /plano trama/.test(T.recusaDeEspaco(1)), 'grátis: o segundo pede o plano');
P.definirAssinatura({ plano: 'trama', situacao: 'atrasada' }); ok(T.liberado('dev'), 'conta atrasada continua com acesso');
ok(T.recusaDaIA('sso') && !P.cobre('trama', 'sso') && P.cobre('teia', 'sso') && P.cobre('teia', 'dev'), 'a teia cobre tudo do trama e o que é de empresa');

// ---- todo card da IA passa pela mesma porta
const ia = readFileSync(new URL('../src/ai/tools.ts', import.meta.url), 'utf8');
ok((ia.match(/replaceBoard\(/g) ?? []).length === 1 && (ia.match(/\.createSpace\(/g) ?? []).length === 1, 'na IA, só a porta conferida grava quadro e cria espaço');
// ---- voz da marca nos textos do plano
const textos = JSON.stringify([P.PLANOS, P.RECURSOS]); ok(!/!/.test(textos) && !/\bTrama\b/.test(textos), 'sem exclamação e "trama" minúsculo');
console.log(erros.length ? 'FALHOU\n- ' + erros.join('\n- ') : `planos-dados: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
