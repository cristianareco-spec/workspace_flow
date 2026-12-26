/**
 * As regras das conexões da IA (0.47): o que cada ferramenta de fora faz, o que passa sozinho em cada nível, SQL que só
 * consulta e os endereços aceitos. Os nomes são de servidores oficiais.
 *   node tests/conexoes-regras-0.47.mjs
 */
import { createRequire } from 'node:module';
const R = createRequire(import.meta.url)('../electron/conexoes-regras.cjs'), erros = []; let n = 0;
const ok = (c, m) => { n++; if (!c) erros.push(m); }, igual = (a, b, m) => { const [x, y] = [a, b].map((v) => JSON.stringify(v)); ok(x === y, `${m}: deu ${x}, queria ${y}`); };
const tipo = (name, annotations, o) => R.tipoDe({ name, ...(annotations && { annotations }) }, { oficial: true, ...o });

/* 1. pelo nome */
for (const x of ['list_issues', 'get_issue', 'search_docs', 'notion-search', 'notion-fetch', 'clickup_get_task', 'slack_read_channel', 'listDeployments', 'getDeploymentEvents', 'API-get-user', 'whoami', 'list_deleted_items', 'get_delete_status', 'resolve-library-id', 'query-docs', 'browser_test_x', 'download_file', 'list_updates', 'get_release'])
  igual(tipo(x), 'le', `lê: ${x}`);
for (const x of ['create_issue', 'update_issue', 'notion-create-pages', 'notion-update-page', 'save_comment', 'add_label', 'create_or_update_file', 'get_or_create_project', 'deploy_to_vercel', 'apply_migration', 'moveCard', 'set_issue_state', 'merge_pull_request', 'coisa_estranha', ''])
  igual(tipo(x), 'muda', `muda: ${x}`);
for (const x of ['send_message', 'slack_send_message', 'publish_post', 'invite_user', 'sendEmail']) igual(tipo(x), 'envia', `envia: ${x}`);
for (const x of ['delete_project', 'remove_member', 'pause_project', 'reset_branch', 'create_and_delete', 'cancel_subscription', 'refund_payment', 'dropTable', 'DELETE_ROW', 'purge_cache', 'revoke-token', 'archive_page', 'get_and_delete']) igual(tipo(x), 'semvolta', `sem volta: ${x}`);
for (const x of ['execute_sql', 'run_query', 'execute', 'graphql', 'exec']) igual(tipo(x), 'aberta', `livre: ${x}`);

/* 2. a marca do servidor ajuda, mas não vence o nome */
igual(tipo('delete_all', { readOnlyHint: true }), 'semvolta', 'marca de leitura em quem apaga');
igual(tipo('aggregate', { readOnlyHint: true }), 'aberta', 'aggregate do MongoDB grava com $out');
igual(tipo('coisa', { readOnlyHint: true }), 'le', 'oficial, com marca de leitura e nome neutro');
igual(tipo('track_event_types', { readOnlyHint: true }), 'le', 'oficial, com marca de leitura e um nome que parece mudar');
igual(R.tipoDe({ name: 'create_x', annotations: { readOnlyHint: true } }), 'muda', 'servidor da pessoa: a marca não esconde uma ação');
igual(R.tipoDe({ name: 'list_x' }), 'muda', 'servidor da pessoa sem marca: pergunta');
igual(R.tipoDe({ name: 'list_x', annotations: { readOnlyHint: true } }), 'le', 'servidor da pessoa com marca e nome de leitura');
igual(tipo('coisa', { destructiveHint: true }), 'semvolta', 'marca de destruir em nome neutro');
igual(tipo('update_issue', { destructiveHint: true }), 'muda', 'atualizar não vira sem volta só pela marca');
igual(tipo('list_x', { readOnlyHint: false }), 'muda', 'o próprio servidor diz que não é só leitura');
igual(tipo('list_x', { destructiveHint: true }), 'semvolta', 'nome de leitura com marca de destruir');
igual(tipo('execute_sql', null, { marcas: { le: ['execute_sql'] } }), 'le', 'o catálogo sabe mais: só leitura garantida pelo servidor');
igual([null, undefined, {}, { name: 5 }].map((f) => R.tipoDe(f)), ['muda', 'muda', 'muda', 'muda'], 'ferramenta sem nome');

/* 3. o que cada nível faz */
const quadro = Object.fromEntries(R.NIVEIS.map((v) => [v, ['le', 'muda', 'envia', 'semvolta', 'aberta'].map((t) => R.decidir(v, t, { code: 'await api.x()' }))]));
igual(quadro, { ler: ['passa', 'nega', 'nega', 'nega', 'nega'], perguntar: ['passa', 'pergunta', 'sempre', 'sempre', 'sempre'], livre: ['passa', 'passa', 'passa', 'sempre', 'passa'] }, 'quadro de decisões');
igual(R.decidir('inventado', 'muda'), 'nega', 'nível desconhecido vale como só ler');
igual([R.decidir('ler', 'aberta', { query: 'select * from pedidos' }), R.decidir('perguntar', 'aberta', { query: 'select 1' }), R.decidir('ler', 'aberta', { query: 'delete from x' }), R.decidir('livre', 'aberta', { query: 'drop table x' }), R.decidir('livre', 'aberta', { query: 'update x set a = 1' }), R.decidir('livre', 'aberta', { query: 'update x set a = 1 where id = 2' }), R.decidir('livre', 'aberta', { code: 'await cf.kv.delete("a")' }), R.decidir('livre', 'aberta', { query: 'select 1; update x set a = 1; select 2 where true' })],
  ['passa', 'passa', 'nega', 'sempre', 'sempre', 'passa', 'sempre', 'sempre'], 'pedido livre');
