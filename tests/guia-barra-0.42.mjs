/** Refaz os prints do guia das telas que mostram a barra lateral e o alto da tela de agora (0.42.1):
 *  gestor.png (Pessoas, Visão do gestor), arquivar.png e reservado.png (menu de um espaço), perfil.png (pop-up de perfil),
 *  avisos.png (Ajustes, Avisos), processos-montar.png e processos-editar.png (saem do teste dos processos).
 *  Os de Ajustes com conta ligada saem de guia-prints.mjs e guia-navegador.mjs. Precisa do build em 4173.
 *   npm run build && npx vite preview --port 4173 & node tests/guia-barra-0.42.mjs [pasta: public/guia] */
import { createRequire } from 'node:module';
import { execFile } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium, espera, abrirTela } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs'), pasta = process.argv[2] || 'public/guia';
const nav = await chromium.launch(), erros = [];
const limpa = (p) => p.addStyleTag({ content: '.primeiros, .pp-bolha, .pp, .bv-lista { display: none !important }' });
const abre = async (onde = '/') => { const t = await abrirTela(nav, { onde, w: 1600, h: 950 }); t.p.setDefaultTimeout(9000); await limpa(t.p); return t; };
const menuDe = async (p, n) => { const c = p.locator('a.card.sp').nth(n); await c.hover(); await c.getByRole('button', { name: /^Ações de / }).click(); await p.getByRole('menuitem', { name: 'Arquivar' }).waitFor(); await espera(350); };

// 1. O menu de um espaço, com Arquivar e Excluir
{
  const t = await abre(), { p } = t; await menuDe(p, 1);
  await p.screenshot({ path: `${pasta}/arquivar.png` }); erros.push(...t.erros); await t.fecha();
}
// 2. Um espaço já reservado, e o menu do vizinho mostrando Reservar
{
  const t = await abre(), { p } = t; await menuDe(p, 0);
  await p.getByRole('menuitem', { name: 'Reservar' }).click(); await p.getByText('RESERVADO').first().waitFor(); await espera(300);
  await menuDe(p, 1); await p.getByRole('menuitem', { name: 'Reservar' }).hover(); await espera(300);
  await p.screenshot({ path: `${pasta}/reservado.png` }); erros.push(...t.erros); await t.fecha();
}
// 3. O perfil de uma pessoa, com cargo, marcador e por onde conversar
{
  const t = await abre(), { p } = t;
  await p.locator('a.card.sp').nth(1).locator('.av').click(); const perfil = p.getByRole('dialog', { name: /Perfil de/ }); await perfil.waitFor();
  await perfil.getByLabel('Cargo').fill('Líder de implantação'); await perfil.getByLabel('Cargo').blur();
  for (const m of ['Implantação', 'Treinamento']) { await perfil.getByLabel('Novo marcador').fill(m); await perfil.getByLabel('Novo marcador').press('Enter'); }
  await perfil.getByLabel('Por onde falar com a pessoa').selectOption('discord'); await p.mouse.move(1300, 800); await espera(400);
  await p.screenshot({ path: `${pasta}/perfil.png` }); erros.push(...t.erros); await t.fecha();
}
// 4. Pessoas, com a Visão do gestor
{
  const t = await abre(), { p } = t;
  await p.getByRole('link', { name: /Pessoas/ }).first().click(); await p.getByRole('region', { name: 'Visão do gestor' }).waitFor(); await p.mouse.move(1300, 900); await espera(700);
  await p.screenshot({ path: `${pasta}/gestor.png` }); erros.push(...t.erros); await t.fecha();
}
// 5. Ajustes, Avisos, com o aviso de exemplo no canto
{
  const t = await abre('/ajustes?secao=avisos'), { p } = t;
  await p.getByRole('button', { name: 'Ver um aviso de exemplo' }).click(); await p.locator('.av-card').first().waitFor(); await p.mouse.move(1100, 700); await espera(600);
  await p.screenshot({ path: `${pasta}/avisos.png` }); erros.push(...t.erros); await t.fecha();
}
await nav.close();

// 6. O montador e o "Editar processo" saem do próprio teste dos processos, que monta os três processos pela tela
const tmp = mkdtempSync(join(tmpdir(), 'trama-guia-'));
await new Promise((ok, ruim) => execFile(process.execPath, [fileURLToPath(new URL('./processos-tela-0.37.mjs', import.meta.url)), tmp], { timeout: 170000 }, (e, o) => (e ? ruim(new Error('processos-tela: ' + String(o).slice(-400))) : ok())));
for (const [de, para] of [['2-montador-ajustado', 'processos-montar'], ['4-editar-processo', 'processos-editar']]) copyFileSync(join(tmp, `${de}.png`), `${pasta}/${para}.png`);
rmSync(tmp, { recursive: true, force: true });
console.log('guia-barra: 7 prints', JSON.stringify(erros)); process.exit(erros.length ? 1 : 0);
