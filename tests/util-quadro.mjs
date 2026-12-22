// Apoio dos testes de tela que mexem no quadro.
/** Arrasta o quadro com a barra de espaço, como a pessoa faz. */
export async function andar(p, dx, dy = 0) {
  await p.mouse.move(800, 420); await p.keyboard.down('Space');
  await p.mouse.down(); await p.mouse.move(800 + dx / 2, 420 + dy / 2, { steps: 4 }); await p.mouse.move(800 + dx, 420 + dy, { steps: 4 }); await p.mouse.up();
  await p.keyboard.up('Space'); await p.waitForTimeout(300);
}
/** Anda até o card sair da vista e a barra de revisão aparecer. Devolve o texto dela e como voltar. */
export async function ateABarra(p) {
  let n = 0;
  for (; n < 5 && !(await p.locator('.ag-revisa').count()); n++) await andar(p, -640);
  return { texto: await p.locator('.ag-revisa').innerText().catch(() => ''), voltar: async () => { for (; n > 0; n--) await andar(p, 640); } };
}
