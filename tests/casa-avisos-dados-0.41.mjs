// "Falta conferir" do projeto de casa (0.41): o que tiraria valor da conta ou não funcionaria na obra precisa aparecer na lista; casa pronta e móvel que o app pôs, não.
// Uso: node tests/casa-avisos-dados-0.41.mjs
import { registerHooks } from 'node:module';
registerHooks({ resolve(s, c, n) { try { return n(s, c); } catch (e) { if (s.startsWith('.') && !/\.\w+$/.test(s)) return n(s + '.ts', c); throw e; } } });
const K = await import('../src/data/casaCusto.ts'), A = await import('../src/data/casaMao.ts'), C = await import('../src/data/casa.ts'), Q = await import('../src/data/casaComodo.ts'), M = await import('../src/data/casaModelos.ts');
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
  // Escada posta à mão por cima da divisória da sala com a cozinha, que tem uma porta.
  const S = (nome, x, y, w, d, mais = {}) => ({ nome, x, y, w, d, ...mais }), base = C.casaDeComodos([S('Sala', 0, 0, 6, 5.4), S('Cozinha', 0, 5.4, 3, 3), S('Quarto', 6, 0, 4, 5.4)]), abre = C.abrirAutomatico(base).niveis[0];
  const casa = { ...base, niveis: [{ ...abre, laje: 'trelicada' }, { ...C.nivelDeComodos([S('Salão', 0, 0, 10, 5.4), S('Fundo', 0, 5.4, 3, 3)]), id: 'cima', nome: 'Superior' }] }, com = (p, rot, tipo = 'reta', n = casa.niveis[0]) => troca(casa, 0, { ...n, escadas: [{ id: 'esc', p, w: 0.9, tipo, rot }] });
  const corta = com([1.5, 5.4], 0), a = aviso(corta, 'escada-parede'); t('escada por cima de uma parede: aparece na lista, com o caminho até ela', a?.peca === 'esc' && a.acao === 'ver' && /parede/.test(a.t), lista(corta));
  t('encostada na parede, sem cortar nenhuma, não', !aviso(com([0.55, 2.7], 0), 'escada-parede'), lista(com([0.55, 2.7], 0)));
  const divisa = casa.niveis[0].paredes.find((w) => w.tipo !== 'aberto' && Math.abs(w.a[1] - 5.4) < 0.01 && Math.abs(w.b[1] - 5.4) < 0.01 && Math.min(w.a[0], w.b[0]) < 0.1); t('meia-parede embaixo da escada não é acusada', !aviso(com([1.5, 5.4], 0, 'reta', { ...C.mudarPeca(casa.niveis[0], divisa.id, { h: 1 }), aberturas: [] }), 'escada-parede'));
  // Deitada junto da divisória, em frente à porta da cozinha.
  const porta = abre.aberturas.find((o) => o.tipo === 'porta' && o.parede === divisa.id), meio = C.mudarPeca(casa.niveis[0], porta.id, { pos: Math.abs(2 - divisa.a[0]) }), px = C.centroAbertura(divisa, meio.aberturas.find((o) => o.id === porta.id))[0], tapa = com([3, 4.85], 270, 'reta', meio); t('escada na frente da porta: aparece na lista', Math.abs(px - 2) < 0.01 && aviso(tapa, 'escada-fecha')?.peca === 'esc', [px, lista(tapa)]);
  for (const m of M.MODELOS_CASA) t(`${m.nome}: nenhuma escada acusada`, !['escada-parede', 'escada-fecha', 'escada-presa'].some((x) => aviso(m.faz(), x)), lista(m.faz()));
  // Escada posta à mão em cima do sofá que o trama pôs: ele dá lugar. O que a pessoa pôs fica, e o aviso aparece.
  { const c = C.acompanhar(modelo('tres'), C.novoPavimento(modelo('tres'))), sala = C.ambientes(c.niveis[0]).find((a) => a.c.uso === 'sala'), sofa = c.niveis[0].moveis.find((m) => m.tipo === 'sofa'), por = (k) => troca(k, 0, { ...k.niveis[0], escadas: [{ id: 'esc', p: sofa.p, w: 0.9, tipo: 'reta', rot: 0 }] }), r = M.darLugarNaEscada(por(c), 0), meu = por(troca(c, 0, C.mudarPeca(c.niveis[0], sofa.id, { auto: undefined })));
    t('escada em cima do sofá automático: ele sai de baixo e nenhum móvel some', !!sala && !!aviso(por(c), 'movel-escada') && !aviso(r, 'movel-escada') && r.niveis[0].moveis.length === c.niveis[0].moveis.length && !aviso(r, 'movel-porta'), [lista(por(c)), lista(r)]); t('o sofá que a pessoa pôs fica onde está, com o aviso', M.darLugarNaEscada(meu, 0).niveis[0].moveis.find((m) => m.id === sofa.id).p === sofa.p && !!aviso(M.darLugarNaEscada(meu, 0), 'movel-escada')); }
  // Pavimento novo, ainda sem escada: primeiro ela. "Está sem porta" com um Resolver que não resolve só confunde.
  for (const id of ['kitnet', 'dois', 'tres']) { const c = C.acompanhar(modelo(id), C.novoPavimento(modelo(id))); t(`${id} com pavimento novo: pede a escada, e não a porta`, !!aviso(c, 'sem-escada') && !avisosDaCasa(c).some((a) => a.ni === 1 && a.id === 'sem-porta'), lista(c)); let k = c; for (let i = 0; i < 6; i++) { const a = avisosDaCasa(k).find((x) => x.acao === 'abrir'); if (!a) break; const m = M.abrirTudo(k); t(`${id}: cada Resolver de porta ou janela tira o aviso`, !avisosDaCasa(m).some((x) => x.id === a.id && x.ni === a.ni && x.t === a.t), a.t); k = m; } }
  // Térreo sem cômodo nenhum, só com o de cima: a escada continua faltando, e a lista diz.
  { let c = C.acompanhar(modelo('dois'), C.novoPavimento(modelo('dois'))); for (const w of c.niveis[0].paredes) c = C.acompanhar(c, apaga(c, 0, w.id)); t('térreo sem parede e sem escada: a lista pede a escada', !c.niveis[0].paredes.length && C.ambientes(c.niveis[1]).length > 0 && aviso(c, 'sem-escada')?.ni === 0, lista(c)); const vazio = { ...c, niveis: c.niveis.map((n) => ({ ...n, paredes: [], aberturas: [], pilares: [], vigas: [] })) }; t('dois pavimentos vazios: nada a pedir', !aviso(vazio, 'sem-escada'), lista(vazio)); }
  // Cama presa embaixo da escada, num cômodo em que a pessoa já mexeu: só ela fica com o aviso. A porta do cômodo novo continua com o caminho livre.
  { const k = modelo('kitnet'), n = k.niveis[0], arm = n.moveis.find((m) => m.tipo === 'armario'), c = M.darLugarNaEscada(troca(k, 0, { ...C.mudarPeca(n, arm.id, {}), escadas: [{ id: 'esc', p: [1.7, 1.5], w: 0.9, tipo: 'U', rot: 0 }] }), 0), r = troca(c, 0, Q.porPronto(c, 0, 'banheiro').n);
    t('cama presa embaixo da escada: o aviso é o dela', !!aviso(c, 'movel-escada') && !aviso(c, 'movel-porta'), lista(c)); t('e a porta do banheiro novo não nasce atrás de móvel', !aviso(r, 'movel-porta') && r.niveis[0].moveis.length >= c.niveis[0].moveis.length, lista(r)); }
  // A que o botão põe sozinho, em várias plantas.
  for (const [w, d] of [[5, 4], [6, 5], [4.5, 6], [7, 4]]) { let x = M.completar(C.casaDeComodos([S('Sala', 0, 0, w, d), S('Cozinha', w, 0, 3.5, d), S('Quarto', 0, d, w, 3.5), S('Banheiro', w, d, 3.5, 3.5)])); x = C.acompanhar(x, C.novoPavimento(x)); const y = troca(x, 0, M.porEscada(x, 0)); t(`escada posta pelo botão, sala ${w} × ${d}: sem parede nem porta no caminho`, y.niveis[0].escadas.length === 1 && !['escada-parede', 'escada-fecha'].some((k) => aviso(y, k)), lista(y)); }
}
/* 4b. O andar de cima passa do de baixo: a laje vai junto, e o que fica sem apoio aparece */
{
  const S = (nome, x, y, w, d, mais = {}) => ({ nome, x, y, w, d, ...mais }); let c = M.completar(C.casaDeComodos([S('Sala', 0, 0, 5, 4), S('Cozinha', 5, 0, 4, 4), S('Quarto', 0, 4, 5, 3), S('Banheiro', 5, 4, 4, 3)], { title: 'q' }), { telhado: { tipo: 'duas' } }); c = C.acompanhar(c, C.novoPavimento(c)); c = troca(c, 0, M.porEscada(c, 0));
  const estica = (k, d) => { const w = k.niveis[1].paredes.find((p) => Math.min(p.a[1], p.b[1]) > 6.9), p = [w.a[0], w.a[1] + d]; return A.levarPeca(k, { id: w.id, pega: 'tudo', ini: w.a }, p, true, 0.2).casa; }, laje = (k) => K.levantar(k).filter((l) => l.insumo === 'laje_trelicada').reduce((s, l) => s + l.qtd, 0), larg = 9.14;
  t('andar de cima igual ao de baixo: sem aviso', !aviso(c, 'sem-apoio'), lista(c));
  for (const [d, avisa] of [[0.6, false], [1.5, true], [3, true]]) { const x = estica(c, d), a = aviso(x, 'sem-apoio'); t(`andar de cima ${d} m para fora: a laje cresce junto na conta`, Math.abs(laje(x) - laje(c) - d * larg) < 0.15, [+(laje(x) - laje(c)).toFixed(2), +(d * larg).toFixed(2)]); t(`andar de cima ${d} m para fora: ${avisa ? 'avisa' : 'balanço comum, sem aviso'}`, !!a === avisa, lista(x)); if (avisa) t(`o aviso de ${d} m diz quanto passa e leva ao cômodo`, !!a && a.t.includes(String(d.toFixed(2)).replace('.', ',')) && a.acao === 'ver' && a.ni === 1 && x.niveis[1].comodos.some((k) => k.id === a.peca), a); }
  const x = estica(c, 3), pil = [[0.3, 9.8], [3, 9.8], [6, 9.8], [8.8, 9.8]].map((p, i) => ({ id: 'px' + i, p, w: 0.14, d: 0.26 })), firme = troca(x, 0, { ...x.niveis[0], pilares: [...x.niveis[0].pilares, ...pil] }); t('com pilares embaixo da ponta, o aviso sai', !aviso(firme, 'sem-apoio'), lista(firme));
  const v = Q.porPronto(c, 1, 'quarto'), solto = v && C.acompanhar(c, troca(c, 1, v.n)); t('cômodo pronto encostado no andar de cima: a laje dele entra e o aviso aparece', !!v && laje(solto) > laje(c) + 5 && aviso(solto, 'sem-apoio')?.peca === v.id, solto && [+(laje(solto) - laje(c)).toFixed(1), lista(solto)]);
  for (const m of M.MODELOS_CASA) t(`${m.nome}: nada sem apoio`, !aviso(m.faz(), 'sem-apoio'));
}
/* 4d. Parede mais alta que o teto, e banheiro sem parede */
{
  const c = modelo('dois'), n = c.niveis[0], dentroN = n.paredes.find((w) => C.ladosDaAbertura(n, { ...C.novaAbertura(w.id, C.compDe(w) / 2, 'interna') }).every((q) => q !== 'fora') && C.compDe(w) > 2), foraN = n.paredes.find((w) => C.ladosDaAbertura(n, { ...C.novaAbertura(w.id, C.compDe(w) / 2, 'interna') }).includes('fora') && C.compDe(w) > 2);
  const sobe = (k, ni, id, h) => troca(k, ni, C.mudarPeca(k.niveis[ni], id, { h })), a = aviso(sobe(c, 0, foraN.id, 4), 'parede-alta'); t('parede de fora de 4 m debaixo do beiral: diz que atravessa o telhado', a?.peca === foraN.id && a.acao === 'ver' && /telhado/.test(a.t), lista(sobe(c, 0, foraN.id, 4)));
  t('parede de dentro que sobe só até perto da telha não é acusada', !aviso(sobe(c, 0, dentroN.id, n.h + 0.1), 'parede-alta'), lista(sobe(c, 0, dentroN.id, n.h + 0.1)));
  const so = modelo('sobrado'), n0 = so.niveis[0], meio = n0.paredes.find((w) => C.compDe(w) > 2 && w.tipo !== 'aberto' && C.ladosDaAbertura(n0, C.novaAbertura(w.id, C.compDe(w) / 2, 'interna')).every((q) => q !== 'fora')), b = aviso(sobe(so, 0, meio.id, 4), 'parede-alta'); t('no sobrado, a parede de 4 m do térreo atravessa o piso de cima', b?.peca === meio.id && /piso de cima/.test(b.t), lista(sobe(so, 0, meio.id, 4)));
  // Com laje no teto, o telhado apoia em cima dela: a parede que só entra na laje não chega na telha.
  const comLaje = { ...c, niveis: [{ ...n, laje: 'trelicada' }] }, acusa = (k, h) => n.paredes.filter((w) => C.compDe(w) > 2 && aviso(sobe(k, 0, w.id, h), 'parede-alta')).length; t('com laje, a parede que para dentro dela não é acusada; sem laje, encosta na telha', acusa(comLaje, n.h + 0.1) === 0 && acusa(comLaje, n.h + 0.15) === 0 && acusa(c, n.h + 0.1) > 0 && acusa(comLaje, 4) > 0, [acusa(comLaje, n.h + 0.1), acusa(comLaje, n.h + 0.15), acusa(c, n.h + 0.1), acusa(comLaje, 4)]);
  const chata = { ...c, niveis: [{ ...M.cobrir(n, { tipo: 'laje' }) }] }, borda = sobe(chata, 0, foraN.id, 3.6); t('parede que sobe na borda da laje, como platibanda, não é acusada', !aviso(borda, 'parede-alta'), lista(borda));
  for (const m of M.MODELOS_CASA) t(`${m.nome}: sem parede alta nem banheiro aberto`, !aviso(m.faz(), 'parede-alta') && !aviso(m.faz(), 'banheiro-aberto'), lista(m.faz()));
  const div = C.divisas(n).find((d) => d.w.tipo !== 'aberto' && [d.x, d.y].some((q) => n.comodos.find((k) => k.id === q)?.uso === 'banheiro') && d.x !== 'fora' && d.y !== 'fora'), aberta = troca(c, 0, C.mudarPeca(n, div.w.id, { tipo: 'aberto' })), v = aviso(aberta, 'banheiro-aberto'); t('parede do banheiro trocada por limite aberto: aparece na lista', v?.peca === div.w.id && /Banheiro/.test(v.t), lista(aberta));
}
/* 4c. Nome que a pessoa deu ao pavimento */
{
  const c = modelo('sobrado'), nomeia = (a, b) => ({ ...c, niveis: c.niveis.map((n, i) => ({ ...n, nome: i ? b : a, ...(i ? {} : { escadas: [], telhados: [] }) })) }), x = lista(nomeia('Edícula', 'Cobertura')), y = lista(nomeia('Térreo', 'Superior'));
  t('com nome próprio, sem "do" nem "no"', x.some((a) => a === 'Falta a escada para subir de Edícula.') && !x.some((a) => /\b(do|no) (ed|cob)/i.test(a)), x); t('com o nome de fábrica, "do térreo"', y.includes('Falta a escada para subir do térreo.'), y);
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
  const normal = C.comGiro(n, C.novaAbertura(w.id, 2, 'correr2')), padrao = C.novaAbertura(w.id, 2, 'correr2'); t('na parede de altura normal nada muda', normal.h === padrao.h && normal.peit === padrao.peit && !normal.alta, normal);
  // A parede baixa sobe de novo: o que foi posto nela volta ao tamanho do modelo.
  const s = C.casaDeComodos([{ nome: 'Sala', x: 0, y: 0, w: 6, d: 4 }]).niveis[0], fundo = s.paredes.find((p) => p.a[1] < 0.01 && p.b[1] < 0.01), baixo = C.mudarPeca(s, fundo.id, { h: 1.1 }), poe = (k, ...os) => ({ ...k, aberturas: [...k.aberturas, ...os.map((o) => C.comGiro(k, o))] }), com = poe(baixo, C.novaAbertura(fundo.id, 1.5, 'externa'), C.novaAbertura(fundo.id, 4, 'correr2')), [pe, ja] = com.aberturas, sobe = (k, h) => C.mudarPeca(k, fundo.id, { h });
  t('na parede de 1,10 m a porta e a janela nascem baixas', pe.h <= 1.1 && ja.peit + ja.h <= 1.1 + 1e-6, [pe.h, ja.h]); const alto = sobe(com, undefined).aberturas; t('a parede volta ao teto: porta e janela voltam ao tamanho do modelo', alto[0].h === C.PORTAS.externa.h && alto[1].h === C.JANELAS.correr2.h && alto[1].peit === C.JANELAS.correr2.peit && !alto.some((o) => o.alta), alto);
  const meio = sobe(com, 1.6).aberturas; t('a parede sobe só um pouco: elas acompanham até onde cabem', meio[0].h === 1.6 && meio[1].peit + meio[1].h <= 1.6 + 1e-6 && meio[1].h > ja.h, meio); t('e chegam ao tamanho do modelo quando couber', sobe(sobe(com, 1.6), 2.7).aberturas[0].h === C.PORTAS.externa.h);
  const mao = C.mudarPeca(com, pe.id, { h: 0.9 }); t('a altura que a pessoa digitou fica', sobe(mao, 2.7).aberturas.find((o) => o.id === pe.id).h === 0.9); const lado = s.paredes.find((p) => p.id !== fundo.id && Math.abs(p.a[1] - p.b[1]) < 0.01), leva = A.levarPeca({ ...C.novaCasa(), niveis: [com] }, { id: ja.id, pega: 'tudo', ini: C.centroAbertura(fundo, ja) }, [3, 4], true, 0.5)?.casa.niveis[0].aberturas.find((o) => o.id === ja.id); t('levada para uma parede normal, a janela volta ao tamanho dela', leva?.parede === lado.id && leva.h === C.JANELAS.correr2.h && leva.peit === C.JANELAS.correr2.peit, leva);
  t('a casa guardada e aberta de novo lembra a altura', C.normCasa(JSON.parse(JSON.stringify({ ...C.novaCasa(), niveis: [com] }))).niveis[0].aberturas.every((o) => o.alta)); const pe2 = C.acompanhar({ ...C.novaCasa(), niveis: [{ ...com, paredes: com.paredes }] }, { ...C.novaCasa(), niveis: [{ ...com, h: 3 }] }); t('mudar o pé-direito não estica a parede que tem altura própria', pe2.niveis[0].aberturas[0].h === pe.h);
}
/* O aviso diz de qual pavimento é, mesmo com nome curto que aparece por acaso na frase. */
{
  const so = modelo('sobrado'), sem = { ...so, niveis: so.niveis.map((n, i) => ({ ...n, nome: ['A', '2'][i], aberturas: n.aberturas.filter((o) => o.tipo !== 'porta') })) }, as = avisosDaCasa(sem).filter((a) => /sem porta|não têm porta/.test(a.t)), diz = as.map((a) => K.ondeDoAviso(sem, a));
  t('pavimento "A" e pavimento "2": o aviso diz qual é', as.length === 2 && diz.join() === 'A,2', [as.map((a) => a.t), diz]);
  const nua = { ...so, niveis: so.niveis.map((n) => ({ ...n, pilares: [], vigas: [], escadas: [], laje: 'nenhuma' })) }, rep = avisosDaCasa(nua).filter((a) => { const o = K.ondeDoAviso(nua, a); return o && a.t.includes(o); }); t('a frase que já diz o pavimento não o repete', !rep.length && avisosDaCasa(nua).length > 3, rep.map((a) => a.t));
}
/* Escada na frente da garagem: o carro não vira de lado nem entra na parede. Sem outra vaga, ele fica, e a lista diz por quê. */
{
  const c0 = modelo('sobrado'), carro = (c) => c.niveis[0].moveis.find((m) => m.tipo === 'carro'), ruins = [];
  for (const x of [2.5, 3, 3.5, 4]) for (const y of [12.3, 12.65]) { const n = c0.niveis[0], c = M.darLugarNaEscada(troca(c0, 0, { ...n, escadas: [...n.escadas, { id: 'esc', p: [x, y], w: 0.9, tipo: 'reta', rot: 270 }] }), 0), k = carro(c), giro = (k.rot - carro(c0).rot) % 180; if (giro || aviso(c, 'movel-parede') || C.atravessado(c.niveis[0], k)) ruins.push([x, y, k.p, k.rot, lista(c)]); }
  t('escada na frente da garagem: o carro continua de frente e fora da parede', !ruins.length, ruins);
}
/* Pilar solto, posto à mão, não é a estrutura: as vigas e os outros pilares continuam fora da conta. */
{
  const c0 = modelo('dois'), n0 = c0.niveis[0], nua = { ...n0, pilares: [], vigas: [] }, um = troca(c0, 0, { ...nua, pilares: [{ id: 'meu', p: [2.2, 1.6], w: 0.2, d: 0.2 }] }), a = aviso(um, 'sem-estrutura');
  t('um pilar posto à mão não cala o aviso da estrutura', a?.acao === 'estrutura' && /1 pilar\b/.test(a.t) && /viga/.test(a.t), lista(um));
  const feita = troca(um, 0, C.sugerirEstrutura(um.niveis[0])); t('resolvida, o aviso sai, o pilar da pessoa fica e a conta sobe', !aviso(feita, 'sem-estrutura') && feita.niveis[0].pilares.some((p) => p.id === 'meu') && orcar(feita).total > orcar(um).total + 5000, [lista(feita), orcar(um).total, orcar(feita).total]);
  t('quem tem a estrutura e tira um pilar, ou põe outro, não ouve nada', !aviso(apaga(c0, 0, n0.pilares[0].id), 'sem-estrutura') && !aviso(troca(c0, 0, { ...n0, pilares: [...n0.pilares, { id: 'meu', p: [2.2, 1.6], w: 0.2, d: 0.2 }] }), 'sem-estrutura'));
  t('sem pilar nenhum, mas com as vigas: a frase diz só o que falta', /está sem pilares\.$/.test(aviso(troca(c0, 0, { ...n0, pilares: [] }), 'sem-estrutura')?.t ?? ''), lista(troca(c0, 0, { ...n0, pilares: [] })));
}
/* Duas peças iguais no mesmo ponto: uma esconde a outra na planta, e a conta soma as duas. */
{
  const com = (n, onde, xs, mais = {}) => ({ ...modelo('dois'), ...mais, niveis: [{ ...n, [onde]: [...n[onde], ...xs] }] }), n = modelo('dois').niveis[0], pilar = (id, x) => ({ id, p: [x, 1.6], w: 0.2, d: 0.2 }), sofa = (id, x, tipo = 'sofa') => ({ id, tipo, p: [x, 1.6], w: 1, d: 0.8, rot: 0 }), dobro = (c) => aviso(c, 'peca-dobrada');
  const dois = com(n, 'pilares', [pilar('x1', 2.2), pilar('x2', 2.21)]), a = dobro(dois); t('dois pilares no mesmo ponto: a lista avisa que os dois entram na conta e leva até o de cima', a?.acao === 'ver' && a.peca === 'x2' && /Pilar/.test(a.t) && /na conta/.test(a.t) && orcar(dois).total > orcar(com(n, 'pilares', [pilar('x1', 2.2)])).total, a);
  t('e tirar um resolve', !dobro(apaga(dois, 0, 'x2'))); t('dois pilares lado a lado, nada a dizer', !dobro(com(n, 'pilares', [pilar('x1', 2.2), pilar('x2', 2.5)])));
  const incl = modelo('dois').incl, fora = dobro(com(n, 'moveis', [sofa('s1', 2.2), sofa('s2', 2.2), sofa('s3', 2.2)], { incl: { ...incl, moveis: false } })), dentro = dobro(com(n, 'moveis', [sofa('s1', 2.2), sofa('s2', 2.2), sofa('s3', 2.2)], { incl: { ...incl, moveis: true } }));
  t('três sofás empilhados: diz quantos, e só fala em conta quando o móvel entra nela', /Sofá/.test(fora?.t ?? '') && /três/.test(fora.t) && !/na conta/.test(fora.t) && /na conta/.test(dentro?.t ?? ''), [fora?.t, dentro?.t]); t('móveis diferentes no mesmo ponto, nada a dizer', !dobro(com(n, 'moveis', [sofa('s1', 2.2), sofa('s2', 2.2, 'mesa')])));
  // Louça entra na conta pela hidráulica, mesmo sem os móveis; carro não custa nada, mesmo com eles. A frase segue o preço.
  const erradas = Object.keys(C.MOVEIS).flatMap((tipo) => [true, false].flatMap((moveis) => { const mais = { incl: { ...incl, moveis } }, um = com(n, 'moveis', [sofa('s1', 2.2, tipo)], mais), dois = com(n, 'moveis', [sofa('s1', 2.2, tipo), sofa('s2', 2.2, tipo)], mais), soma = orcar(dois).total - orcar(um).total, a = dobro(dois); return !a || /na conta/.test(a.t) !== soma > 0.5 ? [[tipo, moveis, Math.round(soma), a?.t]] : []; }));
  t('móvel dobrado: a frase fala em conta só quando o segundo soma de verdade', !erradas.length, erradas);
  const so = { ...C.novaCasa(), niveis: [{ ...C.novaCasa().niveis[0], pilares: [pilar('x1', 1), pilar('x2', 1)] }] }; t('vale também antes do primeiro cômodo', !!dobro(so), lista(so)); t('nenhuma casa pronta sai com peça dobrada', M.MODELOS_CASA.every((m) => !dobro(m.faz())));
}
console.log(erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : 'casa-avisos: sem erros', `(${ok} ok)`);
process.exit(erros.length ? 1 : 0);
