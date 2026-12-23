// O mutirão na tela (0.42), do jeito que a pessoa usa: cria o card pelo menu do quadro, chama a turma, muda o plano,
// aprova, responde pergunta no card e no aviso, revisa, aprova, guarda a receita, repete e cria um ritual.
// O aviso: embaixo e no meio, grande, longe dos botões da janela, e nunca repete o que um card já mostra.
// Só a IA é um roteiro deste teste (não gasta nada).
// Uso: npx vite --port 5174 &  VITE_URL=http://localhost:5174 node tests/mutirao-tela-0.42.mjs [pasta para fotos]
import { abrir, URL0 } from './util-mutirao.mjs';
import { andar } from './util-quadro.mjs';
const { p, ok, foto, ligar, roteiro, quadro, espera, raiz, chats, montar, ir, tem, some, frase, fim } = await abrir(process.argv[2]);
await montar();
await p.evaluate(() => { const s = window.S.getState(); window.S.setState({ novelos: s.novelos.map((n) => (n.id === 'nz' ? { ...n, perm: { ...n.perm, apagar: 'perguntar' } } : n)) }); });

const vai = (id) => p.evaluate((id) => { const e = document.querySelector('.te-el')?.closest('.react-flow__node'); return e?.getAttribute('data-id') === id || !id ? e?.getAttribute('data-id') : null; }, id);
const longe = async () => { await andar(p, -700, -330); await andar(p, -700, -330); };
/** Onde o aviso está. A pessoa pediu: maior, e longe do botão de fechar a janela. */
const lugar = (s) => p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), topo: Math.round(r.top), meio: Math.round(Math.abs((r.left + r.right) / 2 - innerWidth / 2)), fundo: Math.round(innerHeight - r.bottom), dir: Math.round(innerWidth - r.right) }; }, s);

