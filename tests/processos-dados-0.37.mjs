// Montador de processos (0.37): padrões, texto livre, limpeza do que a IA devolve e desenho sem cards.
// Uso: node tests/processos-dados-0.37.mjs
import { fasesDoPipe } from '../src/data/pipes.ts';
import { EM_BRANCO, LIMITES, PADROES, lerRespostaIA, montarRascunho, normRascunho, procDoPadrao, rascunhoDoTexto, rascunhoDoPipe, editarPipe, faseDeEntrega } from '../src/data/processos.ts';
let falhas = 0;
const ok = (c, m) => { if (!c) { falhas++; console.log('- ' + m); } };

// 1) Padrões e em branco
ok(PADROES.length >= 9 && PADROES.every((p) => p.fases.some((f) => f.final && !f.saida)), 'todo padrão tem uma conclusão');
const b = procDoPadrao(null, 1);
ok(b.nome === 'Novo processo' && b.fases.length === EM_BRANCO.length, 'em branco: 3 fases genéricas');
ok(procDoPadrao('comercial', 2).fases !== PADROES[0].fases, 'cópia, não a lista do padrão');

// 2) Texto livre
const r1 = rascunhoDoTexto('comercial com 5 fases, implantação e CS');
ok(r1.processos.map((p) => p.nome).join('|') === 'Comercial|Implantação|Customer Success', 'reconhece os três: ' + r1.processos.map((p) => p.nome));
const com = r1.processos[0];
ok(com.fases.filter((f) => !f.saida).length === 5, 'comercial com 5 fases (sem contar a saída): ' + com.fases.map((f) => f.nome));
ok(com.fases.some((f) => f.final && !f.saida) && com.fases.some((f) => f.saida), 'mantém Ganho e Perdido');
ok(r1.ligacoes.length === 2 && r1.ligacoes[0].de === com.id && com.fases[r1.ligacoes[0].fase].nome === 'Ganho', 'liga comercial (Ganho) → implantação: ' + JSON.stringify(r1.ligacoes));
ok(r1.ligacoes[1].para === r1.processos[2].id, 'e implantação → CS');
const r2 = rascunhoDoTexto('Implantação: kickoff, configuração, treinamento, no ar\nDiretoria');
ok(r2.processos[0].fases.map((f) => f.nome).join('|') === 'Kickoff|Configuração|Treinamento|No ar', 'fases ditas pela pessoa: ' + r2.processos[0].fases.map((f) => f.nome));
ok(r2.processos[0].fases.at(-1).final, 'a última vira conclusão');
ok(r2.processos[1].nome === 'Diretoria', 'segunda linha vira outro processo');
const r3 = rascunhoDoTexto('logística reversa com três fases');
ok(r3.processos[0].nome === 'Logística reversa' && r3.processos[0].fases.length === 3, 'processo livre com número por extenso: ' + JSON.stringify(r3.processos[0]));
ok(rascunhoDoTexto('').processos.length === 0, 'vazio não inventa');
ok(rascunhoDoTexto('comercial com 40 fases').processos[0].fases.length <= LIMITES.fases + 1, 'limite de fases');

// 3) O que vem da IA é só dado: limites, nomes limpos, ligações por nome
const sujo = { processos: [
  { nome: '  Comercial  ', cor: 'url(javascript:1)', fases: ['Lead', { nome: 'Ganho', final: true }, { nome: '' }, { nome: 'Perdido', saida: true }] },
  { nome: 'Implantação', fases: [{ nome: 'Kickoff', limite: 3 }, { nome: 'No ar', final: true, limite: 9999 }] },
  { nome: '', fases: ['x'] }, { nome: 'Sem fases', fases: [] },
  ...Array.from({ length: 20 }, (_, i) => ({ nome: '<b>P' + i, fases: ['a'] })),
], ligacoes: [{ de: 'comercial', fase: 'Ganho', para: 'Implantação' }, { de: 'Comercial', fase: 'Ganho', para: 'Comercial' }, { de: 'Fantasma', para: 'Implantação' }] };
const n = normRascunho(sujo);
ok(n.processos.length === LIMITES.processos, 'no máximo 8 processos');
ok(n.processos.every((p) => !/[<>]/.test(p.nome)) && n.processos[0].nome === 'Comercial' && n.processos[0].cor !== 'url(javascript:1)', 'nome e cor limpos');
ok(n.processos[0].fases.length === 3 && n.processos[0].fases[2].saida && n.processos[0].fases[2].final, 'fase vazia sai; saída é conclusão');
ok(n.processos[1].fases[0].limite === 3 && !n.processos[1].fases[1].limite, 'limite absurdo é ignorado');
ok(n.ligacoes.length === 1 && n.ligacoes[0].fase === 1, 'só a ligação válida, achada por nome: ' + JSON.stringify(n.ligacoes));
ok(lerRespostaIA('Claro! ```json\n{"processos":[{"nome":"Suporte","fases":["Novo","Resolvido"]}]}\n```').processos[0].nome === 'Suporte', 'lê JSON com texto em volta');
ok(lerRespostaIA('não sei') === null && lerRespostaIA('{quebrado') === null && lerRespostaIA('{"processos":[]}') === null, 'resposta ruim vira null');

