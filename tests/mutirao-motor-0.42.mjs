// O motor do mutirão (0.42) com IA, quadro e relógio de mentira: ordem, ao mesmo tempo, pausa, parar, tentar de novo,
// Fiscal, fechar o app no meio e, por sorteio, centenas de mutirões com falhas e quedas do app.
// node tests/mutirao-motor-0.42.mjs
import { criarMotor } from '../src/ai/mutiraoMotor.ts';
import { planoDe } from '../src/data/mutirao.ts';
import { contratar } from '../src/data/novelos.ts';

let n = 0, ruim = 0;
const ok = (c, m) => { n++; if (!c) { ruim++; console.log('  ✗', m); } };
const nv = (id, of) => ({ ...contratar(of, id, 1), nome: id.toUpperCase() });
const equipe = [nv('ga', 'garimpeiro'), nv('co', 'corretor'), nv('de', 'despachante'), nv('fi', 'fiscal')];
const T = (id, novelo, depende = [], x = {}) => ({ id, titulo: 'T' + id, pedido: 'Faça ' + id, novelo_id: novelo, depende, ...x });
const tarefas = (...t) => { const r = planoDe({ tarefas: t }, { novelos: equipe, participantes: ['ga', 'co', 'de'] }); if (r.erros.length) throw new Error(r.erros.join()); return r.tarefas; };

/** O mundo de mentira. `ia(tarefa, vez, mundo)` diz como cada tarefa acaba: { ms, tokens, erro, problemas… }. */
function mundo(op = {}) {
  const w = {
    t: 1_000_000, fila: [], seq: 0, disco: new Map(), vivos: new Map(), log: [], avisos: [], desfeitos: [], pico: 0, erros: [], gasto: 0, mudou: new Set(), vagas: op.vagas ?? 3, fora: [], novelos: op.novelos ?? equipe, geracao: 0,
  };
  const depois = (ms, f) => { const e = { em: w.t + ms, k: ++w.seq, f, g: w.geracao, morto: false }; w.fila.push(e); return e; };
  const vez = new Map();
  w.portas = () => ({
    agora: () => w.t, novoId: () => 'i' + ++w.seq,
    ler: (id) => w.disco.get(id), gravar: (t) => { w.disco.set(t.id, JSON.parse(JSON.stringify(t))); },
    abertos: () => [...w.disco.values()].filter((t) => t.mutirao && t.mutirao.fase !== 'fim'),
    novelos: () => w.novelos,
    vagas: () => w.vagas - w.vivos.size, ocupados: () => [...[...w.vivos.values()].map((x) => x.novelo), ...w.fora],
    onde: () => 'Espaço de teste.',
    planejar: (raiz, id) => conversa(raiz, id, (op.plano ?? (() => ({ valor: tarefas(T('a', 'ga')) })))(raiz, w)),
    fiscalizar: (raiz, id) => conversa(raiz, id, (op.fiscal ?? (() => ({ valor: { ok: true, texto: 'ok', ajustes: [] } })))(raiz, w)),
    rodar: (raiz, tar, p) => {
      const chave = raiz.id + tar.id, k = (vez.get(chave) ?? 0) + 1; vez.set(chave, k);
      const m = raiz.mutirao;
      // As promessas do motor, conferidas a cada começo:
      if (!tar.depende.every((d) => m.tarefas.find((x) => x.id === d).estado === 'pronta')) w.erros.push(`${tar.id} começou antes da hora`);
      if ([...w.vivos.values()].some((x) => x.novelo === tar.novelo)) w.erros.push(`${tar.novelo} em duas coisas ao mesmo tempo`);
      if (w.vivos.size >= w.vagas) w.erros.push('passou do que o computador aguenta');
      if (p.contrato.maxTokens < 20000) w.erros.push('começou sem orçamento');
      if (tar.recomecar && !tar.trabalhos.every((x) => w.desfeitos.includes(x))) w.erros.push(`${tar.id} recomeçou sem limpar`);
      const r = { ms: 1000, tokens: 1000, ...((op.ia ?? (() => ({})))(tar, k, w, p) ?? {}) };
      const gasta = Math.min(r.tokens, p.contrato.maxTokens);
      w.disco.set(p.trabalhoId, { id: p.trabalhoId, novelo: tar.novelo, pai: raiz.id, status: 'rodando', usados: { passos: 0, tokens: gasta } });
      w.log.push({ o: 'começou', tar: tar.id, em: w.t, contexto: p.contexto, leuDeFora: p.leuDeFora, consertar: tar.consertar });
      w.mudou.add(raiz.id);
      return new Promise((res) => {
        const acaba = (fim) => { if (!w.vivos.delete(p.trabalhoId)) return; w.gasto += gasta; w.disco.set(p.trabalhoId, { ...w.disco.get(p.trabalhoId), status: 'revisao' }); w.log.push({ o: 'acabou', tar: tar.id, em: w.t }); res(fim); };
        w.vivos.set(p.trabalhoId, { novelo: tar.novelo, gasta, parar: () => acaba({ fim: 'parado', tokens: gasta, passos: 1, problemas: [] }) });
        w.pico = Math.max(w.pico, w.vivos.size);
        // Quem precisa de mais do que o teto não conclui: bate no limite, como no app.
        const estourou = r.tokens > p.contrato.maxTokens;
        depois(r.ms, () => acaba({ fim: r.limite || estourou ? 'limite' : r.erro ? 'falhou' : 'concluido', ...(r.limite || estourou ? { porque: r.limite ?? 'tokens' } : {}), tokens: gasta, passos: 1, problemas: r.problemas ?? [], resumo: r.resumo ?? 'feito ' + tar.id, ids: ['n-' + tar.id], leuDeFora: r.leuDeFora, erro: r.erro, volta: r.volta }));
      });
    },
    conferir: () => [], desfazer: (id) => { w.desfeitos.push(id); return ''; },
    parar: (id) => { w.vivos.get(id)?.parar(); },
    mudou: (id) => w.mudou.has(id),
    acordar: (ms, f) => { const e = depois(ms, f); return () => { e.morto = true; }; },
    avisar: (t, o) => w.avisos.push(o),
  });
  function conversa(raiz, id, r) {
    return new Promise((res) => {
      const acaba = (x) => { if (!w.vivos.delete(id)) return; w.gasto += x.tokens ?? 0; res({ tokens: 0, passos: 1, ...x }); };
      w.vivos.set(id, { novelo: '-' + id, gasta: 0, parar: () => acaba({ erro: 'parado', parado: true }) });
      depois(r.ms ?? 500, () => acaba(r));
    });
  }
  w.motor = criarMotor(w.portas());
  const respira = () => new Promise((r) => setImmediate(r));
  /** Anda no tempo até não sobrar nada marcado (ou até a condição). */
  w.andar = async (ate) => {
    for (let i = 0; i < 3000; i++) {
      await respira();
      if (ate?.()) return;
      const e = w.fila.filter((x) => !x.morto && x.g === w.geracao).sort((a, b) => a.em - b.em || a.k - b.k)[0];
      if (!e) return;
      w.fila.splice(w.fila.indexOf(e), 1);
      w.t = Math.max(w.t, e.em); e.f();
    }
    w.erros.push('não terminou nunca');
  };
  /** O app fecha e abre: só o que está no disco sobrevive. */
  w.reabrir = () => {
    w.geracao++;
    for (const [id, v] of w.vivos) { w.gasto += v.gasta; const t = w.disco.get(id); if (t) w.disco.set(id, { ...t, status: 'parado' }); }
    w.vivos.clear();
    w.disco = new Map(JSON.parse(JSON.stringify([...w.disco])));
    w.motor = criarMotor(w.portas());
    w.motor.retomar();
  };
  w.pede = (x = {}) => w.motor.comecar({ objetivo: 'Lançar a loja', espaco: 'e1', lider: 'ga', participantes: ['ga', 'co', 'de'], ...x });
  return w;
}
const estados = (w, id) => w.disco.get(id).mutirao.tarefas.map((t) => t.estado).join();
const ordem = (w) => w.log.map((x) => (x.o === 'começou' ? '+' : '-') + x.tar).join(' ');