/* ---------- 1. O card nasce pelo menu do quadro ---------- */
await roteiro(function (c) {
  const nota = (t) => ['criar_elementos', { espaco_id: 'eq', elementos: [{ tipo: 'nota', texto: t }] }];
  if (c.papel === 'plano') return c.volta === 1 ? { usa: [['entregar_plano', { tarefas: [{ id: 'a', titulo: 'Limpar o que sobrou', pedido: 'LIMPAR: apague a nota v2 e escreva o texto', novelo_id: 'nz' }, { id: 'b', titulo: 'Listar os canais', pedido: 'CANAIS: uma nota com os canais', novelo_id: 'np' }, { id: 'c', titulo: 'Juntar tudo', pedido: 'JUNTAR: o resumo', novelo_id: 'np', depende: ['a', 'b'] }] }]], espera: 500 } : { texto: 'ok' };
  if (c.papel === 'fiscal') return c.volta === 1 ? { usa: [['dar_parecer', { aprovado: true, texto: 'As três partes estão no quadro.' }]], espera: 400 } : { texto: 'ok' };
  if (/LIMPAR/.test(c.pedido)) return { 1: { usa: [nota('Texto da oferta')] }, 2: { usa: [['excluir_elementos', { espaco_id: 'eq', ids: ['v2'] }]] } }[c.volta] ?? { texto: 'Limpei e escrevi.' };
  if (/CANAIS/.test(c.pedido)) return c.volta === 1 ? { usa: [nota('Canais')], espera: 200 } : { texto: 'Canais listados.' };
  return c.volta === 1 ? { usa: [nota('Resumo')] } : { texto: 'Resumo pronto.' };
});
await ir('/espacos/eq'); await p.waitForSelector('.react-flow__pane'); await p.waitForTimeout(900);
await p.mouse.click(700, 330, { button: 'right' });
await p.getByRole('menuitem', { name: 'Criar aqui…' }).click();
await p.getByLabel('Buscar elemento para criar').fill('mutirao');
await p.keyboard.press('Enter');
ok(await tem('.te-el', 'O que a turma vai fazer'), 'o menu do quadro cria o card do mutirão');
const card = await vai();
const deitado = await p.evaluate(() => [...document.querySelectorAll('.te-chamado')].map((x) => [x.querySelector('b').textContent, x.getAttribute('aria-pressed')].join()));
ok(deitado.join('|') === 'Zé,true|Pingo,true|Lupa,true', 'a turma já vem chamada, com o Fiscal no fim: ' + deitado.join('|'));
await p.getByRole('button', { name: 'Montar o plano' }).click();
ok((await p.evaluate(() => window.S.getState().trabalhos.length)) === 0 && (await p.evaluate(() => document.activeElement?.tagName)) === 'TEXTAREA', 'sem pedido não começa: leva ao campo');
await p.locator('.te-pergunta textarea').fill('O lançamento da loja no quadro, com textos e canais.');
// O anel de foco da marca vale para este campo: precisa de margem por dentro, com o texto na linha do título.
const campo = await p.locator('.te-pergunta textarea').evaluate((e) => { const s = getComputedStyle(e), k = e.getBoundingClientRect().width / e.offsetWidth, x = e.getBoundingClientRect().left / k + parseFloat(s.paddingLeft), t = document.querySelector('.te-pergunta label').getBoundingClientRect().left / k; return { anel: s.boxShadow !== 'none', margem: Math.min(parseFloat(s.paddingLeft), parseFloat(s.paddingTop)), torto: Math.round(Math.abs(x - t)) }; });
ok(campo.anel && campo.margem >= 4 && campo.torto <= 1, `o anel de foco não encosta no texto do pedido: ${JSON.stringify(campo)}`);
await foto('tela-1-chamar');
// A frase dura o que a IA demora. Sem placa de vídeo, as primeiras pelúcias prendem a página por segundos: olha desde antes do clique.
const montando = frase('está montando o plano');
await p.getByRole('button', { name: 'Montar o plano' }).click();
ok(await montando, 'diz quem está montando o plano');
const id = await p.evaluate(() => window.S.getState().trabalhos.find((t) => t.mutirao)?.id);
await espera((id) => window.T(id)?.status === 'esperando', id, 'plano pronto');
ok(await frase('O plano está pronto para você ver'), 'o plano chega na tela');

/* ---------- 2. Mudar o plano antes de aprovar ---------- */
ok(await some('.ag-chama'), 'com o card à vista, o aviso não repete a pergunta');
await p.locator('.te-estacao', { hasText: 'Listar os canais' }).click();
const ficha = p.locator('.te-ficha'); await ficha.waitFor();
ok(/CANAIS/.test(await ficha.locator('textarea').first().inputValue()), 'a ficha mostra o pedido inteiro da tarefa');
await ficha.locator('input').first().fill('Listar onde divulgar');
await ficha.locator('select').selectOption('nz');
await ficha.getByRole('button', { name: 'Guardar mudança' }).click();
ok(await tem('.te-estacao', 'Listar onde divulgar'), 'o plano muda na tela');
ok((await raiz(id)).mutirao.tarefas.find((t) => /divulgar/.test(t.titulo))?.novelo === 'nz', 'e muda no trabalho');
await p.locator('.te-estacao', { hasText: 'Listar onde divulgar' }).click(); await ficha.waitFor();
await ficha.locator('select').selectOption('np'); await ficha.getByRole('button', { name: 'Guardar mudança' }).click(); await some('.te-ficha');

