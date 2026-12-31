/**
 * Menu "Criar aqui" na tela (0.41): abre por quatro caminhos, a busca entende o dia a dia, o teclado anda na grade, o contorno mostra o lugar certo e arrastar escolhe onde nasce.
 *   npm run build && npx vite preview --port 4173 &   →   node tests/criar-tela-0.41.mjs [abre|busca|teclado|contorno|arrastar|ligado|menor|calma|site] [pasta das fotos]
 */
import { createRequire } from 'node:module';
const { chromium, espera, abrirTela, tortos } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs');
const pasta = process.argv.find((a) => a.includes('/') && !a.endsWith('.mjs') && !a.endsWith('node')), pedidos = process.argv.slice(2).filter((a) => a !== pasta), erros = [], nav = await chromium.launch();
const ok = (v, o) => { if (!v) erros.push(o); }, igual = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), `${o}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`), perto = (a, b, o, m = 3) => ok(a && b && a.every((v, i) => Math.abs(v - b[i]) <= m), `${o}: ${a} longe de ${b}`);
const menu = (p) => p.locator('.qmenu'), item = (p, nome) => p.locator('.mcr-lista section:not(.qmenu-rec) .qm-i', { has: p.locator('.qm-n', { hasText: new RegExp(`^${nome}$`) }) }).first(), cards = (p) => p.locator('.react-flow__node');
const cx = async (l) => { const b = await l.boundingBox(); return b && [b.x, b.y, b.width, b.height].map(Math.round); }, vivo = (p) => p.locator('.qm-i.viva .qm-n').innerText(), foto = async (p, n) => { if (pasta) { await espera(300); await p.screenshot({ path: `${pasta}/${n}.png` }); } };
const abre = async (x = {}) => { const t = await abrirTela(nav, { montar: () => {}, onde: '/', ...x }), { p } = t; await p.getByRole('button', { name: 'Novo espaço', exact: true }).first().click(); await p.getByRole('button', { name: 'Começar em branco' }).click(); await espera(700); return t; };
const fim = async (t, n) => { igual(t.erros, [], `${n}: erros da página`); await t.fecha(); }, direito = async (p, x, y) => { await p.mouse.click(x, y, { button: 'right' }); await p.getByText('Criar aqui…').first().click(); await menu(p).waitFor(); await espera(220); };
const limpa = async (p) => { await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.mouse.click(700, 90); await p.keyboard.press('Control+a'); await p.keyboard.press('Delete'); await espera(200); };

