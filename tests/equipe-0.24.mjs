// Equipe, arquivar espaço e transferências (0.24).
// Uso: npm run build && npx vite preview --port 4173 & node tests/equipe-0.24.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { aceitarPerguntas } from './apoio/pergunta.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1500, height: 900 }, acceptDownloads: true });
const page = await ctx.newPage();
page.on('pageerror', (e) => erros.push('erro na página: ' + e));
await aceitarPerguntas(page);
const st = () => page.evaluate(() => { const k = Object.keys((dispatchEvent(new Event('trama:gravar')), localStorage)).find((x) => x.endsWith(':v1')); return JSON.parse((dispatchEvent(new Event('trama:gravar')), localStorage).getItem(k)).state; });
await page.goto('http://localhost:4173/'); await page.waitForTimeout(500);

// 1. Arquivar e desarquivar pela tela inicial
const antes = await page.locator('a.card.sp').count();
const alvo = page.locator('a.card.sp').first();
const nome = (await alvo.getByRole('button', { name: /^Ações de / }).getAttribute('aria-label')).replace('Ações de ', '');
await alvo.hover();
await alvo.getByRole('button', { name: `Ações de ${nome}` }).click();
await page.screenshot({ path: 'shots/arquivar.png' });
await page.getByRole('menuitem', { name: 'Arquivar' }).click(); await page.waitForTimeout(300);
ok(page.url().endsWith('/'), 'arquivar não devia abrir o espaço');
ok(await page.locator('a.card.sp').count() === antes - 1, 'o espaço arquivado devia sair da lista');
ok(!!(await st()).spaces.find((s) => s.name === nome)?.arquivado, 'o espaço devia ficar marcado como arquivado');
await page.getByRole('button', { name: /Arquivados 1/ }).click(); await page.waitForTimeout(300);
ok(await page.locator('a.card.sp').count() === 1 && /ARQUIVADO/.test(await page.locator('a.card.sp').innerText()), 'a lista de arquivados devia mostrar só ele');
await page.locator('a.card.sp').hover();
await page.getByRole('button', { name: `Ações de ${nome}` }).click();
await page.getByRole('menuitem', { name: 'Desarquivar' }).click(); await page.waitForTimeout(400);
ok(await page.locator('a.card.sp').count() === antes, 'desarquivar devia devolver o espaço');
// excluir
const total = (await st()).spaces.length;
const ultimo = page.locator('a.card.sp').last(); const nomeU = (await st()).spaces.at(-1).name;
await ultimo.scrollIntoViewIfNeeded(); await ultimo.hover();
await ultimo.getByRole('button', { name: `Ações de ${nomeU}` }).click();
await page.getByRole('menuitem', { name: 'Excluir' }).click(); await page.waitForTimeout(300);
ok((await st()).spaces.length === total - 1, 'excluir devia apagar o espaço');

// 2. Perfil pelo avatar
const s0 = await st();
const dono = s0.spaces[0].owner;
await page.locator('a.card.sp').first().locator('.av').click(); await page.waitForTimeout(350);
const perfil = page.getByRole('dialog', { name: /Perfil de/ });
ok(await perfil.count() === 1, 'clicar no avatar devia abrir o perfil');
ok(page.url().endsWith('/'), 'clicar no avatar não devia abrir o espaço');
await perfil.getByLabel('Cargo').fill('Designer de produto'); await perfil.getByLabel('Cargo').blur();
await perfil.getByLabel('Novo marcador').fill('UX/UI'); await perfil.getByLabel('Novo marcador').press('Enter');
await page.waitForTimeout(200);
const pes = (await st()).people[dono];
ok(pes.cargo === 'Designer de produto' && pes.tags?.[0] === 'UX/UI', 'cargo e marcador deviam ficar guardados');
ok(await perfil.locator('.perfil-esp').count() >= 1, 'o perfil devia listar os espaços da pessoa');
ok(await perfil.getByRole('button', { name: 'Abrir conversa' }).isDisabled(), 'sem canal escolhido, Abrir conversa devia ficar travado');
await perfil.getByLabel('Por onde falar com a pessoa').selectOption('discord'); await page.waitForTimeout(150);
ok(await perfil.getByRole('button', { name: 'Abrir conversa' }).isEnabled(), 'com canal, Abrir conversa devia liberar');
await page.screenshot({ path: 'shots/perfil.png' });
await perfil.locator('.perfil-esp').first().click(); await page.waitForURL(/\/espacos\//, { timeout: 5000 });
ok(await page.getByRole('dialog', { name: /Perfil de/ }).count() === 0, 'o perfil devia fechar ao abrir o espaço');

// 3. Envio de arquivo com progresso
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-eq-'));
const arq = path.join(dir, 'relatorio-teste.pdf'); fs.writeFileSync(arq, Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(400000, 32)]));
await page.waitForTimeout(700);
await page.locator('input[type="file"]').first().setInputFiles(arq);
await page.waitForSelector('.transf-card', { timeout: 5000 }).catch(() => erros.push('o cartão de transferência não apareceu'));
await page.waitForSelector('.transf-card.e-ok', { timeout: 8000 }).catch(() => erros.push('a transferência não concluiu'));
const txt = await page.locator('.transf-card').first().innerText().catch(() => '');
ok(/relatorio-teste\.pdf/.test(txt) && /Concluído/.test(txt) && /KB/.test(txt), 'o cartão devia mostrar nome, tamanho e Concluído: ' + txt);
await page.screenshot({ path: 'shots/transferencia.png' });

await b.close();
console.log(erros.length ? erros.join('\n') : 'equipe-0.24: sem erros');
process.exit(erros.length ? 1 : 0);
