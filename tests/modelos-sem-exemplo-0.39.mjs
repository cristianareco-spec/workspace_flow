// 0.39: no app instalado, os modelos prontos chegam sem dados inventados (cards, linhas de CRM, números).
import { semDadosDeExemplo } from '../src/screens/canvas/semExemplos.ts';
// Amostra no formato dos modelos (templatesPipes, templatesVendas, templatesMkt).
const TEMPLATES_PIPES = [{ id: 'pp', els: [
  { tipo: 'fase_pipe', ref: 'v1', titulo: 'Lead', cards_pipe: [{ titulo: 'Clínica Sorriso', campos: { Valor: 'R$ 3.200' } }] },
  { tipo: 'card', titulo: 'Lead', texto: 'Responder em até 1 hora.' },
] }];
const TEMPLATES_VENDAS = [{ id: 'vd', els: [
  { tipo: 'crm', ref: 'b', colunas: [{ nome: 'Negócio', tipo: 'title' }], linhas: [['Plano anual', 'Proposta', '25.000']] },
  { tipo: 'notion', ref: 'n', colunas: [], linhas: [['x']] },
  { tipo: 'widget', widget: 'metrica', titulo: 'Receita', valor: 168400, tendencia: '+22%', valores: [1, 2] },
  { tipo: 'widget', widget: 'funil', titulo: 'Funil', linhas: [{ nome: 'Visitantes', valor: '42000' }, 'Vendas'] },
  { tipo: 'widget', widget: 'agenda', titulo: 'Follow-ups', linhas: [{ nome: 'Ligar para Hospital São Lucas', valor: '09:30' }] },
  { tipo: 'widget', widget: 'anel', titulo: 'Meta', detalhe: '94 de 120', valor: 78 },
  { tipo: 'grupo', titulo: 'Raias', linhas: [{ nome: 'RH' }] },
] }];

let falhas = 0;
const ok = (c, m) => { if (!c) { falhas++; console.log('- ' + m); } };
const todos = [...TEMPLATES_PIPES, ...TEMPLATES_VENDAS];
ok(todos.length > 0, 'há modelos');
for (const t of todos) {
  const els = semDadosDeExemplo(t.els);
  ok(els.length === t.els.length, `${t.id}: nenhum elemento some`);
  for (const e of els) {
    if (e.widget === 'agenda') ok(e.linhas === undefined, `${t.id}: agenda sem compromissos inventados`);
    if (e.widget === 'funil') ok(e.linhas?.[0]?.nome === 'Visitantes', `${t.id}: o funil guarda o nome das etapas`);
    if (e.widget === 'anel') ok(e.detalhe === undefined, `${t.id}: sem "94 de 120"`);
    if (e.tipo === 'grupo') ok(e.linhas?.length === 1, `${t.id}: raias continuam`);
    if (e.tipo === 'fase_pipe') ok(e.cards_pipe.length === 0, `${t.id}: fase sem cards`);
    if (e.tipo === 'crm' || e.tipo === 'notion') ok(e.linhas.length === 0, `${t.id}: base sem linhas`);
    if (e.tipo === 'widget') {
      ok(e.valor === undefined && e.valores === undefined, `${t.id}: widget sem números`);
      if (Array.isArray(e.linhas)) ok(e.linhas.every((l) => typeof l === 'string' || l.valor === undefined), `${t.id}: etapas sem valores`);
    }
    if (e.tipo === 'card') ok(!!e.texto, `${t.id}: textos que explicam o passo ficam`);
  }
}
// O original não muda (a demonstração web continua com os exemplos).
const pipe = TEMPLATES_PIPES.find((t) => t.els.some((e) => e.tipo === 'fase_pipe'));
semDadosDeExemplo(pipe.els);
ok(pipe.els.some((e) => e.tipo === 'fase_pipe' && e.cards_pipe.length > 0), 'o modelo original fica intacto');
console.log(falhas ? `modelos-sem-exemplo: ${falhas} falha(s)` : 'modelos-sem-exemplo: sem erros');
process.exit(falhas ? 1 : 0);