const casos = {
  async abre() {
    const t = await abre(), { p } = t, livre = async (n) => { const m = await cx(menu(p)), b = await cx(p.locator('.cv-tools > .float').last()); ok(m[0] >= 8 && m[0] + m[2] <= 1432 && m[1] >= 50 && m[1] + m[3] <= b[1], `${n}: o menu cobre o topo ou a barra (${m} · barra ${b})`); };
    await p.locator('.tb-criar').click(); await menu(p).waitFor(); await espera(220); await livre('botão'); igual(await p.evaluate(() => document.activeElement?.className), 'qmenu-busca', 'o teclado já está na busca'); igual(await p.locator('.tb-criar').getAttribute('aria-expanded'), 'true', 'o botão diz que está aberto');
    const m = await cx(menu(p)), f = await cx(p.locator('.mcr-fantasma')); ok(f[0] >= m[0] + m[2] || f[0] + f[2] <= m[0], `pelo botão, o contorno fica do lado do menu: ${m} · ${f}`); await foto(p, 'botao');
    igual(await tortos(p), [], 'nenhum logo fora do centro');
    igual(await p.locator('.mcr-lista .qmenu-h h3').allInnerTexts(), ['Fluxo', 'Novelos', 'Vendas', 'Cards', 'Dev', 'Apps', 'Conectar', 'Automação', 'Dia a dia', 'Widgets', 'Marketing', '3D e orçamento', 'Horta e sítio'], 'os 13 grupos, na ordem'); igual(await p.locator('.qm-i').count(), 112, 'as 111 opções');
    igual(await p.locator('.mcr-lista section').evaluateAll((l) => l.filter((s) => !s.querySelector('.qmenu-h .mcr-m svg') || !s.querySelector('.qmenu-h small')?.textContent).length), 0, 'todo título tem marca e uma linha de explicação'); igual(await p.locator('.qm-i').evaluateAll((l) => l.filter((i) => !i.querySelector('.qm-r svg, .qm-r img')).length), 0, 'toda opção tem retrato');
    igual(await p.locator('.kp-selo').count(), 0, 'com tudo liberado, nenhum selo'); ok(Number(await p.locator('.bv-lista').evaluate((e) => getComputedStyle(e).opacity)) === 0, 'a pílula não passa por cima do menu');
    await p.keyboard.press('Escape'); await menu(p).waitFor({ state: 'detached' }); igual(await p.locator('.mcr-fantasma').count(), 0, 'sem menu, sem contorno');
    await p.mouse.move(620, 420); await p.keyboard.press('/'); await menu(p).waitFor(); await espera(220); await livre('tecla /'); perto((await cx(p.locator('.mcr-fantasma'))).slice(0, 2), [620, 420], 'tecla /: nasce onde está o mouse'); igual(await p.locator('.qmenu-busca').inputValue(), '', 'a barra não entra na busca');
    await p.mouse.click(1420, 700); await menu(p).waitFor({ state: 'detached' }); igual(await cards(p).count(), 0, 'clicar fora só fecha');
    for (const [x, y] of [[330, 120], [1300, 200], [800, 760], [1380, 780]]) { await direito(p, x, y); await livre(`botão direito em ${x},${y}`); await p.keyboard.press('Escape'); await menu(p).waitFor({ state: 'detached' }); }
    // digitar uma nota com "/" não abre nada
    await p.keyboard.press('n'); await p.mouse.click(600, 260); await espera(400); await p.keyboard.type('a/b'); await espera(150); igual(await menu(p).count(), 0, 'a barra dentro de um texto é só texto');
    await fim(t, 'abre');
  },
  async busca() {
    const t = await abre(), { p } = t, acha = async (q) => { await p.locator('.qmenu-busca').fill(q); await espera(120); return p.locator('.qm-n').allInnerTexts(); };
    await p.locator('.tb-criar').click(); await menu(p).waitFor();
    igual((await acha('zap'))[0], 'WhatsApp', 'zap acha o WhatsApp'); igual(await acha('checkl'), ['Checklist'], 'checkl deixa um só'); ok((await acha('dinheiro')).length > 0, 'dinheiro acha alguma coisa'); igual((await acha('grafico de linha'))[0], 'Linha', 'sem acento também acha'); ok((await acha('notin')).includes('Base do Notion') || (await acha('notin')).some((x) => /Notion/.test(x)), 'letra trocada também acha');
    igual(await p.locator('.mcr-t:disabled').count() > 6, true, 'os grupos sem resultado ficam apagados'); await acha('foguete'); await foto(p, 'nada'); igual(await p.locator('.qm-i').count(), 0, 'nada com foguete'); igual(await p.locator('.mcr-fantasma').count(), 0, 'nem contorno');
    await p.getByRole('button', { name: 'Pedir para a IA do trama' }).click(); await menu(p).waitFor({ state: 'detached' }); await espera(400); igual(await p.locator('.chat-in textarea, textarea.chat-in').first().inputValue(), 'Crie no quadro: foguete', 'o pedido vai para a conversa, sem enviar sozinho'); await p.keyboard.press('Escape');
    await p.mouse.move(700, 300); await p.locator('.react-flow__pane').click({ position: { x: 700, y: 260 } }); await p.locator('.tb-criar').click(); await menu(p).waitFor(); await acha('checkl'); await p.keyboard.press('Enter'); await espera(500); igual(await cards(p).count(), 1, 'Enter cria o primeiro resultado'); ok(await p.getByText('Criado: Checklist').isVisible(), 'e o aviso diz o que nasceu');
    await limpa(p); await p.locator('.tb-criar').click(); await menu(p).waitFor(); igual(await p.locator('.qmenu-rec .qm-n').allInnerTexts(), ['Checklist'], 'o que foi criado aparece em Recentes'); igual(await vivo(p), 'Checklist', 'e é o primeiro da lista');
    await fim(t, 'busca');
  },
  async teclado() {
    const t = await abre(), { p } = t, ir = async (...k) => { for (const x of k) await p.keyboard.press(x); await espera(120); return vivo(p); };
    await p.locator('.tb-criar').click(); await menu(p).waitFor(); await espera(200); igual(await vivo(p), 'Etapa', 'começa na primeira'); igual(await ir('ArrowRight', 'ArrowRight'), 'Caixa', 'direita'); igual(await ir('ArrowDown'), 'Checklist', 'baixo fica na coluna'); igual(await ir('ArrowLeft'), 'Nota', 'esquerda'); igual(await ir('ArrowDown'), 'Jornada', 'baixo, na fileira curta'); igual(await ir('ArrowDown'), 'Mutirão', 'passa para o próximo grupo'); igual(await ir('ArrowUp', 'ArrowUp', 'ArrowUp'), 'Decisão', 'e volta'); igual(await ir('ArrowLeft'), 'Etapa', 'até a primeira');
    igual(await p.locator('.qmenu-busca').getAttribute('aria-activedescendant'), await p.locator('.qm-i.viva').getAttribute('id'), 'o leitor de tela acompanha'); ok((await p.locator('.mcr-pe').innerText()).includes('Um passo do trabalho'), 'o rodapé explica o item');
    igual(await ir('PageDown', 'PageDown', 'PageDown', 'PageDown'), 'Frota', 'Page Down anda por grupo'); await espera(700); igual(await p.locator('.mcr-t[aria-current]').innerText(), 'Dev', 'o trilho acompanha'); for (let i = 0; i < 30; i++) await p.keyboard.press('ArrowDown'); await espera(200);
    const v = await cx(p.locator('.qm-i.viva')), l = await cx(p.locator('.mcr-lista')); ok(v[1] >= l[1] && v[1] + v[3] <= l[1] + l[3] + 1, `o item escolhido fica à vista: ${v} em ${l}`); igual(await p.locator('.mcr-t[aria-current]').innerText(), 'Horta e sítio', 'até o último grupo');
    await p.keyboard.press('Tab'); igual(await p.evaluate(() => document.activeElement?.className), 'qmenu-busca', 'Tab não sai do menu'); await p.keyboard.type('nota'); await espera(150); igual(await vivo(p), 'Nota', 'letra é busca, não atalho do quadro'); igual(await p.locator('[aria-label="Selecionar"]').getAttribute('aria-pressed'), 'true', 'a ferramenta não muda');
    await p.keyboard.press('ArrowLeft'); await p.keyboard.type('x'); igual(await p.locator('.qmenu-busca').inputValue(), 'notxa', 'com texto, as setas do lado andam no texto'); await p.keyboard.press('Escape'); await menu(p).waitFor({ state: 'detached' });
    // o toque no trilho leva até o grupo
    await p.locator('.tb-criar').click(); await menu(p).waitFor(); await p.locator('.mcr-t', { hasText: 'Marketing' }).click(); await espera(900); const s = await cx(p.locator('.mcr-lista section[data-g="Marketing"] .qmenu-h')), q = await cx(p.locator('.mcr-lista')); ok(Math.abs(s[1] - q[1]) <= 2, 'Marketing sobe até o topo da lista'); igual(await vivo(p), 'Funil', 'e a primeira opção dele fica escolhida');
    await fim(t, 'teclado');
  },
  async contorno() {
    // o contorno tem o lugar e o tamanho do card que nasce
    const t = await abre({ w: 1500, h: 950 }), { p } = t;
    for (const nome of ['Etapa', 'Nota', 'Checklist', 'Card', 'Tabela', 'Barras', 'Calendário do mês', 'Tenda / barraca']) {
      await direito(p, 330, 130); await item(p, nome).hover(); await espera(120); igual(await vivo(p), nome, `${nome}: o mouse escolhe`); const f = await cx(p.locator('.mcr-fantasma')); await item(p, nome).click(); await espera(650);
      igual(await cards(p).count(), 1, `${nome}: cria um`); perto(f, await cx(cards(p).last()), `${nome}: contorno e card`, 6); await limpa(p);
    }
    await fim(t, 'contorno');
  },
  async arrastar() {
    const t = await abre(), { p } = t; await p.locator('.tb-criar').click(); await menu(p).waitFor(); await espera(250);
    const leva = async (nome, x, y) => { const b = await item(p, nome).boundingBox(); await p.mouse.move(b.x + 40, b.y + 40); await p.mouse.down(); await p.mouse.move(b.x + 60, b.y + 60, { steps: 3 }); await p.mouse.move(x, y, { steps: 6 }); await espera(220); };
    await leva('Nota', 520, 200); ok(Number(await menu(p).evaluate((e) => getComputedStyle(e).opacity)) < 0.05, 'arrastando, o menu sai da frente'); const f = await cx(p.locator('.mcr-fantasma')); ok(Math.abs(f[0] + f[2] / 2 - 520) < 3 && f[1] < 200 && f[1] + f[3] > 200, `o contorno anda com a mão: ${f}`); await foto(p, 'arrastando');
    await p.keyboard.press('Escape'); await espera(250); igual([await cards(p).count(), await menu(p).count()], [0, 1], 'Esc desiste do arraste e o menu volta'); ok(Number(await menu(p).evaluate((e) => getComputedStyle(e).opacity)) > 0.95, 'inteiro'); await p.mouse.up(); await espera(150); igual([await cards(p).count(), await menu(p).count()], [0, 1], 'soltar depois de desistir não cria nada');
    await leva('Nota', 520, 200); const g = await cx(p.locator('.mcr-fantasma')); await p.mouse.up(); await espera(600); igual([await cards(p).count(), await menu(p).count()], [1, 0], 'soltar cria e fecha'); perto(await cx(cards(p).first()), g, 'nasce onde foi solta', 6);
    // um clique com a mão tremendo continua sendo clique
    await limpa(p); await p.locator('.tb-criar').click(); await menu(p).waitFor(); await espera(250); const b = await item(p, 'Caixa').boundingBox(); await p.mouse.move(b.x + 40, b.y + 40); await p.mouse.down(); await p.mouse.move(b.x + 43, b.y + 42); await p.mouse.up(); await espera(500); igual(await cards(p).count(), 1, 'tremida de 3 px ainda é clique');
    await fim(t, 'arrastar');
  },
  async ligado() {
    const t = await abre(), { p } = t; await p.mouse.move(420, 300); await p.keyboard.press('/'); await menu(p).waitFor(); await p.keyboard.press('Enter'); await espera(450); await p.keyboard.type('Conferir pedido'); await p.keyboard.press('Escape'); await espera(250); const fios = () => p.locator('.react-flow__edge').count();
    await cards(p).first().click(); await espera(250); await p.locator('.spawn-btn').nth(1).click(); await menu(p).waitFor(); await espera(250); ok(await p.getByRole('dialog', { name: 'Criar ligado a Conferir pedido' }).isVisible(), 'diz a quem o card vai ficar ligado'); igual((await p.locator('.qmenu-h h3').allInnerTexts())[0], 'Continua daqui', 'começa pelo que costuma vir depois'); igual(await p.locator('[data-g="continua"] .qm-i').count(), 4, 'com quatro sugestões'); igual(await p.locator('.mcr-fio path').count(), 1, 'o fio aparece antes de nascer'); await foto(p, 'ligado');
    await item(p, 'Decisão').hover(); await espera(120); const f = await cx(p.locator('.mcr-fantasma')); await item(p, 'Decisão').click(); await espera(650); igual([await cards(p).count(), await fios()], [2, 1], 'nasce ligado'); perto(f, await cx(cards(p).last()), 'contorno e card ligado', 6); await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
    // o segundo irmão entra na fila, sem cobrir o primeiro
    await cards(p).first().click(); await espera(250); await p.locator('.spawn-btn').nth(1).click(); await menu(p).waitFor(); await espera(250); const g = await cx(p.locator('.mcr-fantasma')), a = await cx(cards(p).nth(1)); ok(g[0] >= a[0] + a[2] || g[0] + g[2] <= a[0] || g[1] >= a[1] + a[3] || g[1] + g[3] <= a[1], `o irmão não cobre: ${g} · ${a}`); await p.keyboard.press('Enter'); await espera(600); igual([await cards(p).count(), await fios()], [3, 2], 'e também nasce ligado');
    // arrastado para a esquerda, a linha sai pelo lado que ficou de frente
    await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await cards(p).first().click(); await espera(250); await p.locator('.spawn-btn').nth(1).click(); await menu(p).waitFor(); await espera(250); const b = await item(p, 'Caixa').boundingBox(); await p.mouse.move(b.x + 40, b.y + 40); await p.mouse.down(); await p.mouse.move(b.x + 60, b.y + 60, { steps: 3 }); await p.mouse.move(420, 690, { steps: 6 }); await espera(200); await p.mouse.up(); await espera(600); igual([await cards(p).count(), await fios()], [4, 3], 'arrastar também liga');
    await fim(t, 'ligado');
  },
  async menor() {
    // 1024x640 é a menor janela do app no computador
    for (const [w, h] of [[1024, 640], [1180, 760]]) {
      const t = await abre({ w, h }), { p } = t; await p.locator('.tb-criar').click(); await menu(p).waitFor(); await espera(250); const m = await cx(menu(p)); ok(m[0] >= 0 && m[1] >= 0 && m[0] + m[2] <= w && m[1] + m[3] <= h, `${w}: menu inteiro na tela (${m})`);
      igual(await p.evaluate(() => { const l = document.querySelector('.mcr-lista'), g = document.querySelector('.mcr'); return [l.scrollWidth > l.clientWidth + 1, g.scrollWidth > g.clientWidth + 1]; }), [false, false], `${w}: nada vaza para o lado`); igual(await p.locator('.qm-n').evaluateAll((l) => l.filter((e) => e.scrollWidth > e.clientWidth + 1).length), 0, `${w}: nenhum nome cortado`);
      await foto(p, `menor-${w}`); await p.locator('.mcr-t', { hasText: 'Horta e sítio' }).click(); await espera(900); const g = await cx(p.locator('.mcr-t', { hasText: 'Horta e sítio' })), n = await cx(p.locator('.mcr-trilho')); ok(g[1] >= n[1] - 1 && g[1] + g[3] <= n[1] + n[3] + 1, `${w}: o último grupo fica à vista no trilho (${g} em ${n})`); await item(p, 'Canteiro / vaso').click(); await espera(600); igual(await cards(p).count(), 1, `${w}: cria`); await fim(t, `menor ${w}`);
    }
  },
  async calma() {
    const t = await abre({ reducedMotion: 'reduce' }), { p } = t; await p.locator('.tb-criar').click(); await menu(p).waitFor(); await espera(200); igual(await p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect?.target?.closest?.('.mcr, .mcr-fantasma, .mcr-fio')).length), 0, 'menos movimento: nada anda no menu');
    await p.locator('.mcr-t', { hasText: 'Conectar' }).click(); await espera(250); const s = await cx(p.locator('.mcr-lista section[data-g="Conectar"] .qmenu-h')), q = await cx(p.locator('.mcr-lista')); ok(Math.abs(s[1] - q[1]) <= 2, 'o grupo aparece na hora, sem deslizar'); await fim(t, 'calma');
  },
  async site() {
    const t = await abre({ montar: undefined }), { p } = t; await p.locator('.tb-criar').click(); await menu(p).waitFor(); await espera(200); igual(await p.locator('.qm-i').count(), 112, 'no site são as mesmas opções'); await item(p, 'Checklist').click(); await espera(500); igual(await cards(p).count(), 1, 'e cria igual'); await fim(t, 'site');
  },
};
for (const [n, f] of Object.entries(casos)) if (!pedidos.length || pedidos.includes(n)) try { await f(); } catch (e) { erros.push(`${n}: ${String(e).split('\n')[0]}`); }
await nav.close();
if (erros.length) { console.log('ERROS:\n' + erros.join('\n')); process.exit(1); }
console.log(`criar-tela: tudo certo${pedidos.length ? ` (${pedidos.join(', ')})` : ''}`);
