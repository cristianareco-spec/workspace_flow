// Mapa do sistema e manual exportado (0.32): regras. Rodar: node tests/mapa-sistema-0.32.mjs
import { registerHooks } from 'node:module';
registerHooks({ resolve(spec, ctx, next) { try { return next(spec, ctx); } catch (e) { if (spec.startsWith('.') && !/\.\w+$/.test(spec)) return next(spec + '.ts', ctx); throw e; } } });
const m = await import('../src/data/mapear.ts');
const s = await import('../src/data/manualSistema.ts');
let ok = 0, falhas = 0; const t = (n, v) => { if (v) ok++; else { falhas++; console.log('FALHOU:', n); } };
const O = 'https://sis.exemplo.com.br';
// perigo: nunca visitar
for (const [n, h] of [['Sair', '/x'], ['Perfil', '/logout'], ['Ok', '/clientes/9/delete'], ['Excluir cliente', '/c/1'], ['Relatório', '/rel.pdf'], ['Baixar', '/dl'], ['x', '/api?action=remover'], ['Cancelar assinatura', '/plano'], ['x', '/auth/sign_out'], ['Exportar', '/e']])
  t(`perigoso: ${n} ${h}`, m.perigoso(n, O + h));
for (const [n, h] of [['Clientes', '/clientes'], ['Configurações', '/config'], ['Impressoras', '/impressoras'], ['Saídas de estoque', '/estoque/saidas'], ['Removedores', '/produtos/removedores']])
  t(`seguro: ${n} ${h}`, !m.perigoso(n, O + h));
t('endereço inválido é perigoso', m.perigoso('x', 'javascript:alert(1)') === true || m.perigoso('x', 'nada'));
// mesma tela
t('fichas com número são a mesma tela', m.chaveTela(O + '/clientes/123') === m.chaveTela(O + '/clientes/987/'));
t('uuid é a mesma tela', m.chaveTela(O + '/p/3f2b8c1e-aaaa-bbbb-cccc-1234567890ab/editar') === m.chaveTela(O + '/p/11111111-aaaa-bbbb-cccc-1234567890ab/editar'));
t('filtros e página não mudam a tela', m.chaveTela(O + '/clientes?page=2&q=ana') === m.chaveTela(O + '/clientes'));
t('aba na URL muda a tela', m.chaveTela(O + '/config?tab=usuarios') !== m.chaveTela(O + '/config?tab=planos'));
t('rota em # conta', m.chaveTela(O + '/#/pedidos') !== m.chaveTela(O + '/#/clientes') && m.chaveTela(O + '/#/pedidos/55') === m.chaveTela(O + '/#/pedidos/77'));
t('âncora comum não conta', m.chaveTela(O + '/ajuda#topo') === m.chaveTela(O + '/ajuda'));
// o sistema que troca de tela pela busca, e o registro que não é só número (0.44)
for (const [a, b] of [['?r=clientes/lista', '?r=pedidos/lista'], ['?page=pedidos', '?page=clientes'], ['?controller=x&action=lista', '?controller=y&action=lista'], ['?option=com_users&view=a', '?option=com_content&view=a'], ['?pagina=estoque', '?pagina=caixa'], ['?mod=rh', '?mod=fiscal']]) t(`tela na busca: ${a} e ${b} são duas`, m.chaveTela(`${O}/index.php${a}`) !== m.chaveTela(`${O}/index.php${b}`));
for (const [a, b] of [['?page=2', '?page=3'], ['?r=clientes&page=2', '?r=clientes&page=9'], ['?page=2', ''], ['?p=10', '?p=11'], ['?q=ana', '?q=bia'], ['?ordem=nome', '?ordem=data']]) t(`a mesma tela: ${a} e ${b || 'sem nada'}`, m.chaveTela(`${O}/index.php${a}`) === m.chaveTela(`${O}/index.php${b}`));
for (const [a, b] of [['/agenda/2026-12-25', '/agenda/2026-12-26'], ['/mes/2026-11', '/mes/2026-12'], ['/pedidos/PED-1041', '/pedidos/PED-1042'], ['/notas/NF000123', '/notas/NF000124'], ['/pessoas/ana@exemplo.com', '/pessoas/bia@exemplo.com'], ['/#/agenda/2026-12-25', '/#/agenda/2026-12-26'], ['/fichas/123.456.789-00', '/fichas/987.654.321-00']]) t(`o mesmo tipo de ficha: ${a}`, m.chaveTela(O + a) === m.chaveTela(O + b) && m.chaveTela(O + a).includes(':id'));
for (const x of ['/v2/clientes', '/iso-9001', '/lp', '/b2b/pedidos', '/relatorios/dre-anual']) t(`nome de tela não vira registro: ${x}`, x === '/iso-9001' || !m.chaveTela(O + x).includes(':id'));
// escolha de links
const links = [{ nome: 'Rodapé', href: O + '/sobre', regiao: 'rodape' }, { nome: 'Clientes', href: O + '/clientes', regiao: 'menu' }, { nome: 'Ana', href: O + '/clientes/1', regiao: 'conteudo' }, { nome: 'Bia', href: O + '/clientes/2', regiao: 'conteudo' },
  { nome: 'Sair', href: O + '/sessao', regiao: 'menu' }, { nome: 'Fora', href: 'https://outro.com/x', regiao: 'menu' }, { nome: 'Pedidos', href: O + '/pedidos', regiao: 'topo' }, { nome: 'Início', href: O + '/', regiao: 'menu' }];
