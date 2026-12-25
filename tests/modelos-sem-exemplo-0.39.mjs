// 0.39: no app instalado, os modelos prontos chegam sem dados inventados (cards, linhas de CRM, números).
// 0.44.1: o que foi montado com dados da própria pessoa (o projeto de código, a estratégia de marketing) chega inteiro.
import { registerHooks } from 'node:module';
import { elementosDo, semDadosDeExemplo } from '../src/screens/canvas/semExemplos.ts';
registerHooks({ resolve(s, c, n) { try { return n(s, c); } catch (e) { if (s.startsWith('.') && !/\.\w+$/.test(s)) return n(s + '.ts', c); throw e; } } });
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

// O modelo pronto perde os exemplos no app instalado; na demonstração web, não.
const pronto = TEMPLATES_VENDAS[0], valores = (els) => els.filter((e) => e.tipo === 'widget' && (e.valor !== undefined || e.valores || (Array.isArray(e.linhas) && e.linhas.some((l) => l.valor !== undefined)))).length;
ok(valores(elementosDo(pronto, false)) === 0, 'modelo pronto, app instalado: sem números'); ok(elementosDo(pronto, true) === pronto.els, 'modelo pronto, demonstração web: com os exemplos');
// O projeto de código da pessoa: os números foram lidos da pasta dela.
const { DEMO_INDEX, workspaceTemplate } = await import('../src/data/projectBoard.ts'), { projectTemplate } = await import('../src/data/devProject.ts');
const projeto = { ...DEMO_INDEX, root: '/p/loja', arquivos: 321, linhas: 45678, modulos: [{ nome: 'pequena', arquivos: 1, linhas: 10, area: 'front', linguagem: 'TS' }, { nome: 'grande', arquivos: 9, linhas: 900, area: 'back', linguagem: 'TS' }] };
const quadro = workspaceTemplate(projeto, '/p/loja'), noApp = elementosDo(quadro, false), metrica = (t) => noApp.find((e) => e.widget === 'metrica' && e.titulo === t)?.valor;
ok(metrica('Arquivos') === 321 && metrica('Linhas de código') === 45678 && metrica('Telas') === projeto.screens.length, `projeto da pessoa: os números ficam (${metrica('Arquivos')}, ${metrica('Linhas de código')}, ${metrica('Telas')})`);
ok(noApp === quadro.els && valores(noApp) >= 9, `projeto da pessoa: números e gráficos inteiros (${valores(noApp)})`); ok(elementosDo(projectTemplate(projeto), false).length > 0 && projectTemplate(projeto).daPessoa === true, 'mapa de telas do projeto também é da pessoa');
ok(noApp.find((e) => e.widget === 'ranking').linhas.map((l) => l.nome).join() === 'grande,pequena', 'maiores partes: da maior para a menor');
// A estratégia de marketing: as contas saem do que a pessoa respondeu. O modelo pronto de marketing continua sem números.
const { estrategia, guardarEstrategia, pegarEstrategia, BRIEF_PADRAO } = await import('../src/data/marketing.ts');
const feita = pegarEstrategia(guardarEstrategia({ ...BRIEF_PADRAO, negocio: 'Café da Ana', orcamento: 4000 }));
ok(feita.daPessoa === true && valores(elementosDo(feita, false)) >= 6, 'estratégia que a pessoa respondeu: os números ficam'); ok(valores(elementosDo(estrategia(BRIEF_PADRAO), false)) === 0, 'estratégia de prateleira: sem números');
const { guardarMontado, pegarMontado } = await import('../src/data/processos.ts');
ok(pegarMontado(guardarMontado({ processos: [{ id: 'a', nome: 'Vendas', cor: 'azul', fases: [{ nome: 'Novo' }, { nome: 'Fechado', final: true }] }], ligacoes: [] })).daPessoa === true, 'processo montado no Novo espaço é da pessoa');
console.log(falhas ? `modelos-sem-exemplo: ${falhas} falha(s)` : 'modelos-sem-exemplo: sem erros');
process.exit(falhas ? 1 : 0);
