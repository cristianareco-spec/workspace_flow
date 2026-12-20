// Pipes e IA (0.34): ao editar uma fase com uma regra que cria um campo novo, o campo vale no pipe inteiro
// (todas as fases), não só nesta. Uso: npx vite --port 5199 & BASE=http://localhost:5199 node tests/pipes-ia-0.34.mjs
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
console.log(erros.length ? `pipes-ia: ${erros.length} falha(s)\n- ${erros.join('\n- ')}` : 'pipes-ia: sem erros');
await b.close();
process.exit(erros.length ? 1 : 0);