// 4) Desenho: título uma vez por processo, sem cards, saída abaixo, ligação "cria card"
const d = montarRascunho(r1);
const fases = d.els.filter((e) => e.tipo === 'fase_pipe');
ok(d.els.filter((e) => e.tipo === 'texto').map((e) => e.texto).join('|') === 'Comercial|Implantação|Customer Success', 'um título por processo');
ok(fases.every((e) => !e.cards_pipe), 'nasce sem cards de exemplo');
ok(fases.length === r1.processos.reduce((s, p) => s + p.fases.length, 0), 'uma fase no quadro por fase do rascunho');
const perdido = fases.find((e) => e.titulo === 'Perdido');
const ganho = fases.find((e) => e.titulo === 'Ganho' && e.pipe === 'Comercial');
ok(perdido.y > ganho.y && perdido.conclusao, 'Perdido abaixo, como conclusão');
ok(d.links.some((l) => l.para === perdido.ref && l.tracejada), 'seta tracejada até a saída');
ok(!d.links.some((l) => l.de === ganho.ref && l.para === perdido.ref), 'Ganho não leva para Perdido');
const cria = d.links.filter((l) => l.rotulo === 'cria card');
ok(cria.length === 2 && cria[0].de === ganho.ref, 'ligações entre processos: ' + JSON.stringify(cria));
const kick = fases.find((e) => e.titulo === 'Kickoff');
ok(cria[0].para === kick.ref, 'cria card no começo da implantação');
const seq = d.links.filter((l) => !l.rotulo);
ok(seq.length === fases.length - r1.processos.length - 2, 'setas da fila: ' + seq.length);