/* ---------- 3. O aviso: uma faixa fina, embaixo, no meio, e só quando o card não mostra ---------- */
await longe();
ok(await tem('.ag-chama', 'Posso começar'), 'longe do card, o aviso aparece com a pergunta');
let l = await lugar('.ag-chama');
ok(l.w <= 590 && l.h <= 78, 'o aviso é pequeno: ' + JSON.stringify(l));
ok(l.meio <= 2 && l.topo > 475 && l.dir > 300, 'fica embaixo e no meio, longe do botão de fechar: ' + JSON.stringify(l));
ok(await p.evaluate(() => { const a = document.querySelector('.ag-chama').getBoundingClientRect(), f = document.querySelector('.cv-tools').getBoundingClientRect(); return a.bottom <= f.top; }), 'sem cobrir as ferramentas do quadro');
await foto('tela-2-aviso');
await p.locator('.ag-chama').getByRole('button', { name: 'Ver o plano' }).click();
ok(await some('.ag-chama'), '"Ver o plano" leva ao card e o aviso sai da frente');
ok(await p.evaluate(() => { const r = document.querySelector('.te-el').getBoundingClientRect(); return r.top >= 40 && r.bottom <= innerHeight - 50; }), 'o card fica inteiro na tela');
// Zoom pequeno demais para ler: o aviso assume, mesmo com o card na tela.
const zoom = () => p.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('.react-flow__viewport')).transform).a);
for (let i = 0; i < 6 && (await zoom()) >= 0.55; i++) { await p.keyboard.press('Control+-'); await p.waitForTimeout(320); }
ok((await zoom()) < 0.6 && await tem('.ag-chama', 'Posso começar'), 'com o quadro longe demais para ler, o aviso volta: ' + (await zoom()));
await ir('/'); ok(await tem('.ag-chama', 'Posso começar'), 'em outra tela, o aviso aparece');
await p.locator('.ag-chama').getByRole('button', { name: 'Ver o plano' }).click();
ok(await tem('.te-el', 'O plano está pronto'), 'e leva da outra tela até o card'); await p.waitForTimeout(700);

/* ---------- 4. Aprovar no card e responder a pergunta ---------- */
const antes = await quadro();
await p.locator('.te-pe').getByRole('button', { name: 'Aprovar e começar' }).click();
await p.waitForFunction((id) => window.S.getState().trabalhos.some((t) => t.pai === id && t.novelo === 'nz' && t.status === 'esperando'), id);
ok(await frase('Zé precisa de você'), 'o card diz quem precisa de você');
ok(await tem('.te-pe', 'quer apagar 1 elemento') && await some('.ag-chama'), 'a pergunta inteira fica no card, sem aviso repetido');
await foto('tela-3-pergunta');
await longe();
ok(await tem('.ag-chama', 'quer apagar 1 elemento'), 'longe do card, a mesma pergunta vira aviso');
ok(!(await p.locator('.ag-chama').getByRole('button', { name: 'Permitir até o fim' }).count()), 'apagar nunca vira permissão até o fim');
await p.locator('.ag-faixa-x').click();
ok(await tem('.ag-ilha', 'Zé precisa de você') && await some('.ag-chama'), 'deixar para depois vira uma pílula, sem sumir com a pergunta');
await p.locator('.ag-ilha-pilula').click();
ok(await tem('.ag-chama', 'quer apagar'), 'a pílula traz a pergunta de volta');
await p.locator('.ag-chama').getByRole('button', { name: 'Recusar' }).click();
// A pergunta recusada sai. Logo depois pode chegar outro aviso, o de que a turma terminou: ele não conta aqui.
const saiu = await p.waitForFunction(() => ![...document.querySelectorAll('.ag-chama')].some((x) => /quer apagar/.test(x.textContent)), null, { timeout: 9000 }).then(() => true, () => false);
ok(saiu && (await quadro()).includes('"v2"'), 'recusar pelo aviso: nada foi apagado');

