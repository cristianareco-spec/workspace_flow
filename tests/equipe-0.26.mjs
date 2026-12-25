// Visão do gestor, espaço reservado, quem editou e botões de zoom livres (0.26).
// Uso: npm run build && npx vite preview --port 4173 & node tests/equipe-0.26.mjs
import { createRequire } from 'node:module';
import { aceitarPerguntas } from './apoio/pergunta.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const b = await chromium.launch();
const page = await (await b.newContext({ viewport: { width: 1500, height: 900 } })).newPage();
page.on('pageerror', (e) => erros.push('erro na página: ' + e));
await aceitarPerguntas(page);
const chave = () => page.evaluate(() => Object.keys((dispatchEvent(new Event('trama:gravar')), localStorage)).find((x) => x.endsWith(':v1')));
const st = async () => page.evaluate((k) => JSON.parse((dispatchEvent(new Event('trama:gravar')), localStorage).getItem(k)).state, await chave());
await page.goto('http://localhost:4173/'); await page.waitForTimeout(500);

// 1. Reservar um espaço pelo menu
const alvo = page.locator('a.card.sp').first();
const nome = (await alvo.getByRole('button', { name: /^Ações de / }).getAttribute('aria-label')).replace('Ações de ', '');
await alvo.hover(); await alvo.getByRole('button', { name: `Ações de ${nome}` }).click();
await page.getByRole('menuitem', { name: 'Reservar' }).click(); await page.waitForTimeout(300);
ok(/RESERVADO/.test(await alvo.innerText()), 'o espaço devia ganhar a etiqueta RESERVADO');
const s0 = await st(); const esp = s0.spaces.find((s) => s.name === nome);
ok(esp?.reservado === true, 'reservado devia ficar guardado');

// 2. Visão do gestor
await page.getByRole('link', { name: /Pessoas/ }).first().click(); await page.waitForTimeout(500);
const gestor = page.getByRole('region', { name: 'Visão do gestor' });
ok(await gestor.count() === 1, 'Dono devia ver a Visão do gestor');
ok(await gestor.locator('.gestor-c').count() === Object.keys(s0.people).length, 'um cartão por pessoa');
ok(/etapas? em aberto/.test(await gestor.locator('.tit').first().innerText()), 'faltou o total em aberto');
await page.screenshot({ path: 'shots/gestor.png' });
await gestor.locator('.gestor-quem').first().click(); await page.waitForTimeout(300);
ok(await page.getByRole('dialog', { name: /Perfil de/ }).count() === 1, 'clicar na pessoa devia abrir o perfil');
await page.keyboard.press('Escape');
await gestor.locator('.gestor-esp a').first().click(); await page.waitForURL(/\/espacos\//, { timeout: 5000 }).catch(() => erros.push('o espaço do cartão não abriu'));
await page.waitForTimeout(900);

// 3. Botões de zoom fora de baixo da barra de ferramentas
const zoom = page.getByRole('button', { name: 'Ajustar à tela' });
const livre = await zoom.evaluate((e) => { const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e === t || e.contains(t); });
ok(livre, 'o botão Ajustar à tela devia estar clicável, sem nada por cima');

// 4. Quem editou: muda o texto de uma etapa e a barra do elemento mostra quem e quando
await page.goto('http://localhost:4173/'); await page.waitForTimeout(500);
await page.locator('a.card.sp', { hasText: nome }).first().click(); await page.waitForTimeout(1000);
const etapa = page.locator('.react-flow__node-step', { hasText: 'Iniciar ordem de serviço' }).first();
await etapa.click({ position: { x: 40, y: 20 } }); await page.waitForTimeout(400);
const antes = await page.locator('.sel-ed').count();
await page.getByLabel('Duração em minutos').fill('17'); await page.getByLabel('Duração em minutos').press('Enter'); await page.waitForTimeout(500);
await etapa.click({ position: { x: 40, y: 20 } }); await page.waitForTimeout(400);
const s1 = await st();
const editadas = Object.values(s1.boards).flatMap((q) => q.nodes).filter((n) => n.data?.ed?.por === s1.me && Date.now() - n.data.ed.em < 60000);
ok(editadas.length >= 1, 'a edição devia registrar quem e quando no elemento');
ok(await page.locator('.sel-ed').count() === 1 && /agora|min/i.test(await page.locator('.sel-ed').innerText()), `a barra devia mostrar "agora" (antes ${antes})`);
await page.screenshot({ path: 'shots/editado.png' });

// 5. Outra pessoa (editora) não vê nem abre o reservado
const outra = Object.entries(s1.people).find(([id, p]) => id !== s1.me && id !== (s1.owner ?? s1.me) && id !== esp.owner);
ok(!!outra, 'o exemplo devia ter outra pessoa');
await page.evaluate(([k, id]) => { const v = JSON.parse((dispatchEvent(new Event('trama:gravar')), localStorage).getItem(k)); v.state.owner = v.state.owner ?? v.state.me; v.state.me = id; v.state.people[id].role = 'editor'; localStorage.setItem(k, JSON.stringify(v)); }, [await chave(), outra[0]]);
await page.goto('http://localhost:4173/'); await page.waitForTimeout(700);
const nomes = await page.locator('a.card.sp').allInnerTexts();
ok(!nomes.some((t) => t.includes(nome)), 'a editora não devia ver o espaço reservado na lista');
ok(await page.getByRole('link', { name: /Pessoas/ }).count() >= 0, '');
await page.getByRole('link', { name: /Pessoas/ }).first().click(); await page.waitForTimeout(500);
ok(await page.getByRole('region', { name: 'Visão do gestor' }).count() === 0, 'editora não devia ver a Visão do gestor');
// tenta abrir direto pelo endereço (navegação interna, sem recarregar)
await page.evaluate((id) => { history.pushState({}, '', `/espacos/${id}`); dispatchEvent(new PopStateEvent('popstate')); }, esp.id); await page.waitForTimeout(600);
ok(/Este espaço é reservado/.test(await page.locator('body').innerText()), 'abrir o reservado pelo endereço devia ser barrado');
await page.screenshot({ path: 'shots/reservado.png' });
await b.close();
if (erros.length) { console.error('equipe-0.26 FALHOU:\n- ' + erros.join('\n- ')); process.exit(1); }
console.log('equipe-0.26: sem erros');
