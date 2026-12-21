// Pipes e IA (0.34): campo novo de regra vale no pipe inteiro; a IA move e cria cards passando pelas regras
// (exigir campos, regras de entrada). Uso: npx vite --port 5199 & BASE=http://localhost:5199 node tests/pipes-ia-0.34.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.BASE || 'http://localhost:5199';
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', (e) => erros.push('app: ' + e.message));
await page.goto(base + '/'); await page.waitForSelector('.abertura', { state: 'detached', timeout: 8000 }).catch(() => {});
await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.getByRole('button', { name: 'Começar em branco' }).click(); await page.waitForTimeout(900);
const r = await page.evaluate(async () => {
  const { runTool } = await import('/src/ai/tools.ts');
  const esp = (await runTool('listar_espacos', {})).output.tela_atual.espaco_id;
  const c = await runTool('criar_elementos', { espaco_id: esp, elementos: [
    { ref: 'a', tipo: 'fase_pipe', pipe: 'Compras', titulo: 'Pedido' },
    { ref: 'b', tipo: 'fase_pipe', pipe: 'Compras', titulo: 'Aprovado' },
  ], ligacoes: [{ de: 'a', para: 'b' }] }, 'app');
  const ids = c.output.criados ?? c.output.elementos ?? c.output.ids;
  const q0 = (await runTool('ler_quadro', { espaco_id: esp })).output.elementos.filter((e) => e.tipo === 'fase_pipe');
  const aprovado = q0.find((e) => /Aprovado/.test(JSON.stringify(e)));
  await runTool('editar_elementos', { espaco_id: esp, mudancas: [{ id: aprovado.id, regras: [{ quando: 'entrar', fazer: 'exigir', campos: ['Centro de custo'] }] }] }, 'app');
  const q = (await runTool('ler_quadro', { espaco_id: esp })).output.elementos.filter((e) => e.tipo === 'fase_pipe');
  return { fases: q.map((e) => JSON.stringify(e)), ids };
});
const comCampo = r.fases.filter((f) => f.includes('Centro de custo')).length;
ok(r.fases.length === 2, 'fases criadas: ' + r.fases.length);
ok(comCampo === 2, 'campo novo da regra só ficou numa fase: ' + r.fases.join('\n'));

// a IA move e cria cards passando pelas regras (modelo Pipes ligados: Proposta exige Valor, prazo + 5, 2 subtarefas)
await page.goto(base + '/'); await page.waitForSelector('.abertura', { state: 'detached', timeout: 8000 }).catch(() => {});
await page.getByRole('button', { name: 'Novo espaço', exact: true }).click();
const dlg = page.getByRole('dialog', { name: 'Novo espaço' });
await dlg.getByRole('button', { name: /Processos e pipes/ }).first().click();
await dlg.getByText('Ver exemplos prontos').click(); // 0.37: os exemplos ficam atrás do montador
await dlg.getByRole('button', { name: 'Começar com Pipes ligados: vendas → implantação' }).click();
await page.waitForTimeout(2500);
const m = await page.evaluate(async () => {
  const { runTool } = await import('/src/ai/tools.ts');
  const esp = (await runTool('listar_espacos', {})).output.tela_atual.espaco_id;
  const ler = async () => (await runTool('ler_quadro', { espaco_id: esp })).output.elementos;
  let q = await ler();
  const prop = q.find((e) => e.tipo === 'fase_pipe' && e.pipe === 'Vendas' && e.titulo === 'Proposta');
  const escola = q.find((e) => e.tipo === 'card_pipe' && e.titulo === 'Escola Aprender');
  const o = {};
  const r1 = await runTool('editar_elementos', { espaco_id: esp, mudancas: [{ id: escola.id, fase_pipe: prop.id }] }, 'app');
  o.bloqueio = JSON.stringify(r1.output.nao_movidos ?? null);
  const r2 = await runTool('editar_elementos', { espaco_id: esp, mudancas: [{ id: escola.id, campos: { Valor: 'R$ 6.400' }, fase_pipe: prop.id }] }, 'app');
  o.movidos = JSON.stringify(r2.output.movidos ?? null);
  q = await ler();
  const e2 = q.find((e) => e.tipo === 'card_pipe' && e.titulo === 'Escola Aprender');
  o.fase = e2.fase; o.check = (e2.checklist ?? []).join('|'); o.resumo = e2.resumo;
  const r3 = await runTool('criar_elementos', { espaco_id: esp, elementos: [{ tipo: 'card_pipe', fase_pipe: prop.id, titulo: 'Loja Nova', campos: { Valor: 'R$ 1.000' } }] }, 'app');
  o.rodaram = JSON.stringify(r3.output.regras_rodaram ?? null);
  q = await ler();
  const n = q.find((e) => e.tipo === 'card_pipe' && e.titulo === 'Loja Nova');
  o.checkNovo = (n?.checklist ?? []).join('|');
  return o;
});
ok(/Valor/.test(m.bloqueio), 'IA moveu card sem o Valor exigido: ' + m.bloqueio);
ok(/Proposta/.test(m.movidos) && m.fase === 'Proposta', 'IA não moveu depois de preencher: ' + m.movidos + ' fase=' + m.fase);
ok(/Montar a proposta/.test(m.check) && /Enviar ao cliente/.test(m.check), 'regras de entrada não rodaram ao mover pela IA: ' + m.check);
ok(/Prazo/.test(m.rodaram) && /Montar a proposta/.test(m.checkNovo), 'regras não rodaram no card criado pela IA: ' + m.rodaram + ' / ' + m.checkNovo);
console.log(erros.length ? `pipes-ia: ${erros.length} falha(s)\n- ${erros.join('\n- ')}` : 'pipes-ia: sem erros');
await b.close();
process.exit(erros.length ? 1 : 0);