/* ---------- 5. A entrega ---------- */
await espera((id) => window.T(id)?.status === 'revisao', id, 'entrega');
ok(await tem('.ag-chama', 'A turma terminou'), 'terminou com o card fora da vista: o aviso conta');
await foto('tela-4-entrega');
await p.locator('.ag-chama').getByRole('button', { name: 'Ver a entrega' }).click();
ok(await frase('Pronto para você revisar') && await some('.ag-chama') && await some('.ag-revisa'), 'no card, a decisão fica só nele');
ok(await tem('.te-pe', 'Lupa conferiu e está tudo certo'), 'com o parecer do Fiscal');
await longe();
ok(await tem('.ag-revisa', 'A turma deixou 3 mudanças tracejadas'), 'longe do card, a barra oferece decidir ali mesmo: ' + await p.locator('.ag-revisa').innerText().catch(() => ''));
l = await lugar('.ag-revisa');
ok(l.meio <= 2 && l.topo > 475 && l.dir > 300, 'a barra também fica embaixo e no meio: ' + JSON.stringify(l));
const vistos = new Set();
for (let i = 0; i < 3; i++) { await p.locator('.ag-revisa').getByRole('button', { name: 'Ver' }).click(); await p.waitForTimeout(500); vistos.add(new URL(p.url()).searchParams.get('node')); }
const marcados = await p.evaluate(() => [...document.querySelectorAll('.react-flow__node.selected')].map((x) => x.dataset.id));
ok(vistos.size === 3 && !marcados.some((x) => vistos.has(x)), '"Ver" passa por cada mudança sem marcar nenhuma: ' + [...vistos] + ' / ' + marcados);
await p.locator('.ag-revisa').getByRole('button', { name: 'Deixar para depois' }).click();
ok(await some('.ag-revisa'), 'a barra sai da frente quando a pessoa pede');
await ir('/'); await tem('.sp-card, .home, main', ''); await ir('/espacos/eq'); await p.waitForTimeout(900);
await longe();
ok(await tem('.ag-revisa', 'A turma deixou 3'), 'e volta quando o quadro abre de novo');
// Apresentando para outras pessoas, nenhum aviso por cima.
await p.getByRole('button', { name: 'Apresentar' }).click();
ok(await tem('.presenting', '') && await some('.ag-revisa'), 'apresentando, os avisos esperam');
await p.keyboard.press('Escape'); await p.waitForTimeout(400);

/* ---------- 6. Aprovar e guardar a receita ---------- */
await p.evaluate(() => document.activeElement?.blur());
await ir('/novelos'); await p.waitForTimeout(700);
await p.locator('.nv-pg').getByRole('button', { name: /Ver no quadro|Abrir/ }).first().click();
ok(await frase('Pronto para você revisar'), 'a tela Novelos leva ao card da turma'); await p.waitForTimeout(600);
ok((await p.evaluate(() => document.querySelectorAll('.te-el').length)) === 1, 'sem criar outro card');
await p.locator('.te-pe').getByRole('button', { name: 'Aprovar' }).click();
ok(await frase('Aprovado') && (await raiz(id)).status === 'aprovado', 'aprovado');
ok(await some('style[data-novelos]') && await some('.ag-revisa'), 'o tracejado e a barra saem');
await foto('tela-5-aprovado');
await p.locator('.te-pe').getByRole('button', { name: 'Guardar como receita' }).click();
await ficha.waitFor();
await ficha.locator('input').first().fill('Lançamento');
await ficha.getByLabel('Trecho do pedido').fill('da loja'); await ficha.getByLabel('Nome do campo').fill('De quê');
await ficha.getByRole('button', { name: 'Guardar receita' }).click();
await p.waitForFunction(() => window.S.getState().receitas.length === 1);
const rec = await p.evaluate(() => window.S.getState().receitas[0]);
ok(rec.nome === 'Lançamento' && rec.campos.length === 1 && rec.tarefas.length === 3, 'a receita guarda o plano com o campo: ' + JSON.stringify([rec.nome, rec.campos, rec.tarefas.length]));