// 5) Editar um processo que já está no quadro
{
  let seq = 0; const nid = () => 'n' + (++seq);
  const F = (id, fase, x, extra = {}) => ({ id, type: 'pipe', position: { x, y: 0 }, width: 300, height: 400, data: { pipe: 'Vendas', pipeId: 'v', fase, cor: 'azul', ...extra } });
  const nodes = [F('a', 'Lead', 0), F('b', 'Proposta', 390), F('c', 'Ganho', 780, { final: true }),
    { id: 'k1', type: 'pipecard', parentId: 'b', position: { x: 0, y: 0 }, data: { titulo: 'Cliente X' } },
    { id: 'i1', type: 'pipe', position: { x: 0, y: 900 }, data: { pipe: 'Implantação', pipeId: 'i', fase: 'Kickoff', cor: 'roxo' } },
    { id: 'i2', type: 'pipe', position: { x: 390, y: 900 }, data: { pipe: 'Implantação', pipeId: 'i', fase: 'No ar', cor: 'roxo', final: true } }];
  const edges = [{ id: 'e1', source: 'a', target: 'b' }, { id: 'e2', source: 'b', target: 'c' }, { id: 'e3', source: 'i1', target: 'i2' }, { id: 'nota', source: 'a', target: 'c', data: { label: 'ATALHO', dashed: true } }];
  const r = rascunhoDoPipe(nodes, edges, 'v');
  ok(r && r.proc.fases.map((f) => f.nome).join('|') === 'Lead|Proposta|Ganho', 'lê as fases na ordem');
  ok(r.cards.b === 1 && r.outros.length === 1 && r.outros[0].nome === 'Implantação', 'conta cards e acha outros processos');
  // tirar fase com card: bloqueia
  const sem = { ...r.proc, fases: r.proc.fases.filter((f) => f.nome !== 'Proposta') };
  ok(editarPipe(nodes, edges, 'v', sem, [], nid).erro?.includes('Mova os cards'), 'não tira fase com card');
  // renomear, acrescentar no meio, ligar à implantação
  const novo = { ...r.proc, nome: 'Comercial', fases: [r.proc.fases[0], { nome: 'Contato' }, r.proc.fases[1], r.proc.fases[2]] };
  const x = editarPipe(nodes, edges, 'v', novo, [{ fase: 3, para: 'i' }], nid);
  ok(!x.erro, 'editou: ' + x.erro);
  const r2 = rascunhoDoPipe(x.nodes, x.edges, 'v');
  ok(r2.proc.nome === 'Comercial' && r2.proc.fases.map((f) => f.nome).join('|') === 'Lead|Contato|Proposta|Ganho', 'nova ordem: ' + r2.proc.fases.map((f) => f.nome));
  ok(x.nodes.find((n) => n.id === 'k1').parentId === 'b', 'card fica na fase dele');
  ok(x.edges.some((e) => e.id === 'nota'), 'seta marcada pela pessoa fica');
  const lig = x.edges.find((e) => e.source === 'c' && e.target === 'i1');
  ok(lig && lig.data.label === 'CRIA CARD', 'ligou Ganho ao Kickoff');
  ok(r2.ligs.length === 1 && r2.ligs[0].para === 'i', 'lê a ligação de volta');
  ok(x.nodes.filter((n) => n.data.pipeId === 'i').every((n) => n.position.y === 900), 'outro processo não se mexe');
  // desligar
  const y = editarPipe(x.nodes, x.edges, 'v', r2.proc, [], nid);
  ok(!y.edges.some((e) => e.target === 'i1' && e.source === 'c'), 'desligou');
  // precisa de pelo menos uma fase
  ok(editarPipe(nodes, edges, 'v', { ...r.proc, fases: [] }, [], nid).erro, 'não deixa processo vazio');
}

// 6) Ordem das fases: atalho não adianta fase, seta de volta não trava
{
  const n = ['a', 'b', 'c', 'd'].map((id) => ({ id, type: 'pipe', data: { pipeId: 'p' } }));
  const ord = (e) => fasesDoPipe(n, e, 'p').map((x) => x.id).join('');
  ok(ord([{ source: 'a', target: 'b' }, { source: 'b', target: 'c' }, { source: 'c', target: 'd' }, { source: 'd', target: 'b' }, { source: 'a', target: 'c' }]) === 'abcd', 'atalho + retrabalho');
  ok(ord([{ source: 'a', target: 'c' }, { source: 'a', target: 'b' }, { source: 'b', target: 'c' }, { source: 'c', target: 'd' }]) === 'abcd', 'atalho antes da fila');
}

