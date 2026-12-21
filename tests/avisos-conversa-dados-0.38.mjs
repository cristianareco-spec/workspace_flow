// 0.38: avisos das conversas. Na sincronização inicial do WhatsApp nada vira aviso; aviso já mostrado
// não volta (nem depois de reabrir o app); contador que cai = lido no celular.
// Uso: node tests/avisos-conversa-dados-0.38.mjs
import { CARENCIA_MS, MAX_VISTOS, avaliarAvisoDoSite, avaliarContador, emCarencia, estadoInicial, impressao, paginaCarregou } from '../src/data/avisosConversa.ts';
let falhas = 0;
const ok = (c, m) => { if (!c) { falhas++; console.log('- ' + m); } };
const t0 = 1_000_000;
const msg = { svc: 'whatsapp', title: 'Ana', body: 'Oi, tudo bem?' };

let e = estadoInicial();
ok(emCarencia(e, 'whatsapp', t0), 'sem registro de carga conta como sincronizando');
e = paginaCarregou(e, 'whatsapp', t0);
// 1. Aviso velho chegando na sincronização: não mostra, mas fica anotado.
let r = avaliarAvisoDoSite(e, msg, t0 + 5000);
ok(!r.mostrar, 'aviso na carência não aparece');
e = r.estado;
ok(e.vistos.length === 1, 'aviso da carência fica anotado');
// 2. O mesmo aviso repetido depois da carência: continua sem aparecer.
r = avaliarAvisoDoSite(e, msg, t0 + CARENCIA_MS + 10);
ok(!r.mostrar, 'aviso repetido depois da carência não aparece');
// 3. Mensagem nova depois da carência: aparece.
r = avaliarAvisoDoSite(e, { ...msg, body: 'Chegou agora' }, t0 + CARENCIA_MS + 20);
ok(r.mostrar, 'mensagem nova depois da carência aparece');
e = r.estado;
// 4. Reabrir o app (estado novo com a memória gravada) e a página sincronizar de novo: nada volta.
let e2 = paginaCarregou(estadoInicial(e.vistos), 'whatsapp', t0 + 900_000);
r = avaliarAvisoDoSite(e2, { ...msg, body: 'Chegou agora' }, t0 + 900_000 + CARENCIA_MS + 1);
ok(!r.mostrar, 'depois de reabrir, aviso já mostrado não volta');
// 5. Marca do site (tag) manda mais que o texto.
ok(impressao('whatsapp', 'A', 'x', 'm1') === impressao('whatsapp', 'B', 'y', 'm1'), 'mesma tag = mesmo aviso');
ok(impressao('whatsapp', 'A', 'x') !== impressao('telegram', 'A', 'x'), 'serviços diferentes não se confundem');
ok(!impressao('whatsapp', 'Ana', 'Oi, tudo bem?').includes('Oi'), 'a memória não guarda o texto');
// 6. Recarregar a página reabre a carência.
e2 = paginaCarregou(e2, 'whatsapp', t0 + 2_000_000);
ok(emCarencia(e2, 'whatsapp', t0 + 2_000_000 + 1000), 'recarregar reabre a carência');
// 7. Contador.
const ec = paginaCarregou(estadoInicial(), 'whatsapp', t0);
ok(!avaliarContador(ec, 'whatsapp', 0, 3, t0 + 1000).avisar, 'contador que sobe na carência não avisa');
ok(avaliarContador(ec, 'whatsapp', 0, 3, t0 + 1000).tipo === 'subiu', 'tipo subiu');
ok(avaliarContador(ec, 'whatsapp', 1, 2, t0 + CARENCIA_MS + 1).avisar, 'contador que sobe depois da carência avisa');
ok(avaliarContador(ec, 'whatsapp', 3, 0, t0 + CARENCIA_MS + 1).tipo === 'caiu', 'contador que cai = lido no celular');
ok(!avaliarContador(ec, 'whatsapp', 3, 0, t0 + CARENCIA_MS + 1).avisar, 'contador que cai não avisa');
// 8. Memória limitada.
let eg = paginaCarregou(estadoInicial(), 'slack', 0);
for (let i = 0; i < MAX_VISTOS + 50; i++) eg = avaliarAvisoDoSite(eg, { svc: 'slack', title: 't', body: String(i) }, CARENCIA_MS + i).estado;
ok(eg.vistos.length === MAX_VISTOS, `memória fica em ${MAX_VISTOS}`);
console.log(falhas ? `avisos-conversa: ${falhas} falha(s)` : 'avisos-conversa: sem erros');
process.exit(falhas ? 1 : 0);