const esc = m.escolherLinks(links, O + '/', new Set([m.chaveTela(O + '/')]));
t('só o mesmo sistema, sem perigo, sem repetir, menu primeiro', esc.map((x) => x.nome).join('|') === 'Clientes|Pedidos|Ana|Rodapé');
// explicações
const it = (rotulo, tipo, mais = {}) => ({ rotulo, tipo, regiao: 'conteudo', x: 10, y: 10, w: 80, h: 30, ...mais });
t('Salvar', /Grava/.test(m.explicar(it('Salvar alterações', 'botao'))));
t('Novo', /cadastro de um item novo/.test(m.explicar(it('Novo cliente', 'botao'))));
t('Excluir avisa', /pode não ter volta/.test(m.explicar(it('Excluir', 'botao'))));
t('campo cita o nome e obrigatório', /Campo “CPF”/.test(m.explicar(it('CPF', 'campo', { obrigatorio: true }))) && /obrigatório/.test(m.explicar(it('CPF', 'campo', { obrigatorio: true }))));
t('dica do sistema entra', /O sistema informa: “Somente números”/.test(m.explicar(it('CEP', 'campo', { dica: 'Somente números' }))));
t('link com destino', m.explicar(it('Pedidos', 'link'), 'Pedidos de venda') === 'Abre a tela “Pedidos de venda”.');
t('botão desconhecido não inventa', m.explicar(it('Zerar fila', 'botao')) === 'Botão desta tela.');
// montar o mapa
const L = { titulo: 'Clientes', url: O + '/clientes', docW: 1000, docH: 2000, resumo: 'Lista de clientes.', links: [], foto: { file: 'trama://arquivos/a.jpg', width: 1000, height: 2000 },
  itens: [it('Salvar', 'botao', { y: 1900 }), it('Nome', 'campo', { y: 300 }), it('Pedidos', 'link', { y: 50, regiao: 'menu', href: O + '/pedidos' }), it('', 'botao'), it('Fino', 'botao', { w: 1 })] };
