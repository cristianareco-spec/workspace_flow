// "Falta conferir" do projeto de casa (0.41): o que tiraria valor da conta ou não funcionaria na obra precisa aparecer na lista; casa pronta e móvel que o app pôs, não.
// Uso: node tests/casa-avisos-dados-0.41.mjs
import { registerHooks } from 'node:module';
registerHooks({ resolve(s, c, n) { try { return n(s, c); } catch (e) { if (s.startsWith('.') && !/\.\w+$/.test(s)) return n(s + '.ts', c); throw e; } } });
const C = await import('../src/data/casa.ts'), Q = await import('../src/data/casaComodo.ts'), M = await import('../src/data/casaModelos.ts');
const { avisosDaCasa, orcar } = await import('../src/data/casaCusto.ts');
let ok = 0; const erros = [];
const t = (nome, cond, extra) => { if (cond) ok++; else erros.push(nome + (extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const modelo = (id) => M.MODELOS_CASA.find((m) => m.id === id).faz(), aviso = (c, id) => avisosDaCasa(c).find((a) => a.id === id), lista = (c) => avisosDaCasa(c).map((a) => a.t);
const troca = (c, ni, n) => ({ ...c, niveis: c.niveis.map((x, i) => (i === ni ? n : x)) }), apaga = (c, ni, id) => troca(c, ni, C.apagarPeca(c.niveis[ni], id));

/* 1. Parede de fora apagada: o cômodo que abriu sai da conta, e a lista diz qual */
{
  let quantas = 0; const caladas = [], falsas = [];
  for (const m of M.MODELOS_CASA) {
    const c = m.faz(); t(`${m.nome}: pronta, sem cômodo aberto`, !aviso(c, 'comodo-aberto'));
    c.niveis.forEach((n, ni) => {
      for (const w of n.paredes.filter((p) => p.tipo !== 'muro' && p.tipo !== 'aberto')) {
        const d = apaga(c, ni, w.id), fica = d.niveis[ni], vivos = new Set(C.ambientes(fica).map((a) => a.c.id)), sumiram = n.comodos.filter((k) => !vivos.has(k.id) && !C.ambientes(fica).some((a) => C.dentroDe(k.p, a.f.poly))), a = aviso(d, 'comodo-aberto');
        if (sumiram.length) { quantas++; if (!a || !sumiram.every((k) => a.t.includes(k.nome))) caladas.push([m.id, n.nome, sumiram.map((k) => k.nome).join(), a?.t]); } else if (a) falsas.push([m.id, n.nome, a.t]);
      }
      // Tirar o cômodo inteiro é de propósito: nada a conferir por causa dele.
      for (const k of C.ambientes(n).map((a) => a.c)) { const d = troca(c, ni, Q.apagarComodo(n, k.id)), a = aviso(d, 'comodo-aberto'); if (a?.t.includes(k.nome)) falsas.push([m.id, 'tirar ' + k.nome, a.t]); }
    });
  }
  t(`${quantas} paredes de fora: toda vez que um cômodo se abre, a lista diz qual`, quantas > 20 && !caladas.length, caladas.slice(0, 6)); t('sem alarme falso quando dois viram um ou o cômodo é tirado', !falsas.length, falsas.slice(0, 6));
  const c = modelo('dois'), n = c.niveis[0], oeste = n.paredes.find((w) => w.tipo !== 'aberto' && w.a[0] < 0.01 && w.b[0] < 0.01), d = apaga(c, 0, oeste.id), a = aviso(d, 'comodo-aberto');
  t('dois quartos sem a parede da esquerda: a frase diz quem abriu e o que falta', /Quarto 1/.test(a?.t ?? '') && /parede/.test(a?.t ?? ''), lista(d)); t('e a porta que ficou para fora não vira um segundo aviso', !aviso(d, 'porta-rua'), lista(d));
  t('com a parede de volta, a lista fica vazia', !avisosDaCasa(troca(d, 0, C.inserirParede(d.niveis[0], oeste.a, oeste.b, oeste.tipo))).some((x) => x.id === 'comodo-aberto'));
}
/* 2. O que o app põe sozinho entra sem pendência */
{
  for (const id of ['kitnet', 'tres', 'dois']) { const c = modelo(id), r = Q.porPronto(c, 0, 'garagem'); t(`garagem pronta em ${c.title}: o carro não é acusado de tapar o portão`, !!r && !aviso(troca(c, 0, r.n), 'movel-porta'), r && lista(troca(c, 0, r.n))); }
  // O carro na porta de dentro da casa continua sendo problema.
  const c = modelo('kitnet'), r = Q.porPronto(c, 0, 'garagem'), n = r.n, g = C.ambientes(n).find((a) => a.c.id === r.id), porta = n.aberturas.find((o) => o.tipo === 'porta' && o.modelo !== 'portao' && C.ladosDaAbertura(n, o).includes(r.id));
  if (porta) { const w = n.paredes.find((p) => p.id === porta.parede), p = C.centroAbertura(w, porta), m = n.moveis.find((x) => x.tipo === 'carro'), k = C.dentroDe([p[0] + 0.1, p[1]], g.f.poly) ? [1, 0] : C.dentroDe([p[0] - 0.1, p[1]], g.f.poly) ? [-1, 0] : C.dentroDe([p[0], p[1] + 0.1], g.f.poly) ? [0, 1] : [0, -1], h = (k[0] ? m.w : m.d) / 2 + 0.2; t('carro colado na porta de dentro continua avisando', !!aviso(troca(c, 0, { ...n, moveis: n.moveis.map((x) => (x === m ? { ...x, rot: 0, p: [p[0] + k[0] * h, p[1] + k[1] * h] } : x)) }), 'movel-porta')); }
}
/* 3. Porta de dentro dando para a rua */
{
  const c = modelo('ele'), n = c.niveis[0], q = n.comodos.find((k) => k.nome === 'Quarto 2'), d = troca(c, 0, Q.moverComodo(n, q.id, [-3.8, 0])), a = aviso(d, 'porta-rua');
  t('quarto levado para longe: a porta interna que ficou para a rua aparece na lista', !!a && a.acao === 'ver' && C.ladosDaAbertura(d.niveis[0], d.niveis[0].aberturas.find((o) => o.id === a.peca)).includes('fora'), lista(d));
  for (const m of M.MODELOS_CASA) t(`${m.nome}: nenhuma porta interna acusada`, !aviso(m.faz(), 'porta-rua'));
  // Edícula: entrada própria, com porta de rua. Não é problema.
  const e = Q.porPronto(modelo('dois'), 0, 'quarto', { p: [-6, 2] }); if (e) { const x = troca(modelo('dois'), 0, e.n); t('quarto solto no quintal, com porta de rua, não é acusado', !aviso(x, 'porta-rua'), lista(x)); }
}
/* 4. Escada */
{
  const c = modelo('sobrado'), terreo = c.niveis[0], e = terreo.escadas[0];
  const pia = troca(c, 0, { ...terreo, moveis: [...terreo.moveis, { id: 'xp', tipo: 'pia', p: e.p, w: 1.2, d: 0.55, rot: 0 }] }); t('bancada debaixo da escada aparece na lista', aviso(pia, 'movel-escada')?.peca === 'xp', lista(pia));
  const sem = C.removerPavimento(c); t('tirado o pavimento de cima, a escada que sobrou aparece, com o caminho até ela', sem.niveis.length === 1 && aviso(sem, 'escada-solta')?.peca === e.id && aviso(sem, 'escada-solta').acao === 'ver', lista(sem));
  t('apagada a escada, o aviso e o custo dela saem', !aviso(apaga(sem, 0, e.id), 'escada-solta') && orcar(apaga(sem, 0, e.id)).total < orcar(sem).total - 1000);
  t('com o pavimento no lugar, nada disso', !aviso(c, 'escada-solta') && !aviso(c, 'movel-escada'), lista(c));
}
/* 5. Porta e janela mais altas que a parede */
{
  const c = modelo('dois'), n = c.niveis[0], w = n.paredes.find((p) => p.tipo === 'bloco14' && n.aberturas.some((o) => o.tipo === 'janela' && o.parede === p.id)), baixa = troca(c, 0, C.mudarPeca(n, w.id, { h: 1.2 })), a = aviso(baixa, 'abertura-alta');
  t('parede baixada para menos que a janela: aparece na lista, com o caminho até ela', !!a && a.acao === 'ver' && n.aberturas.some((o) => o.id === a.peca && o.parede === w.id), lista(baixa)); t('a janela guarda a medida, para a parede poder subir de novo', C.mudarPeca(baixa.niveis[0], w.id, { h: 2.7 }).aberturas.every((o, i) => o.h === n.aberturas[i].h));
  t('de volta à altura normal, o aviso sai', !aviso(troca(c, 0, C.mudarPeca(baixa.niveis[0], w.id, { h: 2.7 })), 'abertura-alta')); for (const m of M.MODELOS_CASA) t(`${m.nome}: nenhuma abertura mais alta que a parede`, !aviso(m.faz(), 'abertura-alta'));
  // No muro de 2 m, portão e porta de alumínio nascem na altura dele; na meia-parede, a janela também.
  const murado = C.inserirParede(n, [-3, 12], [9, 12], 'muro'), muro = murado.paredes.find((p) => p.tipo === 'muro');
  for (const [modeloA, pos] of [['portao', 4], ['aluminio', 8]]) { const o = C.comGiro(murado, C.novaAbertura(muro.id, pos, modeloA)), d = troca(c, 0, { ...murado, aberturas: [...murado.aberturas, o] }); t(`${modeloA} posto no muro nasce na altura dele, sem aviso`, o.h === 2 && o.peit === 0 && !aviso(d, 'abertura-alta'), [o.h, lista(d)]); }
  const meia = C.mudarPeca(murado, muro.id, { h: 1.3 }), j = C.comGiro(meia, C.novaAbertura(muro.id, 4, 'correr2')); t('janela na parede de 1,30 m cabe nela', j.peit + j.h <= 1.3 + 1e-6 && j.h >= 0.3, [j.peit, j.h]);
  const normal = C.comGiro(n, C.novaAbertura(w.id, 2, 'correr2')), padrao = C.novaAbertura(w.id, 2, 'correr2'); t('na parede de altura normal nada muda', normal.h === padrao.h && normal.peit === padrao.peit);
}
console.log(erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : 'casa-avisos: sem erros', `(${ok} ok)`);
process.exit(erros.length ? 1 : 0);
