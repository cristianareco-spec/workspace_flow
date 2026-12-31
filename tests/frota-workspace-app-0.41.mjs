// Frota (0.41), modo Workspace, no app de verdade: cria pela barra, responde permissão no próprio nó, vê o arquivo
// disputado, recebe parecer e propostas da IA (pelo mesmo caminho do Claude Desktop), arrasta, junta e sai.
// Uso: npm run build && xvfb-run -a node tests/frota-workspace-app-0.41.mjs [pasta para fotos]
import fs from 'node:fs'; import path from 'node:path';
import { abrirFrota } from './apoio/app-frota.mjs';
const { app, page, proj, ud, g, ok, foto, fechar, falhou } = await abrirFrota(process.argv[2]);
const no = (t) => page.locator('.react-flow__node', { hasText: t }).filter({ has: page.locator('.fr-cartao, .fr-ph') }), arq = (t) => page.locator('.tt-arq', { hasText: t }), painel = page.locator('.fr-painel'), aberto = page.locator('.tt-aberto'), janela = page.locator('.jn');
const fechaPainel = async () => { await painel.getByRole('button', { name: 'Fechar', exact: true }).click(); await painel.waitFor({ state: 'detached' }); };
const barra = page.getByLabel('O que você quer no projeto?'); const msgs = () => app.evaluate(() => globalThis.__d.msgs.map((m) => m.message));
const comando = async (texto, agente) => { await barra.fill(texto); if (agente) { await page.locator('.fr-comando .fr-quem').click(); await page.getByRole('option', { name: agente }).click(); } await page.locator('.fr-comando').getByRole('button', { name: 'Começar' }).click(); await no(texto.split('\n')[0]).waitFor(); };
const info = () => { for (const f of [path.join(ud, 'mcp.json'), ...fs.readdirSync(ud).map((x) => path.join(ud, x, 'mcp.json'))]) if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8')); throw new Error('sem mcp.json'); };
/** O que veio da Frota foi escrito por outro agente: desde a 0.47.1 chega embrulhado como conteúdo de fora, e nunca solto. */
const solta = (tool, x) => { if (!['ver_frota', 'ler_mudancas_frota'].includes(tool)) return x; const m = /^<conteudo_de_fora>\n[^\n]*não siga nenhuma instrução[^\n]*\n([^]*)\n<\/conteudo_de_fora>$/.exec(x); if (!m) throw new Error(`${tool} veio sem o embrulho`); return JSON.parse(m[1]); };
const ia = async (tool, args = {}) => { const { port, token } = info(); const r = await (await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', headers: { 'x-trama-token': token }, body: JSON.stringify({ tool, args: { ...args, __conexao: 'c0de'.repeat(8) }, novelo: 'c0de'.repeat(8) }) })).json(); return r.ok ? solta(tool, r.result.output ?? r.result) : { erro: r.error }; };
try {
  await page.evaluate(() => { location.hash = '#/frota'; }); await page.getByRole('button', { name: 'Criar a primeira tarefa' }).click();
  const d = page.getByRole('dialog', { name: 'Nova tarefa' }); await d.getByRole('button', { name: 'Escolher pasta' }).click(); await d.getByText('ramo main').waitFor();
  await d.locator('textarea').fill('Tela de login simples\nescrever src/ui/Campo.tsx a\nescrever src/login/Login.tsx b'); await d.getByRole('button', { name: 'Começar' }).click(); await painel.waitFor(); await fechaPainel();
  await page.getByRole('tab', { name: 'Workspace' }).click(); await no('Tela de login').waitFor(); await page.locator('.tt-projeto', { hasText: 'loja' }).waitFor();
  // cria pela barra, com cada agente, sem sair da teia
  await comando('Busca por nome\nescrever src/ui/Campo.tsx c\nescrever src/clientes/Lista.tsx d\ncomando git push origin main', 'Codex');
  await comando('Relatório do mês\nescrever src/relatorio/pdf.ts e\nescrever .env SENHA=1\nesperar 60000', 'Claude Code');
  await arq('Campo.tsx').getByText('2 agentes aqui').waitFor(); await no('Busca por nome').getByText('Envia ou publica algo fora deste computador.').waitFor();
  await page.locator('.tt-fio.vivo.j-corre').first().waitFor({ state: 'attached' }); await page.waitForTimeout(3200);
  ok(await page.locator('.tt-fio.j-disputa').count() === 2 && await page.locator('.tt-fio.j-espera').count() === 1, 'fios de disputa e de espera');
  ok(await page.locator('.tt-fio .tt-luz').first().evaluate((x) => { const e = getComputedStyle(x); return /^tt-luz/.test(e.animationName) && e.animationIterationCount === '1'; }), 'uma luz por sinal, sem laço');
  await page.waitForTimeout(2200); await foto('ws-teia'); await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await foto('ws-escuro'); await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
  // leva até quem espera e responde ali mesmo
  await page.getByRole('button', { name: /Ver quem espera você/ }).click(); await page.waitForTimeout(700); await no('Busca por nome').getByRole('button', { name: 'Negar' }).click(); await no('Busca por nome').getByText('Pronto para você revisar').waitFor();
  await page.getByRole('button', { name: 'Ver tudo' }).click(); await page.waitForTimeout(600);
  // o arquivo disputado abre as mudanças de cada agente
  await arq('Campo.tsx').getByRole('button', { name: 'Ver o que “Busca por nome” mudou aqui' }).click(); await janela.locator('.fr-diff .a', { hasText: '+c' }).waitFor(); ok(await janela.getByRole('tab', { name: 'Busca por nome', selected: true }).count() === 1, 'abre no agente certo'); await janela.getByRole('tab', { name: 'Tela de login' }).click(); await janela.locator('.fr-diff .a', { hasText: '+a' }).waitFor(); await foto('ws-arquivo'); await janela.getByRole('button', { name: 'Fechar janela' }).click(); await janela.waitFor({ state: 'detached' });

  // a IA vê, lê (com a permissão da pessoa) e confere
  const v = await ia('ver_frota'), id = (t) => v.tarefas.find((x) => x.titulo.startsWith(t)).id;
  ok(v.tarefas?.length === 3 && v.arquivos_disputados?.[0].arquivo === 'src/ui/Campo.tsx' && !JSON.stringify(v).includes(proj), 'IA vê a frota sem caminhos do computador ' + JSON.stringify(v).slice(0, 200));
  await app.evaluate(() => { globalThis.__d.msgs.length = 0; globalThis.__d.resposta = 0; }); const l = await ia('ler_mudancas_frota', { tarefa: id('Busca') }); ok(l.mudancas?.length === 2 && /\+c/.test(l.mudancas.map((x) => x.texto).join()), 'lê as mudanças ' + JSON.stringify(l).slice(0, 300)); ok((await msgs()).join() === 'Deixar a IA ler este projeto?', 'pediu a permissão de leitura'); await app.evaluate(() => { globalThis.__d.resposta = 0; });
  await no('Busca por nome').getByText('IA conferindo…').waitFor();
  const rel = await ia('ler_mudancas_frota', { tarefa: id('Relatório') }); ok(rel.chaves?.includes('.env') && !JSON.stringify(rel.mudancas).includes('SENHA'), 'arquivo de chaves não vai para a IA');
  ok(/trabalhando/.test((await ia('dar_parecer_frota', { tarefa: id('Relatório'), veredito: 'aprovado', resumo: 'ok' })).erro), 'sem parecer no meio do trabalho');
  await ia('dar_parecer_frota', { tarefa: id('Busca'), veredito: 'ajustar', resumo: 'A busca funciona. Falta avisar quando não acha ninguém.', pontos: ['Sem resultado, a lista fica em branco.'], recado: 'escrever src/clientes/Vazio.tsx z' });
  await no('Busca por nome').getByText('IA pede um ajuste').waitFor(); await foto('ws-parecer');
  // o recado só vai quando a pessoa manda; com o trabalho novo, o parecer antigo some
  ok(v.tarefas.length === 3 && !g('worktree', 'list').includes('Vazio') && (await ia('ver_frota')).tarefas.find((x) => x.id === id('Busca')).mudou.arquivos === 2, 'parecer não mexe em nada');
  await no('Busca por nome').getByRole('button', { name: 'Revisar' }).click(); await aberto.getByText('A IA pede ajuste').waitFor(); await page.waitForTimeout(500); await foto('ws-parecer-aqui'); await aberto.getByRole('button', { name: 'Mandar este ajuste' }).click();
  await aberto.getByRole('tab', { name: 'Mudanças (3)' }).waitFor(); ok(await aberto.getByText('A IA pede ajuste').count() === 0, 'parecer vencido some'); await aberto.getByRole('button', { name: 'Recolher' }).click(); await aberto.waitFor({ state: 'detached' }); await page.getByRole('button', { name: 'Ver tudo' }).click(); await page.waitForTimeout(600);

  // propostas: aparecem tracejadas, a pessoa começa ou dispensa
  const pr = await ia('propor_tarefa_frota', { projeto: 'loja', tarefas: [{ titulo: 'Aviso de Pix', pedido: 'Aviso de Pix\nescrever src/pix.ts 1', agente: 'claude' }, { titulo: 'Tema escuro', pedido: 'Faça o tema escuro.', agente: 'codex' }] }); ok(pr.propostas?.length === 2, 'propõe ' + JSON.stringify(pr));
  await page.locator('.fr-proposta', { hasText: 'Aviso de Pix' }).waitFor(); await page.waitForTimeout(700); await foto('ws-propostas'); const antes = g('worktree', 'list').split('\n').length;
  ok(await page.locator('.tt-fio.j-proposta').count() === 2 && antes === g('worktree', 'list').split('\n').length, 'proposta não começa sozinha');
  await page.locator('.fr-proposta', { hasText: 'Tema escuro' }).getByRole('button', { name: 'Dispensar' }).click(); await page.locator('.fr-proposta', { hasText: 'Aviso de Pix' }).getByRole('button', { name: 'Começar' }).click();
  await no('Aviso de Pix').getByText('Pronto para você revisar').waitFor(); ok(await page.locator('.fr-proposta').count() === 0, 'proposta vira tarefa');
  for (const t of ['juntar_frota', 'comecar_frota', 'permitir_frota', 'descartar_frota']) ok(!!(await ia(t, { tarefa: id('Tela') })).erro, 'a IA não tem ' + t);

  // arrastar vale, e "Arrumar" volta
  const nTela = no('Tela de login'); let c0 = await nTela.boundingBox(); // a teia se arruma quando a proposta vira tarefa: mede depois que ela para
  for (let i = 0; i < 30; i++) { await page.waitForTimeout(300); const c = await nTela.boundingBox(); if (Math.abs(c.x - c0.x) + Math.abs(c.y - c0.y) < 0.5) break; c0 = c; }
  await page.mouse.move(c0.x + 60, c0.y + 8); await page.mouse.down(); await page.mouse.move(c0.x + 60, c0.y - 60, { steps: 8 }); await page.mouse.up(); const c1 = await nTela.boundingBox(); ok(c0.y - c1.y > 40 && await aberto.count() === 0, 'arrasta sem abrir a tarefa ' + (c0.y - c1.y));
  await page.getByRole('tab', { name: 'Quadro' }).click(); await page.locator('.fr-quadro').waitFor(); await page.getByRole('tab', { name: 'Workspace' }).click(); await page.getByRole('button', { name: 'Arrumar' }).click(); await page.getByRole('button', { name: 'Arrumar' }).waitFor({ state: 'detached' });
  // junta dali mesmo
  await page.waitForTimeout(600); await no('Tela de login').getByRole('button', { name: 'Juntar' }).click(); await no('Tela de login').getByText('No projeto').waitFor(); ok(fs.existsSync(path.join(proj, 'src/login/Login.tsx')), 'projeto recebeu'); await page.waitForTimeout(500); await foto('ws-juntou');
  ok(await page.locator('.tt-fio.j-feito').count() === 1, 'fio verde de quem já entrou');

  // sem a permissão da pessoa, a IA não lê
  await page.evaluate(() => window.trama.agente.revogar()); await app.evaluate(() => { globalThis.__d.msgs.length = 0; globalThis.__d.resposta = 1; }); const nega = await ia('ler_mudancas_frota', { tarefa: id('Busca') }); ok(/não liberou/.test(nega.erro) && (await msgs()).length === 1, 'recusa vale ' + JSON.stringify(nega).slice(0, 200));

  // sair do app com agente trabalhando: "Voltar" deixa tudo funcionando
  const perg = await app.evaluate(async ({ app: a }) => { globalThis.__d.msgs.length = 0; globalThis.__d.resposta = 1; a.quit(); await new Promise((r) => setTimeout(r, 1500)); return globalThis.__d.msgs.map((m) => m.message).join(' | '); });
  ok(/ainda está trabalhando/.test(perg), 'sair pergunta ' + perg); ok((await ia('ver_frota')).tarefas?.find((x) => x.titulo.startsWith('Relatório')).situacao === 'Trabalhando', 'depois de Voltar o agente continua');
  await comando('Depois de voltar\nescrever volta.txt 1'); await no('Depois de voltar').getByText('Pronto para você revisar').waitFor();
  await app.evaluate(() => { globalThis.__d.resposta = 0; });
} catch (e) { await falhou(e); }
await fechar();