/* ---------- 7. Repetir pela receita, sem gastar no plano ---------- */
await p.locator('.te-pe').getByRole('button', { name: 'Chamar de novo' }).click();
await p.getByRole('tab', { name: 'Receitas' }).click();
await p.locator('.te-cartao', { hasText: 'Lançamento' }).first().click();
const usar = p.getByRole('button', { name: 'Usar esta receita' });
ok(await usar.isDisabled(), 'falta preencher o campo: o botão espera');
await p.getByLabel('De quê').fill('da feira');
const gastos = (await chats()).length;
await usar.click();
ok(await frase('O plano está pronto para você ver'), 'o plano da receita chega na hora');
const id2 = await p.evaluate(() => window.S.getState().trabalhos.filter((t) => t.mutirao).sort((a, b) => b.inicio - a.inicio)[0].id);
ok(id2 !== id && (await chats()).length === gastos && /da feira/.test((await raiz(id2)).pedido), 'sem chamar a IA: ' + (await raiz(id2)).pedido);
await p.locator('.te-pe').getByRole('button', { name: 'Jogar fora' }).click();
ok(await p.waitForFunction((id) => window.T(id)?.mutirao.fase === 'fim', id2, { timeout: 8000 }).then(() => true, () => false), 'jogar fora encerra sem mexer no quadro');
// Voltar atrás: o plano reaparece para a pessoa ver. Nada começa sem o sim dela.
await p.locator('.te-pe').getByRole('button', { name: 'Ver o plano de novo' }).click();
ok(await frase('O plano está pronto para você ver') && (await raiz(id2)).mutirao.fase === 'aprovar', 'ver o plano de novo devolve o plano');
await p.waitForTimeout(700);
ok((await chats()).length === gastos && (await raiz(id2)).mutirao.tarefas.every((t) => t.estado === 'esperando' && !t.trabalhos.length), 'e nada começou sozinho');
await p.locator('.te-pe').getByRole('button', { name: 'Jogar fora' }).click();
await p.waitForFunction((id) => window.T(id)?.mutirao.fase === 'fim', id2, { timeout: 8000 });

/* ---------- 8. Rituais e o que já foi feito ---------- */
await p.locator('.te-botoes').getByRole('button', { name: 'Chamar de novo' }).click();
await p.getByRole('tab', { name: /Rituais/ }).click();
await p.getByRole('button', { name: 'Criar um ritual' }).click();
await p.getByLabel('Receita').selectOption({ label: 'Lançamento' });
await p.getByRole('button', { name: 'terça' }).click();
await p.getByLabel('De quê').fill('da semana');
await p.getByRole('button', { name: 'Ligar este ritual' }).click();
ok(await tem('.te-ritual', 'Toda segunda e terça, às 9h, fazer Lançamento'), 'o ritual vira uma frase: ' + await p.locator('.te-ritual').first().innerText().catch(() => ''));
await foto('tela-6-ritual');
await p.getByRole('switch', { name: /Desligar/ }).click();
ok(await tem('.te-ritual', 'Desligado') && (await p.evaluate(() => window.S.getState().rituais[0].ligado)) === false, 'desliga sem apagar');
await p.getByRole('button', { name: /^Apagar Lançamento/ }).click();
ok((await p.evaluate(() => window.S.getState().rituais.length)) === 0 && await tem('.te-vazio', 'Nenhum ritual'), 'apaga');
await p.getByRole('tab', { name: 'Já feitos' }).click();
ok((await p.locator('.te-cartao').count()) === 2, 'os dois mutirões estão em Já feitos');
await p.locator('.te-cartao', { hasText: 'da loja' }).click();
ok(await frase('Aprovado'), 'abrir um que já foi feito mostra como ficou');