// 7) Regressões da revisão independente
{
  let seq = 0; const nid = () => 'q' + (++seq);
  const F = (id, fase, x, extra = {}) => ({ id, type: 'pipe', position: { x, y: 0 }, width: 300, height: 400, data: { pipe: 'P', pipeId: 'p', fase, cor: 'azul', ...extra } });
  // 14 fases importadas: salvar sem mexer não apaga nada
  const muitas = Array.from({ length: 14 }, (_, i) => F('f' + i, 'Fase ' + i, i * 400));
  const fila = muitas.slice(1).map((n, i) => ({ id: 'e' + i, source: muitas[i].id, target: n.id }));
  const r = rascunhoDoPipe(muitas, fila, 'p');
  const x = editarPipe(muitas, fila, 'p', { ...r.proc, nome: 'Outro' }, [], nid);
  ok(!x.erro && x.nodes.length === 14, 'processo com 14 fases perdeu fases: ' + (x.nodes?.length ?? x.erro));
  // atalho e volta sem rótulo ficam ao acrescentar fase
  const n4 = ['a', 'b', 'c', 'd'].map((id, i) => F(id, id.toUpperCase(), i * 400));
  const e4 = [{ id: 'ab', source: 'a', target: 'b' }, { id: 'bc', source: 'b', target: 'c' }, { id: 'cd', source: 'c', target: 'd' }, { id: 'ac', source: 'a', target: 'c' }, { id: 'cb', source: 'c', target: 'b' }];
  const r4 = rascunhoDoPipe(n4, e4, 'p');
  const y = editarPipe(n4, e4, 'p', { ...r4.proc, fases: [...r4.proc.fases, { nome: 'E' }] }, [], nid);
  ok(y.edges.some((e) => e.id === 'ac') && y.edges.some((e) => e.id === 'cb'), 'atalho/volta desenhados à mão sumiram');
  ok(y.edges.filter((e) => e.source === 'a' && e.target === 'b').length === 1, 'seta da fila duplicada');
  // larguras diferentes não se sobrepõem
  const larg = [F('a', 'A', 0, {}), { ...F('b', 'B', 400), width: 700 }, F('c', 'C', 1200)];
  const el = [{ id: '1', source: 'a', target: 'b' }, { id: '2', source: 'b', target: 'c' }];
  const rl = rascunhoDoPipe(larg, el, 'p');
  const z = editarPipe(larg, el, 'p', { ...rl.proc, fases: [rl.proc.fases[0], { nome: 'N' }, ...rl.proc.fases.slice(1)] }, [], nid);
  const bx = z.nodes.find((n) => n.id === 'b').position.x, cx = z.nodes.find((n) => n.id === 'c').position.x;
  ok(cx >= bx + 700, `fase larga sobreposta: b=${bx} c=${cx}`);
  // cor nova não pinta conclusão nem saída
  const cores = [F('a', 'A', 0), F('g', 'Ganho', 400, { final: true, cor: 'verde' }), F('l', 'Perdido', 0, { final: true, cor: 'cinza' })];
  const ec = [{ id: '1', source: 'a', target: 'g' }, { id: '2', source: 'a', target: 'l', data: { label: 'NÃO SEGUIU', dashed: true } }];
  const rc = rascunhoDoPipe(cores, ec, 'p');
  ok(rc.proc.fases.find((f) => f.nome === 'Perdido').saida, 'Perdido não lido como saída');
  const w = editarPipe(cores, ec, 'p', { ...rc.proc, cor: 'roxo' }, [], nid);
  ok(w.nodes.find((n) => n.id === 'a').data.cor === 'roxo' && w.nodes.find((n) => n.id === 'g').data.cor === 'verde' && w.nodes.find((n) => n.id === 'l').data.cor === 'cinza', 'cores: ' + w.nodes.map((n) => n.data.cor));
  // Perdido que vira etapa perde a seta tracejada
  const v = editarPipe(cores, ec, 'p', { ...rc.proc, fases: rc.proc.fases.map((f) => (f.nome === 'Perdido' ? { id: f.id, nome: 'Perdido' } : f)) }, [], nid);
  ok(!v.edges.some((e) => e.target === 'l' && e.data?.dashed), 'seta tracejada sobrou');
  // nomes repetidos viram processos separados
  const rep = normRascunho({ processos: [{ nome: 'Novo processo', fases: ['A'] }, { nome: 'Novo processo', fases: ['B'] }, { nome: 'novo processo', fases: ['C'] }] });
  ok(rep.processos.map((p) => p.nome.toLowerCase()).join('|') === 'novo processo|novo processo 2|novo processo 3', 'nomes: ' + rep.processos.map((p) => p.nome));
  const des = montarRascunho(rep);
  ok(new Set(des.els.filter((e) => e.tipo === 'fase_pipe').map((e) => e.pipe)).size === 3, 'pipes misturados');
  // fase de entrega: conclusão na fase 0 e sem conclusão
  ok(faseDeEntrega({ fases: [{ nome: 'Feito', final: true }, { nome: 'X' }] }) === 0, 'conclusão na fase 0');
  ok(faseDeEntrega({ fases: [{ nome: 'A' }, { nome: 'B' }, { nome: 'Perdido', saida: true, final: true }] }) === 1, 'sem conclusão: última etapa');
}

console.log(falhas ? `processos-dados: ${falhas} falhas` : 'processos-dados: sem erros');
process.exit(falhas ? 1 : 0);