/* ---------- 1. Plano, aprovação e ordem ---------- */
{
  const w = mundo({ plano: () => ({ valor: tarefas(T('a', 'ga'), T('b', 'co', ['a']), T('c', 'de', ['a']), T('d', 'co', ['b', 'c'])), tokens: 700 }) });
  const id = w.pede();
  ok(w.disco.get(id).status === 'rodando' && w.disco.get(id).mutirao.fase === 'planejando', 'começa planejando');
  await w.andar();
  let t = w.disco.get(id);
  ok(t.status === 'esperando' && t.pergunta.ferramenta === 'aprovar_plano' && /4 tarefas/.test(t.pergunta.texto) && /4\. Td \(CO\), depois de 2 e 3/.test(t.pergunta.detalhe), 'plano pronto espera a pessoa: ' + JSON.stringify(t.pergunta));
  ok(!w.log.length && w.avisos.join() === 'plano', 'nada começa antes de aprovar');
  ok(w.motor.responder(id, true), 'responder aprova'); await w.andar();
  t = w.disco.get(id);
  ok(ordem(w) === '+t1 -t1 +t2 +t3 -t2 -t3 +t4 -t4', 'duas ao mesmo tempo no meio: ' + ordem(w));
  ok(t.status === 'revisao' && !t.pergunta && /4 de 4/.test(t.resposta) && t.fim > 0 && t.plano.every((x) => x.feito), 'entrega para revisar: ' + t.status);
  ok(t.usados.tokens === 4700 && w.gasto === 4700, 'gasto somado, com o do plano: ' + t.usados.tokens);
  ok(!w.erros.length, 'promessas: ' + w.erros.slice(0, 3));
  ok(/feito t1/.test(w.log.find((x) => x.tar === 't2').contexto), 'a tarefa recebe o relatório da anterior');
  ok(w.avisos.join() === 'plano,fim', 'avisos: ' + w.avisos);
}
/* ---------- 2. Mudar o plano antes e recusar ---------- */
{
  const w = mundo({ plano: () => ({ valor: tarefas(T('a', 'ga')) }) });
  const id = w.pede(); await w.andar();
  ok(!w.motor.editarPlano(id, { tarefas: [T('a', 'fi')] }).ok && !w.motor.editarPlano(id, { tarefas: [T('a', 'ga', ['b']), T('b', 'co', ['a'])] }).ok, 'plano editado também é conferido');
  ok(w.motor.editarPlano(id, { tarefas: [T('a', 'ga'), T('b', 'co', ['a'])] }).ok && w.disco.get(id).mutirao.tarefas.length === 2 && /2 tarefas/.test(w.disco.get(id).pergunta.texto), 'a pessoa muda o plano');
  w.motor.responder(id, false); await w.andar();
  ok(w.disco.get(id).status === 'parado' && !w.log.length && w.disco.get(id).mutirao.fase === 'fim', 'recusar o plano encerra sem gastar');
  ok(!w.motor.editarPlano(id, { tarefas: [T('a', 'ga')] }).ok, 'depois de encerrado não muda');
}
/* ---------- 3. Vagas, novelo ocupado fora e modo leve ---------- */
{
  const w = mundo({ vagas: 1 });
  const id = w.pede({ tarefas: tarefas(T('a', 'ga'), T('b', 'co'), T('c', 'de')), aprovado: true });
  await w.andar();
  ok(w.pico === 1 && estados(w, id) === 'pronta,pronta,pronta' && !w.erros.length, 'computador fraco: uma por vez: ' + w.pico + w.erros);
  const v = mundo(); v.fora = ['co'];
  const id2 = v.pede({ tarefas: tarefas(T('a', 'ga'), T('b', 'co')), aprovado: true }); await v.andar();
  ok(estados(v, id2) === 'pronta,esperando' && v.disco.get(id2).status === 'rodando', 'novelo ocupado em outra coisa: espera');
  v.fora = []; v.motor.girar(); await v.andar();
  ok(estados(v, id2) === 'pronta,pronta' && v.disco.get(id2).status === 'revisao', 'quando ele fica livre, continua');
  const d = mundo(); const a1 = d.pede({ tarefas: tarefas(T('a', 'ga'), T('b', 'co')), aprovado: true }), a2 = d.pede({ tarefas: tarefas(T('a', 'ga'), T('b', 'de')), aprovado: true });
  await d.andar(); ok(d.disco.get(a1).status === 'revisao' && d.disco.get(a2).status === 'revisao' && !d.erros.length && d.pico === 3, 'dois mutirões dividem o computador: ' + d.erros + d.pico);
}
/* ---------- 4. Falhas ---------- */
{
  const w = mundo({ ia: (t, k) => (t.id === 't1' && k === 1 ? { erro: 'fetch failed' } : {}) });
  const id = w.pede({ tarefas: tarefas(T('a', 'ga'), T('b', 'co', ['a'])), aprovado: true }); await w.andar();
  ok(ordem(w) === '+t1 -t1 +t1 -t1 +t2 -t2' && w.desfeitos.length === 1 && w.log[2].em - w.log[1].em >= 20000, 'rede caiu: limpa, espera e tenta de novo: ' + ordem(w));
  ok(w.disco.get(id).status === 'revisao' && !w.erros.length, 'e termina bem ' + w.erros);
  const v = mundo({ ia: (t) => (t.id === 't1' ? { erro: 'O arquivo não existe.' } : {}) });
  const i2 = v.pede({ tarefas: tarefas(T('a', 'ga'), T('b', 'co', ['a']), T('c', 'de')), aprovado: true }); await v.andar();
  ok(estados(v, i2) === 'falhou,pulada,pronta' && /1 de 3/.test(v.disco.get(i2).resposta) && v.disco.get(i2).status === 'revisao', 'entrega em parte: ' + estados(v, i2));
  // tentar de novo a que falhou, depois da entrega
  ok(!v.motor.repetirTarefa(i2, 't3') && v.motor.repetirTarefa(i2, 't1'), 'só repete o que não deu certo');
  const alvo = v.disco.get(i2); ok(alvo.status === 'rodando' && !alvo.resposta, 'volta a rodar');
  await v.andar(); ok(estados(v, i2) === 'falhou,pulada,pronta', 'falhou outra vez, mas a pronta não foi refeita');
  ok(v.log.filter((x) => x.tar === 't3' && x.o === 'começou').length === 1, 'a que estava pronta não roda de novo');
}
/* ---------- 5. Assinatura no limite, IA desconectada e orçamento ---------- */
{
  const w = mundo({ ia: (t, k, x) => (x.t < 5_000_000 && t.id !== 't3' ? { erro: "You've hit your usage limit", volta: 5_000_000 } : {}) });
  const id = w.pede({ tarefas: tarefas(T('a', 'ga'), T('b', 'co'), T('c', 'de')), aprovado: true });
  await w.andar(() => w.disco.get(id).status === 'esperando');
  let t = w.disco.get(id);
  ok(t.mutirao.pausa?.motivo === 'limite' && t.pergunta.ferramenta === 'continuar' && /limite/.test(t.pergunta.texto) && w.avisos.includes('pausa'), 'pausa e avisa: ' + JSON.stringify(t.pergunta));
  ok(t.mutirao.tarefas.every((x) => x.estado !== 'falhou' && x.tentativas === 0), 'limite não conta como falha da tarefa');
  await w.andar();
  ok(w.disco.get(id).status === 'revisao' && w.t >= 5_060_000, 'quando a assinatura volta, continua sozinho: ' + w.disco.get(id).status);
  const v = mundo({ ia: (t, k) => (k === 1 ? { erro: 'Nenhuma IA conectada.' } : {}) });
  const i2 = v.pede({ tarefas: tarefas(T('a', 'ga')), aprovado: true }); await v.andar();
  ok(v.disco.get(i2).mutirao.pausa?.motivo === 'conta' && v.disco.get(i2).status === 'esperando', 'sem IA: espera a pessoa');
  v.motor.responder(i2, true); await v.andar(); ok(v.disco.get(i2).status === 'revisao', 'conectou e continuou');
  const o = mundo({ ia: () => ({ tokens: 45000 }) });
  const i3 = o.pede({ tarefas: tarefas(T('a', 'ga'), T('b', 'ga'), T('c', 'ga')), aprovado: true, orcamento: 60000 }); await o.andar();
  ok(o.disco.get(i3).mutirao.pausa?.motivo === 'orcamento' && estados(o, i3) === 'pronta,esperando,esperando' && o.gasto <= 60000, 'orçamento: para antes de passar: ' + o.gasto);
  o.motor.responder(i3, true); ok(o.disco.get(i3).mutirao.orcamento === 105000, 'mais o mesmo tanto: ' + o.disco.get(i3).mutirao.orcamento);
  await o.andar(); o.motor.continuar(i3, 400000); await o.andar();
  ok(estados(o, i3) === 'pronta,pronta,pronta', 'com o orçamento que a pessoa deu, termina');
}
{
  // Duas ao mesmo tempo não contam com a mesma sobra: a segunda leva só o que a primeira não separou.
  const w = mundo({ novelos: equipe.map((x) => ({ ...x, maxTokens: 60000 })), ia: () => ({ tokens: 60000 }) });
  const id = w.pede({ tarefas: tarefas(T('a', 'ga'), T('b', 'co')), aprovado: true, orcamento: 100000 }); await w.andar();
  ok(w.gasto === 100000 && w.pico === 2 && w.disco.get(id).mutirao.pausa?.motivo === 'orcamento', 'duas juntas não passam do combinado: ' + w.gasto);
}
/* ---------- 6. Pausar, continuar e parar tudo ---------- */
{
  const w = mundo();
  const id = w.pede({ tarefas: tarefas(T('a', 'ga'), T('b', 'co', ['a']), T('c', 'de')), aprovado: true });
  w.motor.pausar(id);
  ok(w.disco.get(id).status === 'rodando' && !w.disco.get(id).pergunta, 'pausar deixa terminar o que já está rodando');
  await w.andar();
  ok(estados(w, id) === 'pronta,esperando,pronta' && w.disco.get(id).status === 'esperando' && /Pausado por você/.test(w.disco.get(id).pergunta.texto), 'nada novo começa: ' + estados(w, id));
  w.motor.continuar(id); await w.andar(); ok(w.disco.get(id).status === 'revisao', 'continua de onde parou');
  const v = mundo(); const i2 = v.pede({ tarefas: tarefas(T('a', 'ga'), T('b', 'co', ['a']), T('c', 'de')), aprovado: true });
  v.motor.parar(i2); await v.andar();
  ok(estados(v, i2) === 'falhou,pulada,falhou' && v.disco.get(i2).status === 'revisao' && !v.vivos.size && v.disco.get(i2).mutirao.fase === 'fim', 'parar tudo: para na hora e entrega o que ficou: ' + estados(v, i2) + v.disco.get(i2).status);
  v.motor.parar(i2); v.motor.pausar(i2); v.motor.continuar(i2); ok(v.disco.get(i2).status === 'revisao', 'depois do fim, nada muda');
  const u = mundo(); const i3 = u.pede(); u.motor.parar(i3); await u.andar();
  ok(u.disco.get(i3).status === 'parado' && !u.log.length, 'parar enquanto planeja');
}
/* ---------- 7. Conferência e Fiscal ---------- */
{
  const w = mundo({ ia: (t, k) => (t.id === 't1' && k === 1 ? { problemas: ['Falta o preço.'] } : {}) });
  const id = w.pede({ tarefas: tarefas(T('a', 'ga'), T('b', 'co', ['a'])), aprovado: true }); await w.andar();
  ok(ordem(w) === '+t1 -t1 +t1 -t1 +t2 -t2' && !w.desfeitos.length && /Falta o preço/.test(w.log[2].contexto), 'conserta no lugar, sem desfazer: ' + ordem(w));
  let vezes = 0;
  const f = mundo({ fiscal: () => (++vezes === 1 ? { valor: { ok: false, texto: 'Faltou a fonte.', ajustes: [{ tarefa: 't2', motivo: 'Ponha a fonte.' }] }, tokens: 300 } : { valor: { ok: true, texto: 'Agora sim.', ajustes: [] }, tokens: 300 }) });
  const i2 = f.pede({ tarefas: tarefas(T('a', 'ga'), T('b', 'co', ['a'])), aprovado: true, fiscal: 'fi' }); await f.andar();
  ok(ordem(f) === '+t1 -t1 +t2 -t2 +t2 -t2' && vezes === 2, 'o Fiscal devolve só a tarefa citada: ' + ordem(f));
  ok(f.disco.get(i2).parecer.ok && f.disco.get(i2).parecer.por === 'FI' && f.disco.get(i2).usados.tokens === 3600, 'parecer final: ' + JSON.stringify(f.disco.get(i2).parecer));
  let v2 = 0; const g = mundo({ fiscal: () => { v2++; return { valor: { ok: false, texto: 'Ruim.', ajustes: [{ tarefa: 't1', motivo: 'De novo.' }] } }; } });
  const i3 = g.pede({ tarefas: tarefas(T('a', 'ga')), aprovado: true, fiscal: 'fi' }); await g.andar();
  ok(v2 === 2 && g.log.length === 4 && !g.disco.get(i3).parecer.ok && /De novo/.test(g.disco.get(i3).parecer.texto) && g.disco.get(i3).status === 'revisao', 'Fiscal exigente não gira para sempre: ' + v2);
  const h = mundo({ fiscal: () => ({ erro: 'quebrou' }) });
  const i4 = h.pede({ tarefas: tarefas(T('a', 'ga')), aprovado: true, fiscal: 'fi' }); await h.andar();
  ok(h.disco.get(i4).parecer.ok === false && /Confira você/.test(h.disco.get(i4).parecer.texto), 'Fiscal que falha nunca aprova');
  let v5 = 0; const j = mundo({ fiscal: () => (++v5 === 1 ? { erro: 'Overloaded' } : { valor: { ok: true, texto: 'ok', ajustes: [] } }) });
  const i5 = j.pede({ tarefas: tarefas(T('a', 'ga')), aprovado: true, fiscal: 'fi' }); await j.andar();
  ok(j.disco.get(i5).parecer.ok && v5 === 2, 'Fiscal com a IA sobrecarregada: tenta de novo');
}
/* ---------- 8. Plano que não sai ---------- */
{
  let k = 0;
  const w = mundo({ plano: () => (++k < 3 ? { erro: 'fetch failed' } : { valor: tarefas(T('a', 'ga')) }) });
  const id = w.pede(); await w.andar();
  ok(k === 3 && w.disco.get(id).status === 'esperando', 'planejar também tenta de novo: ' + k);
  const v = mundo({ plano: () => ({ erro: 'O líder não entregou um plano.' }) }); const i2 = v.pede(); await v.andar();
  ok(v.disco.get(i2).status === 'falhou' && /Não consegui montar o plano/.test(v.disco.get(i2).resposta), 'sem plano: diz por quê');
  const u = mundo({ plano: () => ({ erro: 'Nenhuma IA conectada.' }) }); const i3 = u.pede(); await u.andar();
  ok(u.disco.get(i3).status === 'esperando' && u.disco.get(i3).mutirao.pausa.motivo === 'conta', 'sem IA na hora de planejar: pausa');
}
/* ---------- 9. Fechar o app no meio ---------- */
{
  const w = mundo({ ia: () => ({ ms: 5000 }) });
  const id = w.pede({ tarefas: tarefas(T('a', 'ga'), T('b', 'co', ['a']), T('c', 'de', ['b'])), aprovado: true });
  await w.andar(() => estados(w, id) === 'pronta,fazendo,esperando');
  const trab = w.disco.get(id).mutirao.tarefas[1].trabalho;
  w.reabrir();
  let t = w.disco.get(id);
  ok(t.status === 'esperando' && /fechou/.test(t.pergunta.texto) && estados(w, id) === 'pronta,esperando,esperando', 'ao abrir, pergunta se continua: ' + JSON.stringify(t.pergunta));
  await w.andar(); ok(w.disco.get(id).status === 'esperando', 'não gasta nada sem a pessoa');
  w.motor.responder(id, true); await w.andar();
  ok(w.disco.get(id).status === 'revisao' && w.desfeitos.join() === trab && w.log.filter((x) => x.tar === 't1' && x.o === 'começou').length === 1, 'continua: limpa a que parou no meio e não refaz a pronta');
  ok(!w.erros.length && w.disco.get(id).usados.tokens === w.gasto, 'o gasto da tentativa perdida também conta: ' + w.disco.get(id).usados.tokens + ' / ' + w.gasto);
  const v = mundo(); const i2 = v.pede(); v.reabrir(); v.motor.responder(i2, true); await v.andar();
  ok(v.disco.get(i2).mutirao.fase === 'aprovar', 'fechou planejando: planeja de novo');
  v.reabrir(); ok(v.disco.get(i2).pergunta.ferramenta === 'aprovar_plano', 'plano pronto sobrevive ao fechar');
  const u = mundo({ fiscal: () => ({ valor: { ok: true, texto: 'ok', ajustes: [] } }) });
  const i3 = u.pede({ tarefas: tarefas(T('a', 'ga')), aprovado: true, fiscal: 'fi' });
  await u.andar(() => u.disco.get(i3).mutirao.fase === 'conferindo'); u.reabrir(); u.motor.responder(i3, true); await u.andar();
  ok(u.disco.get(i3).status === 'revisao' && u.disco.get(i3).parecer?.ok, 'fechou conferindo: confere de novo');
}
/* ---------- 10. Conteúdo de fora e novelo dispensado ---------- */
{
  const w = mundo({ ia: (t) => (t.id === 't1' ? { leuDeFora: true } : {}) });
  w.pede({ tarefas: tarefas(T('a', 'ga'), T('b', 'co', ['a']), T('c', 'de')), aprovado: true }); await w.andar();
  const q = (x) => w.log.find((y) => y.tar === x && y.o === 'começou').leuDeFora;
  ok(q('t2') === true && q('t3') === false, 'quem recebe o que veio de fora fica com a trava ligada; os outros não');
  const v = mundo({ novelos: equipe.filter((x) => x.id !== 'co') });
  const i2 = v.pede({ tarefas: tarefas(T('a', 'ga'), T('b', 'co', ['a'])), aprovado: true }); await v.andar();
  ok(estados(v, i2) === 'pronta,falhou' && /dispensado/.test(v.disco.get(i2).resposta) && v.disco.get(i2).status === 'revisao', 'novelo dispensado: a tarefa falha e o resto é entregue');
}