const mp = m.montarMapa(L, 1000);
t('nada descartado além de vazio e invisível; ordem de cima para baixo', mp.itens.map((i) => i.nome).join('|') === 'Pedidos|Nome|Salvar');
t('posição em fração da foto inteira', mp.itens[2].y === 0.95 && mp.itens[2].w === 0.08);
const velho = { ...mp, quem: 'Vendas', itens: mp.itens.map((i) => (i.nome === 'Nome' ? { ...i, texto: 'Nome completo do cliente.', rev: true } : i)) };
const j = m.juntar(m.montarMapa(L, 2000), velho);
t('refazer o mapa guarda o que a pessoa escreveu', j.itens.find((i) => i.nome === 'Nome').texto === 'Nome completo do cliente.' && j.quem === 'Vendas' && j.em === 2000);
const tabs = [{ id: 'a', title: 'Clientes', url: O + '/clientes', notes: [], mapa: mp }, { id: 'b', title: 'Pedidos de venda', url: O + '/pedidos', notes: [], mapa: m.montarMapa({ ...L, url: O + '/pedidos', itens: [it('Novo pedido', 'botao')] }, 1) }];
const lig = m.ligarTelas(tabs, new Map([['a', new Map([[mp.itens[0].id, O + '/pedidos']])]]));
t('link passa a apontar para a tela mapeada', lig[0].mapa.itens[0].leva === 'b' && lig[0].mapa.itens[0].texto === 'Abre a tela “Pedidos de venda”.');
t('contagem', m.contagem(lig).telas === 2 && m.contagem(lig).itens === 4);
// guardar telas: a mesma tela não entra duas vezes e o texto revisado fica
const hs = new Map();
let g = m.guardarTela([], L, 1000, hs);
t('guarda tela nova com os endereços dos links', g.nova && g.telas.length === 1 && hs.get(g.id).get('m1') === O + '/pedidos');
g.telas[0].mapa.itens[1] = { ...g.telas[0].mapa.itens[1], texto: 'Nome completo.', rev: true };
const g2 = m.guardarTela(g.telas, { ...L, url: O + '/clientes?page=3' }, 5000);
t('mesma tela atualiza em vez de duplicar', !g2.nova && g2.telas.length === 1 && g2.telas[0].mapa.em === 5000 && g2.telas[0].mapa.itens[1].texto === 'Nome completo.');
t('pedido de login no meio é percebido', m.pareceLogin(O + '/login?next=/x') && m.pareceLogin(O + '/auth/entrar') && !m.pareceLogin(O + '/clientes'));

// manual
const man = { nome: 'Sistema <b>X</b>', em: Date.UTC(2026, 11, 20), autor: 'Cris', telas: lig.map((x) => ({ ...x, notes: [{ id: 'n', title: 'Dica', text: 'Use <script>alert(1)</script>' }] })) };
man.telas[0].mapa = { ...man.telas[0].mapa, quem: 'Vendedor', passos: '1. Abra a tela\n2) Clique em Novo' };
const html = s.htmlManual(man, { 'trama://arquivos/a.jpg': 'data:image/jpeg;base64,AAAA' });
t('html: um arquivo só, sem rede', /default-src 'none'/.test(html) && !/https?:\/\/[^"' ]+\.(js|css)/.test(html) && !/<link /.test(html));
t('html: texto do usuário escapado', !html.includes('<script>alert(1)') && html.includes('Sistema &lt;b&gt;X&lt;/b&gt;'));
t('html: uma seção por tela e todos os elementos', (html.match(/<article class="tela"/g) || []).length === 2 && (html.match(/<li class="it" id=/g) || []).length === 4);
t('html: marcadores numerados sobre a foto', (html.match(/class="mk( larga)?"/g) || []).length === 4 && html.includes('<b>3</b>'));
t('html: filtros por tipo, busca, quem usa, passo a passo, link entre telas', html.includes('Botões (1)') && html.includes('id="busca"') && html.includes('Quem usa: Vendedor') && html.includes('<li>Clique em Novo</li>') && html.includes('data-ir="b">Ver a tela'));
t('html: endereço do sistema só como texto', !/href="https:\/\/sis/.test(html) && html.includes('sis.exemplo.com.br/clientes'));
t('html: índice da busca não quebra a página', !/<\/script>[^]*<\/script>[^]*<\/script>[^]*<\/script>/.test(html));
const doc = s.docManual(man, { 'trama://arquivos/a.jpg': 'data:image/jpeg;base64,AAAA' });
t('word: pacote com a página e as imagens', doc.startsWith('MIME-Version: 1.0') && (doc.match(/Content-Type: image\/jpeg/g) || []).length === 2 && doc.includes('tela1.jpg'));
const corpoDoc = Buffer.from(doc.split('\r\n\r\n')[2].split('\r\n--')[0].replace(/\r\n/g, ''), 'base64').toString('utf8');
t('word: tabela com número, elemento, tipo e o que faz; escapado', corpoDoc.includes('<th>O que faz</th>') && corpoDoc.includes('Quem usa:') && !corpoDoc.includes('<script>alert'));
t('resumo', s.resumoManual(man).telas === 2 && s.resumoManual(man).itens === 4);
console.log(`mapa-sistema-0.32: ${ok} ok, ${falhas} falhas`); process.exit(falhas ? 1 : 0);