/* ---------- 9. Apagar o card não para a turma ---------- */
await roteiro(function (c) {
  if (c.papel === 'plano') return c.volta === 1 ? { usa: [['entregar_plano', { tarefas: [{ id: 'a', titulo: 'Demorada', pedido: 'DEMORA', novelo_id: 'np' }] }]] } : { texto: 'ok' };
  return 'preso';
});
await p.locator('.te-botoes').getByRole('button', { name: 'Chamar de novo' }).click();
await p.locator('.te-pergunta textarea').fill('Uma tarefa demorada');
await p.getByRole('button', { name: 'Montar o plano' }).click();
ok(await frase('O plano está pronto'), 'novo plano');
await p.locator('.te-pe').getByRole('button', { name: 'Aprovar e começar' }).click();
ok(await frase('Pingo está trabalhando'), 'Pingo trabalhando');
const id3 = await p.evaluate(() => window.S.getState().trabalhos.filter((t) => t.mutirao).sort((a, b) => b.inicio - a.inicio)[0].id);
await p.waitForTimeout(500);
// Apaga e pede "Ver no quadro" na mesma hora, antes de o quadro gravar sozinho: vale o que está na tela.
await p.locator('.te-objetivo').click(); await p.keyboard.press('Delete');
ok(await some('.te-el') && (await raiz(id3)).status === 'rodando', 'apagar o card não para o trabalho');
ok(await tem('.ag-ilha', ''), 'a pílula de andamento assume');
await p.locator('.ag-ilha-pilula').click(); await p.locator('.ag-ilha-acoes').getByRole('button', { name: 'Ver no quadro' }).click();
ok(await frase('Pingo está trabalhando'), '"Ver no quadro" põe um card de volta, já no trabalho certo');
ok((await p.locator('.te-el').count()) === 1 && (await p.evaluate(() => window.S.getState().boards.eq.nodes.filter((x) => x.type === 'mutirao').length)) === 1, 'um card só: o apagado não voltou');
await p.locator('.te-botoes').getByRole('button', { name: 'Parar tudo' }).click();
ok(await p.waitForFunction((id) => window.T(id)?.status !== 'rodando', id3, { timeout: 8000 }).then(() => true, () => false), 'parar tudo pelo card');
ok(await tem('.te-estacao', 'Parada') && !(await p.locator('.te-el', { hasText: 'Não deu certo' }).count()), 'quem parou foi a pessoa: não aparece como erro');

/* ---------- 10. A altura que a pessoa escolheu fica ---------- */
const novo = await vai();
await p.evaluate(() => { const s = window.S.getState(); window.S.setState({ trabalhos: s.trabalhos.map((t) => t) }); });
const alt = () => p.evaluate((id) => Math.round(document.querySelector(`.react-flow__node[data-id="${id}"]`).offsetHeight), novo);
await p.locator('.te-objetivo').click(); await p.waitForTimeout(200);
const alca = p.locator(`.react-flow__node[data-id="${novo}"] .react-flow__resize-control.bottom.right`).first();
if (await alca.count()) {
  const h0 = await alt(), r = await alca.boundingBox();
  await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.mouse.down(); await p.mouse.move(r.x, r.y - 70, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(900);
  const h1 = await alt(); ok(h1 < h0 || h1 === 560, `a pessoa diminui o card (${h0} para ${h1})`);
  await ir('/'); await p.waitForTimeout(500); await ir('/espacos/eq'); await p.waitForTimeout(1200);
  ok((await p.evaluate((id) => { const n = window.S.getState().boards.eq.nodes.find((x) => x.id === id); return Math.round(n.height ?? n.measured?.height); }, novo)) === h1, 'e ele continua do tamanho dela depois de sair e voltar');
} else ok(false, 'sem alça para mudar o tamanho');

/* ---------- 11. Computador simples: sem pelúcia 3D ---------- */
ok((await p.locator('.te-el canvas').count()) > 0, 'no modo normal, a turma é de pelúcia 3D');
await p.evaluate(() => localStorage.setItem('trama-leve', 'sempre'));
await p.evaluate(() => dispatchEvent(new Event('trama:gravar'))); await p.waitForTimeout(500);
await p.goto(URL0 + '/espacos/eq'); await ligar(); await p.waitForSelector('.te-el'); await p.waitForTimeout(800);
ok((await p.locator('.te-el canvas').count()) === 0 && (await p.locator('.te-el svg.nv-av').count()) > 0, 'no modo leve, os mesmos novelos em desenho, sem 3D');
await foto('tela-7-leve');
await fim();