/* ---------- 11. Orçamento: nunca trava calado, nunca joga fora o que dá para continuar ---------- */
{
  // A primeira gasta quase tudo; a segunda bate no que sobrou. Isso é o orçamento do mutirão, não defeito da tarefa.
  const w = mundo({ ia: (t, k) => ({ tokens: t.id === 't1' ? 70000 : 40000 }) });
  const id = w.pede({ tarefas: tarefas(T('a', 'ga'), T('b', 'co', ['a']), T('c', 'de', ['b'])), aprovado: true, orcamento: 100000 });
  await w.andar(); let t = w.disco.get(id);
  ok(t.status === 'esperando' && t.mutirao.pausa?.motivo === 'orcamento' && estados(w, id) === 'pronta,esperando,esperando', 'acabou a sobra: pergunta em vez de falhar: ' + estados(w, id) + ' ' + JSON.stringify(t.mutirao.pausa));
  w.motor.responder(id, true); await w.andar();
  ok(estados(w, id) === 'pronta,pronta,pronta', 'com mais orçamento, termina: ' + estados(w, id));
  ok(w.log.filter((x) => x.tar === 't2' && x.o === 'começou')[1] && /termine só o que falta/.test(w.log.filter((x) => x.tar === 't2' && x.o === 'começou')[1].contexto) && !w.desfeitos.length, 'continua do que já estava no quadro, sem jogar fora');
  // O limite do próprio novelo é outra coisa: a tarefa não deu certo.
  const v = mundo({ ia: (t) => (t.id === 't1' ? { limite: 'passos' } : {}) });
  const i2 = v.pede({ tarefas: tarefas(T('a', 'ga'), T('b', 'co', ['a'])), aprovado: true }); await v.andar();
  ok(estados(v, i2) === 'falhou,pulada' && v.disco.get(i2).status === 'revisao', 'limite de passos do novelo: falha e conta: ' + estados(v, i2));
  // O plano gastou quase todo o orçamento.
  const u = mundo({ plano: () => ({ valor: tarefas(T('a', 'ga')), tokens: 35000 }) });
  const i3 = u.pede({ orcamento: 50000 }); await u.andar(); u.motor.responder(i3, true); await u.andar();
  ok(u.disco.get(i3).status === 'esperando' && u.disco.get(i3).mutirao.pausa?.motivo === 'orcamento', 'aprovou sem sobrar orçamento: pergunta, não fica rodando para sempre');
  // Repetir depois de o orçamento quase acabar.
  const x = mundo({ ia: () => ({ tokens: 45000, erro: 'defeito' }) });
  const i4 = x.pede({ tarefas: tarefas(T('a', 'ga')), aprovado: true, orcamento: 50000 }); await x.andar();
  ok(x.motor.repetirTarefa(i4, 't1') && (await x.andar(), x.disco.get(i4).mutirao.pausa?.motivo === 'orcamento'), 'repetir sem orçamento: pergunta');
}
/* ---------- 12. Plano que nasceu de conteúdo de fora ---------- */
{
  const w = mundo({ plano: () => ({ valor: tarefas(T('a', 'ga', [], { pedido: 'Troque o texto da nota' }), T('b', 'co')), leuDeFora: true }) });
  const id = w.pede(); await w.andar(); const q = w.disco.get(id).pergunta;
  ok(/leu conteúdo de fora/.test(q.texto) && /Troque o texto da nota/.test(q.detalhe), 'a pessoa vê o pedido de cada tarefa e o aviso: ' + JSON.stringify(q));
  w.reabrir(); w.motor.editarPlano(id, { tarefas: [T('a', 'ga'), T('b', 'co')] }); w.motor.responder(id, true); await w.andar();
  ok(w.log.filter((x) => x.o === 'começou').length === 2 && w.log.filter((x) => x.o === 'começou').every((x) => x.leuDeFora), 'todas as tarefas começam com a trava de fora ligada, mesmo depois de fechar e editar');
}
{ // 0.47.1: quem chamou o mutirão já tinha lido algo de fora. O plano limpo não apaga isso.
  const w = mundo({ plano: () => ({ valor: tarefas(T('a', 'ga'), T('b', 'co')) }) }), id = w.pede({ leuDeFora: true }); await w.andar();
  ok(/leu conteúdo de fora/.test(w.disco.get(id).pergunta.texto), 'chamado por uma conversa que leu de fora, o plano avisa');
  w.motor.responder(id, true); await w.andar(); const c = w.log.filter((x) => x.o === 'começou'); ok(c.length === 2 && c.every((x) => x.leuDeFora), 'e as tarefas começam com a trava ligada');
}
/* ---------- 13. Tentar de novo ---------- */
{
  // O conserto que não dá certo não derruba o que já estava feito; repetir volta só para o conserto.
  const z = mundo({ ia: (t, k) => (t.id === 't1' ? (k === 1 ? { problemas: ['arrumar'] } : k === 2 ? { erro: 'defeito' } : {}) : {}) });
  const i0 = z.pede({ tarefas: tarefas(T('a', 'ga'), T('b', 'co', ['a'])), aprovado: true }); await z.andar();
  ok(estados(z, i0) === 'pronta,pronta' && /Falta arrumar: arrumar O conserto não terminou: defeito/.test(z.disco.get(i0).resposta) && !z.desfeitos.length, 'conserto falhou: entrega e diz o que falta: ' + z.disco.get(i0).resposta);
  ok(z.motor.repetirTarefa(i0, 't1') && !z.motor.repetirTarefa(i0, 't2'), 'só repete o que tem o que arrumar'); await z.andar();
  ok(estados(z, i0) === 'pronta,pronta' && !z.disco.get(i0).mutirao.tarefas[0].ressalvas && z.log.filter((x) => x.o === 'começou').length === 4 && !z.desfeitos.length, 'arrumou só ela: ' + ordem(z));
  // Continuou depois do orçamento, falhou, repetir: sai tudo o que a tarefa deixou, não só o último pedaço.
  const w = mundo({ ia: (t, k) => (k === 1 ? { tokens: 90000 } : k === 2 ? { erro: 'defeito' } : {}) });
  const id = w.pede({ tarefas: tarefas(T('a', 'ga')), aprovado: true, orcamento: 60000 }); await w.andar(); w.motor.responder(id, true); await w.andar();
  const antes = [...w.disco.get(id).mutirao.tarefas[0].trabalhos];
  ok(estados(w, id) === 'falhou' && antes.length === 2, 'continuação falhou: ' + estados(w, id) + antes);
  w.motor.repetirTarefa(id, 't1'); await w.andar();
  ok(estados(w, id) === 'pronta' && w.desfeitos.join() === [...antes].reverse().join(), 'repetir limpa todas as vezes, da mais nova para a mais velha: ' + w.desfeitos + ' / ' + antes);
  ok(!/n-t1/.test(w.log.filter((x) => x.o === 'começou').at(-1).contexto), 'e não fala de elementos que já saíram');
  // Com o Fiscal conferindo, espera ele acabar.
  const v = mundo({ ia: (t) => (t.id === 't2' ? { erro: 'defeito' } : {}) });
  const i2 = v.pede({ tarefas: tarefas(T('a', 'ga'), T('b', 'co')), aprovado: true, fiscal: 'fi' });
  await v.andar(() => v.disco.get(i2).mutirao.fase === 'conferindo');
  ok(v.motor.repetirTarefa(i2, 't2') === false, 'no meio da conferência não dá para repetir'); await v.andar();
  ok(v.disco.get(i2).mutirao.fase === 'fim' && v.disco.get(i2).usados.tokens === v.gasto && v.disco.get(i2).parecer?.ok, 'a conferência termina inteira');
  // Parou tudo: dá para repetir uma que nem começou, com o que ela precisa e o que depende dela.
  const u = mundo({ ia: () => ({ ms: 5000 }) });
  const i3 = u.pede({ tarefas: tarefas(T('a', 'ga'), T('b', 'co', ['a']), T('c', 'de', ['b']), T('d', 'de'), T('e', 'ga', ['b', 'd'])), aprovado: true });
  await u.andar(() => u.vivos.size === 2); u.motor.parar(i3); await u.andar();
  ok(estados(u, i3) === 'falhou,pulada,pulada,falhou,pulada', 'parou: ' + estados(u, i3));
  ok(u.motor.repetirTarefa(i3, 't3'), 'repetir a última'); await u.andar();
  ok(estados(u, i3) === 'pronta,pronta,pronta,falhou,pulada' && u.disco.get(i3).mutirao.fase === 'fim', 'volta com o que ela precisa; o que depende de outra falha fica: ' + estados(u, i3));
}
{
  // Parou com uma na fila que não dependia de ninguém: dá para repetir só ela.
  const w = mundo({ vagas: 1, ia: () => ({ ms: 5000 }) });
  const id = w.pede({ tarefas: tarefas(T('a', 'ga'), T('b', 'co')), aprovado: true });
  await w.andar(() => w.vivos.size === 1); w.motor.parar(id); await w.andar();
  ok(estados(w, id) === 'falhou,pulada' && w.motor.repetirTarefa(id, 't2'), 'parou com uma na fila'); await w.andar();
  ok(estados(w, id) === 'falhou,pronta', 'a que nem tinha começado roda: ' + estados(w, id));
}
/* ---------- 14. Pausar por cima da espera da assinatura ---------- */
{
  const w = mundo({ ia: (t, k) => (k === 1 ? { erro: 'usage limit reached', volta: 2_000_000 } : {}) });
  const id = w.pede({ tarefas: tarefas(T('a', 'ga')), aprovado: true });
  await w.andar(() => w.disco.get(id).mutirao.pausa); w.motor.pausar(id); await w.andar();
  ok(w.disco.get(id).mutirao.pausa?.motivo === 'voce' && w.disco.get(id).status === 'esperando', 'quem pausou foi a pessoa: não volta sozinho na hora da assinatura');
  w.motor.responder(id, true); await w.andar(); ok(estados(w, id) === 'pronta', 'e volta quando ela diz');
}

