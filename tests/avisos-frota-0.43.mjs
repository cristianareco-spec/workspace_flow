/**
 * Os avisos dentro da Frota (0.43): o aviso do novelo, o aviso curto e o cartão de agentes em dia nasceram em ramos
 * diferentes e moram todos embaixo da tela. Aqui eles aparecem juntos: ninguém tapa a caixa de pedido, nem quando ela
 * cresce com o texto, nem um ao outro, na janela grande e na menor (1024 por 640).
 * Uso: npx vite --port 5174 &  VITE_URL=http://localhost:5174 node tests/avisos-frota-0.43.mjs [pasta para fotos]
 */
import { createRequire } from 'node:module';
process.env.BASE = process.env.VITE_URL ?? process.env.BASE ?? 'http://localhost:5174'; // o vite dev: o teste mexe nos dados do app por dentro
const { chromium, espera, abrirTela } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs');
const pasta = process.argv[2], erros = [], nav = await chromium.launch(), ok = (v, o) => { if (!v) erros.push(o); };
const PROGRAMAS = [{ id: 'claude', estado: 'pronto', versao: '2.1.340' }, { id: 'codex', estado: 'pronto', versao: '0.170.0' }], NOVAS = { claude: '2.1.357', codex: '0.180.0' };
const montar = (F) => { F.lista = [F.tarefa('a', { titulo: 'Arrumar a página de pagamento' }), F.tarefa('b', { titulo: 'Cupom de desconto', atividade: 'parado', viva: false })]; };
const PECAS = { caixa: '.fr-comando', novelo: '.ag-chama', curto: '.toast.notice', agentes: '.aed', zoom: '.tt-zoom' };
/** Quem está por cima de quem, e quem sai da tela. */
const embola = (p) => p.evaluate((pecas) => {
  const l = Object.entries(pecas).map(([n, s]) => [n, document.querySelector(s)?.getBoundingClientRect()]).filter(([, r]) => r?.width), r = [];
  for (let i = 0; i < l.length; i++) {
    const [a, A] = l[i]; if (A.left < 0 || A.top < 0 || A.right > innerWidth || A.bottom > innerHeight) r.push(`${a} sai da tela`);
    for (const [b, B] of l.slice(i + 1)) { const w = Math.min(A.right, B.right) - Math.max(A.left, B.left), h = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top); if (w > 1 && h > 1) r.push(`${a} e ${b}: ${Math.round(w)} por ${Math.round(h)}`); }
  }
  return { r, tem: l.map(([n]) => n).join(' ') };
}, PECAS);
/**
 * O que vale é o lugar final de cada peça. As três janelas do teste desenham o boneco do novelo ao mesmo tempo e sem placa de
 * vídeo: uma página pode passar mais de meio segundo sem desenhar, e os avisos só sobem no quadro seguinte. Então a conferência
 * espera o meio segundo de sempre e, se a tela ainda não assentou, olha de novo por até 3 segundos.
 */
const confere = async (p, nome, tem) => { await espera(500); let x = await embola(p); for (const fim = Date.now() + 3000; (x.tem !== tem || x.r.length) && Date.now() < fim;) { await espera(100); x = await embola(p); } ok(x.tem === tem, `${nome}: na tela estava ${x.tem}, e era para estar ${tem}`); ok(!x.r.length, `${nome}: ${x.r.join('; ')}`); if (pasta) await p.screenshot({ path: `${pasta}/avisos-${nome.replace(/\W+/g, '-')}.png` }); };

/** Um novelo que quer apagar uma nota e espera a resposta. */
const chama = (p) => p.evaluate(async () => {
  const [{ useTrama: S }, D] = await Promise.all([import('/src/data/store.ts'), import('/src/data/novelos.ts')]), n = { ...D.contratar('despachante', 'nz', 1), nome: 'Zé' }, em = Date.now();
  S.setState({ novelos: [n], trabalhos: [{ id: 't1', novelo: 'nz', espaco: '', pedido: 'Apagar as notas repetidas', status: 'esperando', inicio: em, passos: [], usados: { passos: 1, tokens: 900 }, reg: {}, pergunta: { texto: 'Zé quer apagar 2 elementos.', ferramenta: 'excluir_elementos', em } }] });
});
const cala = (p) => p.evaluate(async () => { const { useTrama: S } = await import('/src/data/store.ts'); S.setState({ trabalhos: [], novelos: [] }); });
const curto = (p) => p.evaluate(async () => { const { notify } = await import('/src/components/Notice.tsx'); notify('A tarefa foi criada e o agente já começou a trabalhar nela.'); });
/** Saiu versão nova dos dois agentes instalados. */
const novidade = (p) => p.evaluate((n) => { for (const [id, nova] of Object.entries(n)) window.__f.programa(id, { nova }); }, NOVAS);
const TEXTO = 'Quero uma tela de cupons.\nO cliente digita o código no carrinho.\nO desconto aparece antes do pagamento.\nCupom vencido mostra o motivo.\nE o painel mostra quantos foram usados.';

await Promise.all([[1600, 900], [1280, 760], [1024, 640]].map(async ([w, h]) => {
  const t = await abrirTela(nav, { montar, onde: 'workspace', w, h, reducedMotion: 'reduce', cfg: { programas: PROGRAMAS } }), { p } = t, campo = p.locator('.fr-comando textarea');
  try {
    await confere(p, `${w} sem aviso`, 'caixa zoom');
    await chama(p); await p.locator('.ag-chama').waitFor(); await confere(p, `${w} novelo`, 'caixa novelo zoom');
    await curto(p); await p.locator('.toast.notice').waitFor(); await confere(p, `${w} novelo e aviso curto`, 'caixa novelo curto zoom');
    await campo.fill(TEXTO); await confere(p, `${w} caixa grande`, 'caixa novelo curto zoom');
    // com o novelo perguntando, o cartão dos agentes espera a vez
    await p.locator('.toast.notice').waitFor({ state: 'detached' }); await novidade(p); await espera(4200); ok(!(await p.locator('.aed').count()), `${w}: um aviso de cada vez, o cartão dos agentes espera a resposta`);
    await cala(p); await p.locator('.ag-chama').waitFor({ state: 'detached' }); await p.locator('.aed').waitFor({ timeout: 9000 }); await confere(p, `${w} agentes e caixa grande`, 'caixa agentes zoom');
    // e, se ele já estava lá quando o novelo chamou, os dois aparecem inteiros
    await chama(p); await p.locator('.ag-chama').waitFor(); await confere(p, `${w} agentes e novelo`, 'caixa novelo agentes zoom');
    await campo.fill(''); await confere(p, `${w} caixa pequena de novo`, 'caixa novelo agentes zoom');
    erros.push(...t.erros.map((e) => `${w}: ${e}`));
  } catch (e) { erros.push(`${w}: ${String(e).split('\n').slice(0, 3).join(' ')}`); }
  await t.fecha();
}));
await nav.close();
console.log(erros.length ? erros.map((e) => '- ' + e).join('\n') + `\navisos-frota-0.43: ${erros.length} falha(s)` : 'avisos-frota-0.43: sem erros'); process.exit(erros.length ? 1 : 0);
