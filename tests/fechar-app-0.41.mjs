// Fechar o trama com oito agentes trabalhando (0.41): ele sai sozinho, nenhum agente sobra e ele abre de novo. Só uma
// cópia do trama roda por vez: um processo preso ao fechar faria o programa "não abrir mais" até reiniciar o computador.
// Uso: npm run build && xvfb-run -a node tests/fechar-app-0.41.mjs [quantas vezes]
import { abrirFrota } from './apoio/app-frota.mjs';
const vezes = Number(process.argv[2]) || 2, erros = [];
for (let n = 1; n <= vezes; n++) {
  const a = await abrirFrota();
  try {
    const abertos = await a.page.evaluate(async (root) => {
      const { frota } = window.trama;
      for (let i = 0; i < 8; i++) await frota.criar({ root, agente: i % 2 ? 'codex' : 'claude', pedido: `Tarefa ${i}\nesperar 60000` });
      const fim = Date.now() + 25_000; let l = [];
      do { await new Promise((r) => { setTimeout(r, 200); }); l = await frota.lista(); } while (Date.now() < fim && l.some((t) => t.atividade !== 'trabalhando'));
      return l.map((t) => t.atividade);
    }, a.proj);
    a.ok(abertos.length === 8 && abertos.every((x) => x === 'trabalhando'), `oito agentes trabalhando: ${abertos}`);
  } catch (e) { await a.falhou(e); }
  console.log(`vez ${n}: fechou em ${await a.sair(20_000)} ms`); erros.push(...a.erros.map((x) => `vez ${n}: ${x}`));
}
console.log(JSON.stringify({ erros }, null, 1)); process.exit(erros.length ? 1 : 0);