/* ---------- 15. Plano jogado fora não começa sem aprovação ---------- */
{
  const w = mundo({ plano: () => ({ valor: tarefas(T('a', 'ga'), T('b', 'co', ['a'])), tokens: 700 }) });
  const id = w.pede(); await w.andar();
  const primeira = w.disco.get(id).pergunta.em;
  w.motor.responder(id, false); await w.andar();
  ok(w.disco.get(id).status === 'parado' && !w.log.length, 'jogou fora: ' + w.disco.get(id).status);
  ok(w.motor.repetirTarefa(id, 't1'), 'dá para voltar atrás'); await w.andar();
  let t = w.disco.get(id);
  ok(!w.log.length && w.gasto === 700, 'nada rodou nem gastou sem o sim: ' + ordem(w));
  ok(t.status === 'esperando' && t.pergunta?.ferramenta === 'aprovar_plano' && t.mutirao.fase === 'aprovar' && /voltou/.test(t.passos.at(-1).texto), 'o plano volta para a pessoa ver: ' + JSON.stringify([t.status, t.mutirao.fase, t.passos.at(-1)?.texto]));
  ok(t.pergunta.em > primeira, 'é outra pergunta: um clique dado na primeira não vale nela');
  w.motor.responder(id, true); await w.andar();
  ok(estados(w, id) === 'pronta,pronta' && w.disco.get(id).status === 'revisao', 'com o sim, roda inteiro: ' + estados(w, id));
}
/* ---------- 16. Continuar depois do orçamento: sempre o combinado, e a pergunta diz quanto ---------- */
{
  const w = mundo({ ia: () => ({ tokens: 45000 }) });
  const id = w.pede({ tarefas: tarefas(...Array.from({ length: 8 }, (_, i) => T('x' + i, 'ga'))), aprovado: true, orcamento: 60000 });
  const livres = [], perguntas = [];
  for (let i = 0; i < 6; i++) {
    await w.andar();
    const t = w.disco.get(id);
    if (t.mutirao.pausa?.motivo !== 'orcamento') break;
    perguntas.push(t.pergunta.texto);
    w.motor.responder(id, true);
    const m = w.disco.get(id).mutirao; livres.push(m.orcamento - t.mutirao.usados);
  }
  ok(livres.length === 6 && livres.every((x) => x === 60000), 'seis vezes, o mesmo tanto: ' + livres);
  ok(perguntas.every((x) => /60 mil tokens/.test(x)), 'e o número estava na pergunta: ' + perguntas[0]);

  const g = mundo({ novelos: equipe.map((x) => ({ ...x, maxTokens: 10_000_000 })), ia: () => ({ tokens: 9_990_000 }) });
  const i2 = g.pede({ tarefas: tarefas(T('a', 'ga'), T('b', 'ga')), aprovado: true, orcamento: 10_000_000 }); await g.andar();
  ok(g.disco.get(i2).mutirao.pausa?.motivo === 'orcamento' && g.disco.get(i2).pergunta.ferramenta === 'encerrar', 'no máximo de gasto só dá para encerrar: ' + JSON.stringify(g.disco.get(i2).pergunta));
  g.motor.responder(i2, true); await g.andar();
  ok(g.disco.get(i2).mutirao.fase === 'fim' && g.disco.get(i2).status === 'revisao' && estados(g, i2) === 'pronta,pulada', 'e o sim encerra com o que ficou pronto: ' + g.disco.get(i2).status);
}
/* ---------- 17. Cada pergunta é uma ---------- */
{
  const w = mundo({ plano: () => ({ valor: tarefas(T('a', 'ga'), T('b', 'co')) }), ia: (t, k) => (k === 1 ? { erro: 'Nenhuma IA conectada.' } : {}) });
  const id = w.pede(); await w.andar();
  const a = w.disco.get(id).pergunta;
  ok(w.motor.editarPlano(id, { tarefas: [T('a', 'ga', [], { pedido: 'Outro pedido' }), T('b', 'co')] }).ok && w.disco.get(id).pergunta.em === a.em && /Outro pedido/.test(w.disco.get(id).pergunta.detalhe), 'a mesma pergunta continua a mesma, com o plano novo');
  const avisos = w.avisos.length;
  w.motor.responder(id, true); await w.andar();
  const b = w.disco.get(id).pergunta;
  ok(b.ferramenta === 'continuar' && b.em > a.em && w.avisos.length === avisos + 1, 'outra pergunta, outra identidade, um aviso só: ' + JSON.stringify([a.em, b.em]));
  w.motor.responder(id, true); await w.andar(() => w.disco.get(id).status === 'esperando');
  ok(w.disco.get(id).status !== 'esperando' || w.disco.get(id).pergunta.em > b.em, 'a mesma frase de novo é outra pergunta');
}