igual(['le', 'muda', 'envia', 'semvolta', 'aberta'].map((t) => R.aparece('ler', t)), [true, false, false, false, true], 'só ler: o que muda some da lista'); ok(['muda', 'semvolta'].every((t) => R.aparece('livre', t) && R.aparece('perguntar', t)), 'nos outros níveis tudo aparece');

/* 4. SQL */
for (const s of ['select 1', 'SELECT * FROM a WHERE b = 1;', 'with x as (select count(*) from a) select * from x', '-- apagar tudo\nselect 1', "select 'drop table x' as t", 'select "delete" from t', 'show tables', 'explain select 1', 'select a, count(*) over (partition by b) from c order by 1 limit 10', '(select 1) union (select 2)', "select replace(a, 'b', 'c') from d", 'select date_trunc(\'day\', em) d, sum(v) from p group by 1'])
  ok(R.sqlSoLe(s), `só consulta: ${s}`);
for (const s of ['', '   ', 'delete from a', 'select 1; delete from a', 'with x as (delete from a returning *) select * from x', 'select * into b from a', 'select pg_terminate_backend(1)', 'select minha_funcao()', 'explain analyze delete from a', 'create table a(b int)', 'select 1 /* oi */; drop table a', 'update a set b = 1', 'copy a to program \'x\'', 'set role admin; select 1', 'select/**/pg_sleep(1)', 'do $$ begin delete from a; end $$', 'select dblink(\'x\', \'y\')', 'call apaga()', 'table a; truncate a', 'select $$oi$$; drop table x', "select 1 from a where b = 'x'';'; delete from a; --'", 'vacuum', 'select setval(\'s\', 1)', 'select lo_import(\'x\')', 'x'])
  ok(!R.sqlSoLe(s), `não é só consulta: ${s}`);
ok(!R.soConsulta({}) && !R.soConsulta({ code: 'select 1' }) && R.soConsulta({ query: 'select 1', project_id: 'abc' }) && !R.soConsulta({ query: ['select 1', 'drop table a'] }) && !R.soConsulta({ query: 'select 1', modo: 'delete' }), 'consulta dentro dos argumentos');
{ const t0 = Date.now(); R.sqlSoLe('('.repeat(90_000)); R.sqlSoLe("'".repeat(90_001)); R.sqlSoLe('/*'.repeat(45_000)); R.sqlSoLe('$a$'.repeat(30_000)); R.sqlSoLe('a '.repeat(50_000)); R.pedidoApaga('update '.repeat(14_000)); ok(Date.now() - t0 < 1500, `texto feito para travar: ${Date.now() - t0} ms`); }

/* 5. endereços */
const e = (u, o) => R.endereco(u, o)?.href ?? null;
igual([e('https://mcp.linear.app/mcp'), e('http://mcp.linear.app/mcp'), e('http://127.0.0.1:3845/mcp', { local: true }), e('http://127.0.0.1:3845/mcp'), e('https://a:b@x.com'), e('javascript:alert(1)'), e('file:///etc/passwd'), e('nada'), e('http://192.168.0.5/mcp', { local: true }), e('https://192.168.0.5/mcp')],
  ['https://mcp.linear.app/mcp', null, 'http://127.0.0.1:3845/mcp', null, null, null, null, null, null, 'https://192.168.0.5/mcp'], 'https, ou http só neste computador');
igual(['https://localhost/x', 'https://127.0.0.1/x', 'https://10.0.0.1/x', 'https://172.20.1.1/x', 'https://169.254.169.254/latest', 'https://roteador.local/x', 'https://[::1]/x', 'https://[fd00::1]/x', 'https://auth.linear.app/x', 'http://auth.linear.app/x', 'https://api.internal/x', 'https://2130706433/x', 'https://0x7f.1/x'].map((u) => !!R.endereco(u, { de: 'https://mcp.linear.app/mcp' })),
  [false, false, false, false, false, false, false, false, true, false, false, false, false], 'um servidor da internet não aponta para dentro da rede da pessoa');
igual([e('http://127.0.0.1:9/login', { de: 'http://127.0.0.1:8/mcp' }), e('https://192.168.0.9/login', { de: 'https://192.168.0.5/mcp' })], ['http://127.0.0.1:9/login', 'https://192.168.0.9/login'], 'servidor de casa pode apontar para casa');

/* 6. a pergunta */
{ const p = R.pergunta({ quem: 'O Claude', conexao: 'Linear', f: { name: 'create_issue' }, tipo: 'muda', args: { title: 'Botão', body: 'a\nb', time: { id: 1 } } });
  igual([p.titulo, p.codigo.split('\n').slice(0, 5), p.longa], ['O Claude quer mudar algo em Linear. Permitir?', ['create_issue', 'title: Botão', 'body:', 'a', 'b'], false], 'pergunta de mudar');
  const g = R.pergunta({ quem: 'O Codex', conexao: 'Supabase', f: { name: 'x' }, tipo: 'semvolta', args: { q: 'a'.repeat(30_000) } }); ok(g.longa && g.codigo.length < 20_000 && /só para esta vez/.test(g.detalhe), 'pedido enorme diz que foi cortado'); }

console.log(JSON.stringify({ erros }, null, 1)); console.log(erros.length ? `conexoes-regras: ${erros.length} de ${n} falharam` : `conexoes-regras: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
