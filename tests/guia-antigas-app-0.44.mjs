/** Refaz as fotos antigas do Guia que precisam do app de verdade (0.44): a Tela ao vivo lendo um sistema (mapa, boletim, conferência e treinamento)
 *  e a página aberta ao lado do quadro. O sistema é inventado, a "Oficina Gestão", e mora neste arquivo: o endereço sistema.oficinagestao.test aponta
 *  para um servidor deste mesmo computador, sem rede nenhuma. As fotos da versão web saem de guia-antigas-dev-0.44.mjs.
 *   npm run build && xvfb-run -a node tests/guia-antigas-app-0.44.mjs [pasta: public/guia] [nomes…]   (sem nomes, tira todas; ESPIAR=pasta guarda a tela de quem falhou) */
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http'; import os from 'node:os'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
const pede = createRequire(import.meta.url), { _electron } = pede('playwright'), espera = (ms) => new Promise((r) => setTimeout(r, ms));
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [pasta = 'public/guia', ...pedidas] = process.argv.slice(2);

/* ---------- o sistema inventado: uma oficina, antes (1) e depois (2) de uma atualização ---------- */
const CASA = 'http://sistema.oficinagestao.test', DIA = 864e5;
const ESTILO = `*{box-sizing:border-box}body{margin:0;padding-left:204px;font:14.5px/1.5 Inter,system-ui,sans-serif;color:#1E2B27;background:#F4F7F5}
nav{position:fixed;inset:0 auto 0 0;width:204px;padding:24px 12px;background:#16382F}nav b{display:block;padding:0 12px 20px;font-size:16.5px;color:#fff}
nav a{display:block;margin:3px 30px 3px 0;padding:9px 12px;border-radius:9px;color:#C9DED6;text-decoration:none}nav a.on{background:#275A4E;color:#fff;font-weight:600}
main{padding:30px 34px 40px}h1{width:fit-content;margin:0;font-size:27px;line-height:1.25;letter-spacing:-.02em}main>p{margin:4px 0 22px;color:#5D6F69}
.linha{display:flex;align-items:center;gap:30px;margin:0 0 20px}.linha>.fim{margin-left:auto}
button{flex:none;padding:10px 17px;border:1px solid #CBD7D2;border-radius:9px;background:#fff;color:#1E2B27;font:600 14px Inter,system-ui,sans-serif}button.p{border-color:#1F7A5C;background:#1F7A5C;color:#fff}
input,select{height:41px;padding:0 13px;border:1px solid #CBD7D2;border-radius:9px;background:#fff;color:#1E2B27;font:14px Inter,system-ui,sans-serif}input[type=search]{width:236px}
table{width:100%;border-collapse:separate;border-spacing:0;border:1px solid #DCE5E1;border-radius:12px;background:#fff;overflow:hidden}
th,td{padding:12px 18px;text-align:left}th{background:#F0F5F2;color:#5D6F69;font-size:12.5px;font-weight:600}td{border-top:1px solid #E6EDEA}td a{color:#1F7A5C;font-weight:600;text-decoration:none}
i{padding:3px 10px;border-radius:99px;background:#E3F1EB;color:#1B664E;font-style:normal;font-size:12.5px;font-weight:600}i.x{background:#FBEFD9;color:#8A5A10}i.z{background:#ECEFEE;color:#56645F}
.nums{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin:0 0 22px}.nums div{padding:16px 18px;border:1px solid #DCE5E1;border-radius:12px;background:#fff}.nums h3{width:fit-content;margin:0 0 4px;color:#5D6F69;font-size:13px;font-weight:600}.nums b{font-size:26px}
form{display:grid;grid-template-columns:1fr 1fr;gap:18px 44px;max-width:640px}form label{display:grid;gap:6px;width:fit-content;color:#5D6F69;font-size:13px;font-weight:600}form input,form select{width:250px}form .linha{grid-column:1/-1;margin:8px 0 0}
@media (max-width:820px){body{padding-left:172px}nav{width:172px}nav a{margin-right:0}main{padding:28px 24px}.linha{flex-wrap:wrap;gap:14px}.linha>.fim{margin-left:0;width:100%}th,td{padding:12px 14px}}`;
const tabela = (cab, linhas) => `<table><tr>${cab.map((c) => `<th>${c}</th>`).join('')}</tr>${linhas.map((l) => `<tr>${l.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;
/** Nome, cidade, último serviço e há quantos dias foi. */
const CLIENTES = [['Ana Lima', 'Recife', 'Troca de óleo', 0], ['Bruno Sá', 'Olinda', 'Freios', 1], ['Carla Reis', 'Recife', 'Revisão completa', 1], ['Davi Luz', 'Jaboatão', 'Alinhamento', 2], ['Elisa Prado', 'Recife', 'Embreagem', 3], ['Fábio Nunes', 'Paulista', 'Suspensão', 3], ['Gilda Moura', 'Recife', 'Troca de óleo', 4], ['Hugo Mar', 'Olinda', 'Ar-condicionado', 6]];
const OUTROS = [['Iara Campos', 'Recife', 'Bateria', 1], ['João Teles', 'Olinda', 'Troca de óleo', 1], ['Karina Dias', 'Paulista', 'Freios', 2], ['Lucas Rocha', 'Recife', 'Alinhamento', 2], ['Mariana Costa', 'Jaboatão', 'Suspensão', 3], ['Nilo Freire', 'Recife', 'Revisão completa', 4], ['Olga Pires', 'Recife', 'Embreagem', 5], ['Paulo Melo', 'Olinda', 'Troca de óleo', 5]];
const PEDIDOS = [['1048', 'Ana Lima', 'Troca de óleo', '<i>Pronto</i>'], ['1047', 'Bruno Sá', 'Freios', '<i class="x">Na oficina</i>'], ['1046', 'Carla Reis', 'Revisão completa', '<i class="x">Na oficina</i>'], ['1045', 'Davi Luz', 'Alinhamento', '<i>Pronto</i>'], ['1044', 'Elisa Prado', 'Embreagem', '<i class="z">Esperando peça</i>'], ['1043', 'Fábio Nunes', 'Suspensão', '<i class="x">Na oficina</i>'], ['1042', 'Gilda Moura', 'Troca de óleo', '<i>Pronto</i>']];
/** A página que o sistema devolve no endereço `u`, vista há `dias` dias. Nulo = a tela não existe nesta versão. */
function pagina(u, versao, dias = 0) {
  const nova = versao > 1, onde = u.pathname, aba = u.searchParams.get('tab'), dia = (n) => new Date(Date.now() - (dias + n) * DIA).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  const menu = [['/', 'Painel'], ['/clientes', 'Clientes'], ['/pedidos', 'Pedidos'], nova ? ['/estoque', 'Estoque'] : ['/orcamentos', 'Orçamentos'], ['/config?tab=usuarios', 'Configurações'], ['/sair', 'Sair']];
  const tela = (titulo, frase, corpo) => `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>${titulo}</title><style>${ESTILO}</style><nav><b>Oficina Gestão</b>${menu.map(([h, n]) => `<a href="${h}"${h.split('?')[0] === (onde.startsWith('/clientes') ? '/clientes' : onde) ? ' class="on"' : ''}>${n}</a>`).join('')}</nav><main><h1>${titulo}</h1><p>${frase}</p>${corpo}</main></html>`;
  if (onde === '/') return tela('Painel', 'Como está a oficina hoje.', `<div class="nums"><div><h3>Carros na oficina</h3><b>7</b></div><div><h3>Prontos para entregar</h3><b>3</b></div><div><h3>Esperando peça</h3><b>1</b></div></div><div class="linha"><button>Atualizar</button></div>${tabela(['Hora', 'Cliente', 'Entrega de hoje'], [['10:00', 'Ana Lima', 'Troca de óleo'], ['14:30', 'Davi Luz', 'Alinhamento'], ['17:00', 'Gilda Moura', 'Troca de óleo']])}`);
  if (onde === '/clientes') return tela('Clientes', 'Quem já trouxe o carro na oficina.', `<div class="linha"><input type="search" placeholder="Buscar cliente" aria-label="Buscar cliente">${nova ? '<button class="p">Cadastrar cliente</button><button>Importar planilha</button>' : '<button class="p">Novo cliente</button><button title="Gera uma planilha com a lista">Exportar</button>'}</div>${tabela(['Nome', 'Cidade', 'Último serviço', 'Dia'], (nova ? OUTROS : CLIENTES).map(([n, cidade, servico, d], i) => [`<a href="/clientes/${i + 1}">${n}</a>`, cidade, servico, dia(d)]))}`);
  if (/^\/clientes\/\d+$/.test(onde)) return tela('Ficha do cliente', 'Dados de quem traz o carro.', `<form onsubmit="return false"><label>Nome<input required></label><label>CPF<input placeholder="Somente números"${nova ? ' required' : ''}></label><label>Telefone<input placeholder="Com DDD"></label><label>Cidade<select><option>Recife</option><option>Olinda</option><option>Paulista</option></select></label><div class="linha"><button class="p">Salvar</button><button>Cancelar</button></div></form>`);
  if (onde === '/pedidos') return tela('Pedidos', 'Os serviços abertos na oficina.', `<div class="linha"><button class="p">Novo pedido</button>${nova ? '<button>Exportar planilha</button>' : '<button>Exportar</button><button>Excluir</button>'}<input class="fim" type="search" placeholder="Cliente" aria-label="Cliente"></div>${tabela(['Pedido', 'Cliente', 'Serviço', 'Situação'], PEDIDOS)}`);
  if (onde === '/orcamentos' && !nova) return tela('Orçamentos', 'O que espera a resposta do cliente.', `<div class="linha"><button class="p">Novo orçamento</button></div>${tabela(['Cliente', 'Serviço', 'Valor'], [['Elisa Prado', 'Embreagem', 'R$ 1.240'], ['Hugo Mar', 'Ar-condicionado', 'R$ 680']])}`);
  if (onde === '/estoque' && nova) return tela('Estoque', 'As peças guardadas na oficina.', `<div class="linha"><button class="p">Nova peça</button><button>Dar entrada</button></div>${tabela(['Peça', 'Tem', 'Mínimo'], [['Filtro de óleo', '24', '10'], ['Pastilha de freio', '8', '12'], ['Bateria', '5', '3']])}`);
  if (onde === '/config') return tela(aba === 'planos' ? 'Planos' : 'Configurações', 'Quem usa o sistema e o plano da oficina.', `<div class="linha"><a href="/config?tab=usuarios">Usuários</a><a href="/config?tab=planos">Planos</a></div><div class="linha"><button class="p">${aba === 'planos' ? 'Mudar de plano' : 'Convidar usuário'}</button></div>`);
  return null;
}

/* ---------- o app aberto com um quadro pronto, numa pasta de dados só dele ---------- */
let aberto = null;
/** `nos` e `ligas` são o que há no quadro; `versao` é a do sistema da oficina, vista há `dias` dias (`t.atualiza()` traz a versão 2, de hoje). `t.fecha()` apaga tudo. */
async function abre(nos, { ligas = [], vista = { x: 480, y: 170, zoom: 1 }, versao = 1, dias = 0, nome = 'Treinamento da oficina' } = {}) {
  let atual = [versao, dias]; const srv = http.createServer((q, r) => { const html = pagina(new URL(q.url, CASA), ...atual); r.writeHead(html ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' }); r.end(html ?? '<title>Não encontrado</title><h1>Não encontrado</h1>'); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const T = mkdtempSync(path.join(os.tmpdir(), 'trama-guia-')), dados = path.join(T, 'dados'); mkdirSync(dados);
  const agora = Date.now(); writeFileSync(path.join(dados, 'dados.json'), JSON.stringify({ version: 2, state: {
    people: { EU: { name: 'Ana' } }, me: 'EU', owner: 'EU', welcomed: true, activity: [], aiLog: [], chats: {}, chatHistory: {}, library: [], novelos: [], trabalhos: [], conta: { id: 'c1', criadaEm: agora }, settings: { provider: 'anthropic', models: { anthropic: '', openai: '', gemini: '' }, theme: 'light' },
    spaces: [{ id: 'e1', name: nome, kind: 'Implantação', phase: '', health: 'No prazo', pct: 0, owner: 'EU', meta: 'SEM DATA', sub: '', thumb: [1, 1, 1], current: 0 }], boards: { e1: { nodes: nos, edges: ligas, viewport: vista } },
  } }));
  const app = await _electron.launch({ executablePath: pede('electron'), args: [raiz, '--no-sandbox', '--no-proxy-server', `--host-resolver-rules=MAP ${new URL(CASA).host} 127.0.0.1:${srv.address().port}`, `--user-data-dir=${dados}`], env: { ...process.env, HOME: T }, timeout: 40000 });
  const t = aberto = { app, atualiza: () => { atual = [2, 0]; }, fecha: async () => { aberto = null; await app.close().catch(() => {}); srv.close(); srv.closeAllConnections(); rmSync(T, { recursive: true, force: true }); } };
  const p = t.p = await app.firstWindow(); p.setDefaultTimeout(12000); await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1600, 950));
  await p.evaluate(() => { localStorage.setItem('trama-preparo', '{"v":1,"visto":true}'); location.hash = '#/espacos/e1'; }); await p.reload(); await p.locator('.react-flow__node').first().waitFor({ timeout: 30000 });
  await p.addStyleTag({ content: '.primeiros, .pp-bolha, .pp, .bv-lista { display: none !important }' }); return t;
}
/** A foto sai da própria janela: a do Playwright (page.screenshot) refaz a página de dentro na largura do app inteiro, e ela aparece cortada. */
const daJanela = async (app) => Buffer.from(await app.evaluate(async ({ BrowserWindow }) => (await BrowserWindow.getAllWindows()[0].webContents.capturePage()).toPNG().toString('base64')), 'base64');
/** O card de Tela ao vivo da oficina, com as explicações que alguém já escreveu na tela Pedidos. */
const telaAoVivo = (endereco, aba = {}, dados = {}) => ({ id: 'w1', type: 'web', position: { x: 0, y: 0 }, width: 440, data: { title: 'Oficina Gestão', active: 0, tabs: [{ id: 'a1', title: '', url: CASA + endereco, notes: [], ...aba }], ...dados } });
const EXPLICA = [['Novo pedido', 'Abre um pedido em branco. Use assim que o carro chegar.', 'left'], ['Exportar', 'Baixa a lista em planilha. O financeiro pede toda sexta.', 'right'], ['Excluir', 'Apaga o pedido marcado. Só a gerência usa.', 'left'], ['Cliente', 'Digite parte do nome para achar o pedido.', 'right']].map(([title, text, side], i) => ({ id: 'n' + (i + 1), title, text, target: title, ref: title, side }));
/** Dois cliques no card abrem a Tela ao vivo; espera o sistema aparecer nela. */
const abreAoVivo = async ({ p }) => { await p.locator('.web-el .web-shot').dblclick(); const v = p.getByRole('dialog', { name: /Tela ao vivo/ }); await v.waitFor(); await v.getByRole('button', { name: 'Ler tela' }).and(p.locator(':enabled')).waitFor({ timeout: 20000 }); await espera(1500); return v; };
/** Mapear sistema, O sistema inteiro: percorre as telas e termina com o aviso de quantas levantou. */
const mapeia = async (p, v) => { await v.getByRole('button', { name: 'Mapear sistema' }).click(); await v.getByRole('menuitem', { name: /O sistema inteiro/ }).click(); await v.locator('.live-banner.mapa').waitFor(); await v.locator('.live-banner.conf').waitFor({ timeout: 80000 }); };
/** O levantamento guarda a hora: com o relógio da tela atrasado, ele fica com a data de `dias` atrás. */
const relogio = (p, dias) => p.evaluate((ms) => { const certo = window.__certo ??= Date.now.bind(Date); Date.now = () => certo() - ms; }, dias * DIA);

const fotos = {
  // O manual do sistema inteiro: a tela Clientes com um número em cada coisa e o texto de cada uma, um deles escrito pela pessoa
  'mapa-sistema': async () => {
    const t = await abre([telaAoVivo('/')]), { p } = t, v = await abreAoVivo(t); await mapeia(p, v); await v.getByRole('button', { name: /^Manual \(/ }).click();
    const m = p.getByRole('dialog', { name: 'Manual do sistema' }); await m.locator('.ms-telas button', { hasText: 'Clientes' }).click(); await m.getByLabel('Quem usa esta tela').fill('Atendimento'); await m.getByLabel('Passo a passo').fill('Abra o menu Clientes\nClique em Novo cliente\nPreencha e salve');
    await m.getByLabel('O que faz: Novo cliente').fill('Abre a ficha em branco para cadastrar quem chegou pela primeira vez.'); await m.locator('.ms-mk[title="Novo cliente"]').click(); await espera(900);
    // a lista começa no título Conteúdo, logo abaixo dos filtros
    await p.mouse.move(1370, 700); await p.mouse.wheel(0, await m.locator('.ms-lado section', { hasText: 'Conteúdo' }).evaluate((e) => e.getBoundingClientRect().top) - 118); await p.mouse.move(700, 900); await espera(700); return t;
  },
  // O sistema antes e depois da atualização, com 17 dias entre os dois levantamentos
  'boletim': async () => {
    const t = await abre([telaAoVivo('/')], { dias: 17 }), { p } = t, v = await abreAoVivo(t); await relogio(p, 17); await mapeia(p, v); await relogio(p, 0); t.atualiza();
    await v.getByRole('button', { name: 'Fechar aviso' }).click(); await mapeia(p, v); await v.locator('.live-bol').click(); const b = p.getByRole('dialog', { name: 'Boletim de atualização' });
    await b.getByLabel('Recado para a equipe').fill('O sistema mudou na segunda. Leiam e façam a prova até sexta.'); await b.locator('.bo-telas button', { hasText: 'Clientes' }).click(); await b.getByLabel('O que dizer sobre Cadastrar cliente').fill('É o mesmo botão de antes, com outro nome. O que ele faz não mudou.'); await b.locator('.bo-ponto .bo-n').nth(1).click(); await p.mouse.move(740, 800); await espera(900); return t;
  },
  // O processo no quadro e a página do sistema aberta ao lado
  'nav-dentro': async () => {
    const fase = (id, x, title, label, color) => ({ id, type: 'phase', position: { x, y: 0 }, style: { width: 370, height: 590 }, data: { title, label, color } }), etapa = (id, parentId, y, n, title, minutes, status, body) => ({ id, type: 'step', parentId, position: { x: 30, y }, data: { n, title, minutes, status, body, owner: 'EU', attachments: [] } }), seta = (source, target, sourceHandle = 'b', targetHandle = 't') => ({ id: source + target, source, target, sourceHandle, targetHandle, type: 'flow', data: {} });
    const t = await abre([fase('f1', 0, 'Recepção', 'FASE 1', 'verde'), fase('f2', 450, 'Oficina', 'FASE 2', 'azul'),
      etapa('s1', 'f1', 70, '01', 'Receber o carro', 10, 'ok', 'Ouvir o que está acontecendo e anotar.'), etapa('s2', 'f1', 245, '02', 'Abrir o pedido', 5, 'review', 'No sistema, em Pedidos, Novo pedido.'), etapa('s3', 'f1', 420, '03', 'Passar o preço', 20, 'pending', 'O cliente aprova antes de começar.'),
      etapa('s4', 'f2', 70, '04', 'Fazer o serviço', 90, 'pending', 'Trocar as peças e limpar.'), etapa('s5', 'f2', 245, '05', 'Testar na rua', 15, 'pending', 'Uma volta no quarteirão.'), etapa('s6', 'f2', 420, '06', 'Entregar', 10, 'pending', 'Explicar o que foi feito.')],
    { ligas: [seta('s1', 's2'), seta('s2', 's3'), seta('s3', 's4', 'r', 'l'), seta('s4', 's5'), seta('s5', 's6')], vista: { x: 34, y: 112, zoom: 0.93 }, nome: 'Do carro à entrega' }), { p } = t;
    await p.getByRole('button', { name: 'Recolher painel' }).click(); await p.getByRole('button', { name: 'Navegador e capturas' }).first().click(); const n = p.getByRole('dialog', { name: 'Navegador dentro do trama' });
    await n.getByLabel('Endereço').fill(CASA + '/pedidos'); await p.keyboard.press('Enter'); await n.getByLabel('Carregando a página').waitFor({ state: 'detached' }); await n.getByLabel('Endereço').blur(); await p.mouse.move(420, 800); await espera(2500); return t;
  },
  // Duas explicações que ficaram velhas: o botão que mudou de nome e o que saiu da tela
  'conferir': async () => {
    const t = await abre([telaAoVivo('/pedidos', { title: 'Pedidos', notes: EXPLICA, conf: { em: Date.now() - 17 * DIA }, vistos: ['Novo pedido', 'Exportar', 'Excluir', 'Cliente', 'Painel', 'Clientes', 'Pedidos', 'Estoque', 'Configurações', 'Sair'] })], { versao: 2 }), { p } = t, v = await abreAoVivo(t);
    await v.getByRole('button', { name: /^Conferir/ }).click(); await v.locator('.live-banner.conf', { hasText: '2 de 4' }).waitFor(); await p.mouse.move(800, 930); await espera(900); return t;
  },
  // O primeiro passo do treino, logo depois de um clique no lugar errado
  'treinar': async () => {
    const quem = (nome, dias, modo, erros) => ({ id: nome, quem: nome, aba: 'a1', em: Date.now() - dias * DIA, seg: 74, passos: 4, certos: 4, erros, pulados: 0, ajuda: 0, modo });
    const t = await abre([telaAoVivo('/pedidos', { title: 'Pedidos', notes: EXPLICA }, { treinos: [quem('Bruno Sá', 1, 'prova', 0), quem('Carla Reis', 2, 'guiado', 1)] })]), { p } = t, v = await abreAoVivo(t);
    await v.getByRole('button', { name: 'Treinar' }).click(); await v.getByRole('button', { name: 'Começar' }).click(); await espera(900); const f = await v.locator('.live-shield').boundingBox(); await p.mouse.click(f.x + f.width - 60, f.y + f.height - 60); await v.locator('.tr-msg.no').waitFor(); await espera(400); return t;
  },
};

const nomes = pedidas.length ? pedidas : Object.keys(fotos), feitas = [], falhas = [];
mkdirSync(pasta, { recursive: true });
for (const nome of nomes) {
  try {
    if (!fotos[nome]) throw new Error('não conheço esta foto');
    const { app } = await fotos[nome](); writeFileSync(`${pasta}/${nome}.png`, await daJanela(app)); feitas.push(nome);
  } catch (e) { falhas.push(`${nome}: ${String(e?.message ?? e).split('\n').filter((x, i) => !i || /waiting for/.test(x)).slice(0, 2).join(' ')}`); if (process.env.ESPIAR && aberto) await daJanela(aberto.app).then((f) => writeFileSync(`${process.env.ESPIAR}/${nome}.png`, f)).catch(() => {}); }
  await aberto?.fecha();
}
console.log(`guia-antigas-app: ${feitas.length} foto(s): ${feitas.join(', ') || 'nenhuma'}`); if (falhas.length) console.log('FALHOU:\n  ' + falhas.join('\n  '));
process.exit(falhas.length ? 1 : 0);