/* ---------- 18. Por sorteio: 400 mutirões com falhas, limites, conserto, quedas do app e pausas ---------- */
let semente = 11; const sorte = (k) => { semente = (semente * 1103515245 + 12345) % 2147483648; return Math.floor(semente / 65536) % k; };
const maus = []; let quedas = 0, tentou = 0;
for (let k = 0; k < 400; k++) {
  const qtd = 1 + sorte(8);
  const ts = tarefas(...Array.from({ length: qtd }, (_, i) => T('x' + i, ['ga', 'co', 'de'][sorte(3)], Array.from({ length: i }, (_, j) => 'x' + j).filter(() => sorte(4) === 0))));
  const w = mundo({
    vagas: 1 + sorte(3),
    ia: () => { const d = sorte(20), base = { ms: 100 + sorte(9000), tokens: 500 + sorte(30000) }; return d === 0 ? { ...base, erro: 'fetch failed' } : d === 1 ? { ...base, erro: 'usage limit', volta: w.t + 100000 } : d === 2 ? { ...base, erro: 'defeito' } : d === 3 ? { ...base, problemas: ['arrumar'] } : d === 4 ? { ...base, erro: 'Nenhuma IA conectada.' } : base; },
    fiscal: () => (sorte(3) ? { valor: { ok: true, texto: 'ok', ajustes: [] }, tokens: 100 } : { valor: { ok: false, texto: 'x', ajustes: [{ tarefa: 't1', motivo: 'y' }] }, tokens: 100 }),
  });
  const id = w.pede({ tarefas: ts, aprovado: true, fiscal: sorte(2) ? 'fi' : undefined, orcamento: 80000 + sorte(400000) });
  for (let volta = 0; volta < 200 && w.disco.get(id).mutirao.fase !== 'fim'; volta++) {
    const alvo = w.log.length + 1 + sorte(6);
    await w.andar(() => w.log.length >= alvo);
    const t = w.disco.get(id);
    if (t.mutirao.fase === 'fim') break;
    const o = sorte(7);
    if (o === 0) { w.reabrir(); quedas++; } else if (o === 1) w.motor.pausar(id); else if (o === 2) w.motor.repetirTarefa(id, 't' + (1 + sorte(qtd)));
    const t2 = w.disco.get(id);
    if (t2.status === 'esperando') w.motor.responder(id, true);
    if (w.disco.get(id).usados.tokens > w.disco.get(id).mutirao.orcamento) w.erros.push('passou do orçamento');
  }
  await w.andar();
  // Depois da entrega: às vezes a pessoa repete o que não deu certo, ou para tudo e repete.
  for (let r = sorte(4); r > 0; r--) {
    const t = w.disco.get(id), alvo = t.mutirao.tarefas.find((x) => x.estado === 'falhou' || x.estado === 'pulada');
    if (!alvo || !w.motor.repetirTarefa(id, alvo.id)) break;
    if (sorte(3) === 0) { await w.andar(() => w.vivos.size > 0); w.motor.parar(id); }
    for (let i = 0; i < 60; i++) { await w.andar(); if (w.disco.get(id).mutirao.fase === 'fim') break; if (w.disco.get(id).status !== 'esperando' || !w.disco.get(id).pergunta) { w.erros.push('parado sem dizer nada'); break; } w.motor.responder(id, true); }
  }
  const t = w.disco.get(id), m = t.mutirao;
  tentou += w.log.length;
  if (m.fase !== 'fim') w.erros.push('não chegou ao fim: ' + m.fase + ' ' + JSON.stringify(m.pausa));
  if (w.vivos.size) w.erros.push('sobrou IA rodando');
  if (m.usados !== w.gasto) w.erros.push(`gasto não bate: ${m.usados} / ${w.gasto}`);
  for (const x of m.tarefas) {
    if (!['pronta', 'falhou', 'pulada'].includes(x.estado)) w.erros.push(x.id + ' ficou ' + x.estado);
    if (x.estado === 'pronta' && x.depende.some((d) => m.tarefas.find((y) => y.id === d).estado !== 'pronta')) w.erros.push(x.id + ' pronta com dependência que falhou');
    if (x.estado === 'pulada' && !/^Você parou/.test(x.motivo) && !x.depende.some((d) => m.tarefas.find((y) => y.id === d).estado !== 'pronta')) w.erros.push(x.id + ' pulada sem motivo');
  }
  if (w.erros.length) maus.push(`#${k}: ${[...new Set(w.erros)].slice(0, 3).join(' | ')}`);
}
ok(!maus.length, `${maus.length} de 400 mutirões quebraram uma promessa:\n    ${maus.slice(0, 6).join('\n    ')}`);
console.log(`  (sorteio: ${tentou / 2 | 0} tarefas rodadas, ${quedas} quedas do app)`);

console.log(ruim ? `\n${ruim} de ${n} falharam` : `\n${n} verificações ok`);
process.exit(ruim ? 1 : 0);
