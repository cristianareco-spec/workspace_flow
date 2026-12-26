/**
 * Conserto automático (0.45): o agente termina, o trama confere, e o que falhou por causa do trabalho volta para ele.
 *
 * - Nada roda sem a licença da pessoa (conserto-licenca.cjs): uma pergunta protegida, com tudo o que os comandos fazem à
 *   vista. Se o que eles fazem muda, ela vê de novo antes.
 * - Só volta para o agente o que o trabalho dele quebrou: o que falhou roda também na versão de onde ele saiu, com as
 *   bibliotecas do projeto. Sem uma resposta certa de lá, o trama diz que não deu para saber, e não culpa ninguém.
 * - No máximo 3 vezes. A mesma falha duas vezes seguidas, ou um agente que não mudou nada, também param.
 * - Quem fala antes é a pessoa: um recado dela, um texto pela metade no terminal, uma pergunta do agente ou um pedido aberto
 *   param a volta.
 * - Nada entra no projeto daqui. Quem junta continua sendo a pessoa.
 *
 * As regras puras ficam em conserto-regras.cjs, e a pasta onde os comandos rodam, em conserto-sala.cjs. Aqui ficam só
 * fatos: a tela escreve as frases (src/data/conserto.ts).
 */
const fs = require('./disco.cjs');
const path = require('node:path');
const crypto = require('node:crypto');
const R = require('./conserto-regras.cjs');
const { criarLicencas } = require('./conserto-licenca.cjs');
const { Cancelada, segue } = require('./conserto-sala.cjs');

const DE = 3, JUNTAS = 2, PRAZO = 10 * 60_000, CALMA = 900, NA_TELA = 12, MAX_BASES = 16;
/** Um teste mais rápido que isto roda de novo antes de o trama culpar alguém. */
const LIGEIRO = 60_000, DO_NPM = /^(?:npm|pnpm|yarn|bun) /, DELE = /^(?:programa|instalar)$/; // o que falta pode ser do trabalho dele
const CURSO = /^(?:fila|preparando|rodando)$/, RESULTADO = /^(?:passou|antes|duvida|falhou|desistiu)$/, TESTA = /^(?:teste|geral)$/;
/** O agente está no meio da vez. */
const NA_VEZ = /^(?:abrindo|trabalhando|conferindo|permissao|pergunta)$/;
/** Por que a falha parou na pessoa. Assim que ela age, isto já não vale. */
const COM_ELA = /^(?:pergunta|fechado|naoFoi|digitando|noTerminal|meio)$/;
const ENVS = ['.env', '.env.local', '.env.test', '.env.test.local', '.env.development', '.env.development.local'];
const resumo = (x) => crypto.createHash('sha256').update(x).digest('hex').slice(0, 16);
/** Os tipos e o lint não abrem o sistema: a falta de um .env não muda o que eles dizem. */
const SEM_ENV = /^(?:tipos|lint)$/, semDisco = (e) => e?.code === 'ENOSPC' || /ENOSPC|no space left/i.test(String(e?.message));
const parou = (e) => (semDisco(e) ? { estado: 'ambiente', motivo: 'disco', alvo: '' } : { estado: 'parou', texto: String(e?.message ?? e).slice(0, 400) });
/** O agente não está consertando: a falha fica com a pessoa. `novo`: por que parou nela. */
const comEla = ({ mandou: _m, motivo, texto, ...c }, novo) => ({ ...c, ...(novo ? { motivo: novo } : COM_ELA.test(motivo) ? {} : { ...(motivo ? { motivo } : {}), ...(texto ? { texto } : {}) }) });
/** O app fechou no meio: a conferência não segue sozinha, e quem estava consertando também parou. */
function aoAbrir(t) {
  const c = t.confere; if (!c) return t;
  if (CURSO.test(c.estado)) return { ...t, confere: { ...c, estado: 'parou', motivo: 'fechou' } };
  return c.mandou ? { ...t, confere: comEla(c, 'meio') } : t;
}

/**
 * `F`: o que a Frota empresta (electron/frota.cjs). `salas`: electron/conserto-sala.cjs. `licenciar(p)`: a pergunta que só a
 * pessoa responde. `folga`: quanto tempo a sala espera antes de sair, quando o projeto não tem mais trabalho aberto.
 */
function criarConserto({ DATA, F, salas, licenciar, prazo = PRAZO, folga = 10 * 60_000, agora = Date.now }) {
  const L = criarLicencas({ ARQ: path.join(DATA, 'frota-conserto.json'), F, licenciar });
  const correndo = new Map(); // tarefa -> a conferência que vale para ela
  const andando = new Set(); // as que estão usando uma sala, também as canceladas que ainda estão fechando
  const aMao = new Set(); // projetos conferidos por um clique, com o automático desligado
  let fechando = false;
  const ligadoEm = (t) => !!L.de(F.raizDe(t))?.ligado;
  /** A falha volta para as mãos da pessoa. */
  const soltar = (t, motivo) => { if (t.confere?.mandou) F.por(t.id, { ...t, confere: comEla(t.confere, motivo) }); };

  /** Liga ou desliga num projeto. `cmds`: os comandos que a pessoa escolheu; sem isso, os que o trama achou. */
  async function ligar(raiz, sim, cmds) {
    const p = await F.lugar(raiz); if (!p) throw new Error('Este projeto ainda não tem histórico de versões.');
    if (sim) { await L.ligar(p, cmds); return L.situacao(p.raiz); }
    L.desligar(p.raiz);
    for (const x of [...correndo.values()]) if (F.mesma(x.raiz, p.raiz) && !x.mao) cancelar(x.id);
    // o conserto que já estava no meio termina, mas ninguém confere depois: a tela não pode prometer isso. O que ela pediu com um clique segue
    for (const t of F.todas()) if (!t.volta?.mao && F.mesma(F.raizDe(t), p.raiz)) soltar(t);
    aMao.delete(p.topo); void arrumar(); return L.situacao(p.raiz);
  }

  /* ---------- a fila ---------- */
  const vale = (x) => !x.cancelado && correndo.get(x.id) === x;
  /** Põe na tarefa o que a conferência está fazendo, ou como acabou. */
  function dizer(x, c) {
    const t = F.ler(x.id); if (!vale(x) || !t || t.juntada) return;
    F.por(x.id, { ...t, confere: { vez: t.volta?.vez ?? 0, de: DE, quem: t.agente, retrato: x.foto?.retrato ?? '', passos: x.passos ?? [], em: agora(), ...c } });
  }
  /** Acabou. `fala`: o que a conversa da tarefa conta. `mais`: o que muda na conta das voltas. */
  function acabar(x, c, fala, mais = {}) {
    if (!vale(x)) return;
    dizer(x, c); correndo.delete(x.id); const t = F.ler(x.id); if (!t) return;
    const disse = `${c.estado}|${c.motivo ?? ''}|${x.foto?.arvore ?? ''}`, { mao: _m, ...v } = t.volta ?? {};
    F.por(x.id, { ...t, volta: { ...v, ...(x.foto ? { vista: x.foto.arvore, libs: x.libs } : {}), disse, ...mais } });
    if (fala && v.disse !== disse) F.falar(x.id, { de: 'trama', quem: t.agente, vez: t.confere?.vez ?? 0, ...fala });
  }
  /** Volta ao que a tela mostrava antes desta conferência. */
  const devolverAntes = (x) => { const t = F.ler(x.id); if (!t) return; const { confere: _c, ...r } = t; F.por(x.id, x.antes ? { ...r, confere: x.antes } : r); };
  /** Para o que está rodando para esta tarefa. O resultado de antes só volta se nada mudou ainda. */
  function cancelar(id) {
    const x = correndo.get(id); if (!x) return;
    clearTimeout(x.calma); x.cancelado = true; correndo.delete(id); x.parar?.();
    if (CURSO.test(F.ler(id)?.confere?.estado)) devolverAntes(x.foto ? { id } : x);
  }
  /** Uma conferência nova para esta tarefa. A tela já sabe: entre o fim da vez e o resultado, ninguém diz "pronto". */
  function abrir(id, mais) {
    const outra = correndo.get(id), antes = outra ? outra.antes : F.ler(id).confere; cancelar(id);
    const t = F.ler(id), x = { id, root: t.root, raiz: F.raizDe(t), antes: antes?.mandou ? comEla(antes, 'meio') : antes, cancelado: false, parar: null, ...mais }; correndo.set(id, x); dizer(x, { estado: 'fila' }); return x;
  }
  /** A pessoa agiu nesta tarefa: a conta das voltas começa de novo. O que ele mudou para passar continua à vista. */
  function pessoa(id) {
    cancelar(id); const t = F.ler(id); if (!t || (!t.volta && !t.confere)) return;
    const { vista, libs, disse, falha, primeira } = t.volta ?? {};
    F.por(id, { ...t, ...(t.confere ? { confere: comEla(t.confere) } : {}), volta: { vista, libs, disse, falha, primeira } });
  }
  function andar() {
    for (const x of [...correndo.values()].filter((y) => y.foto && !y.anda)) {
      if (andando.size >= JUNTAS) return;
      if ([...andando].some((y) => F.mesma(y.root, x.root))) continue; // uma por vez em cada projeto: a sala é uma só
      x.anda = true; andando.add(x);
      void conferirJa(x).catch((e) => { if (!(e instanceof Cancelada)) acabar(x, parou(e)); })
        .finally(() => { andando.delete(x); andar(); });
    }
  }
  /** Tira a foto do trabalho e entra na fila. Sem nada de novo desde o último resultado, ele continua valendo. */
  async function comecar(x) {
    const { id } = x;
    try { x.foto = await F.foto(id); const t = F.ler(id); if (t) x.libs = salas.bibliotecas(t.root, t.copia, t.prefixo || ''); } catch (e) { acabar(x, parou(e)); return; }
    const t = F.ler(id); if (!vale(x) || !t) return;
    // ele desfez tudo o que tinha feito: não há trabalho para conferir, e a falha de antes foi embora com ele
    if (!x.foto.mudou) { correndo.delete(id); const { confere: _c, volta: _v, ...r } = t; F.por(id, r); return; }
    if (!x.mao && !x.repetiu && t.volta?.vista === x.foto.arvore && t.volta.libs === x.libs && /^(?:passou|antes|duvida|desistiu)$/.test(x.antes?.estado)) { correndo.delete(id); devolverAntes(x); return; }
    if (x.mao) aMao.add(x.root);
    dizer(x, { estado: 'fila' }); andar();
  }
  const serve = (t) => !!t && !t.juntada && t.atividade === 'parado' && !t.interrompida && !F.esperando(t);
  /** Chegou um aviso do agente. Terminou a vez: confere. Começou outra: a conferência em curso não vale mais. */
  function sinal(id, ev) {
    if (fechando) return; const t = F.ler(id); if (!t) return;
    if (NA_VEZ.test(t.atividade)) { cancelar(id); return; }
    // o limite do plano, o Esc da pessoa ou o programa que fechou: ele parou no meio do conserto. Uma conferência em curso não precisa dele
    if (t.atividade !== 'parado' || t.interrompida) { if (/^(?:StopFailure|Interrompido|SessionEnd|fechou)$/.test(ev)) soltar(t, 'meio'); return; }
    if (ev !== 'Stop' || t.juntada) return;
    if (!ligadoEm(t) && !t.volta?.mao) { soltar(t); return; }
    // um recado da pessoa que já estava na fila sai neste instante: ele vem antes
    const x = abrir(id);
    x.calma = setTimeout(() => { if (!vale(x)) return; if (serve(F.ler(id))) void comecar(x); else cancelar(id); }, CALMA);
  }
  /** O agente leu o recado depois do prazo: ele está consertando, sim. */
  function chegou(id) {
    const t = F.ler(id); if (t?.confere?.motivo !== 'naoFoi') return;
    const { motivo: _m, texto: _x, ...c } = t.confere; F.por(id, { ...t, confere: { ...c, mandou: true } });
  }

  /* ---------- uma conferência ---------- */
  const passo = (x, i, p) => { x.passos = x.passos.map((y, k) => (k === i ? { ...y, ...p } : y)); };
  const soPasso = (x, i, p) => { x.passos = x.passos.map((y, k) => (k === i ? { cmd: y.cmd, tipo: y.tipo, ...p } : y)); };
  /** Falta na sala um .env que o projeto tem? Só olha se o arquivo existe: ele nunca é aberto. */
  const faltaEnv = (root, sala, prefixo) => [...new Set([prefixo, ''])].some((d) => ENVS.some((n) => fs.existsSync(path.join(root, d, n)) && !fs.existsSync(path.join(sala, d, n))));
  async function conferirJa(x) {
    const { id, foto } = x, t = F.ler(id), prefixo = t.prefixo || '', l = L.de(x.raiz);
    dizer(x, { estado: 'preparando' });
    const o = await L.olhar(t.root, foto.arvore, prefixo), b = await L.olhar(t.root, foto.base, prefixo), rodam = L.padrao(l, o), falta = L.falta(l, o, b); segue(x);
    if (!rodam.length) { acabar(x, { estado: 'nada' }); return; }
    if (falta) { acabar(x, { estado: 'licenca', motivo: falta.motivo, ...(falta.quem ? { por: falta.quem } : {}) }); return; }
    x.passos = rodam.map(({ cmd, tipo }) => ({ cmd, tipo, estado: 'espera' })); dizer(x, { estado: 'preparando' });

    const s = await salas.abrir(t.root, t.copia); segue(x);
    let visto = 0; const andou = (n) => { if (agora() - visto > 500) { visto = agora(); dizer(x, { estado: 'preparando', copiados: n }); } };
    const pastas = [...new Set([s.dir, t.copia, t.root].flatMap((d) => [d, F.real(d)]).flatMap((d) => [path.join(d, prefixo), d]))].sort((p, q) => q.length - p.length);
    Object.assign(x, {
      s, b, prefixo, falhas: [], la: new Map(L.quais(l, b).map((p) => [p.id, p])), na: null,
      /** Põe na sala este trabalho, ou a versão de antes dele, cada um com as suas bibliotecas. */
      por: async (antes) => {
        if (x.na === antes) return x.libsDaSala; x.na = null;
        await salas.encher(s, antes ? foto.base : foto.arvore, foto.commit, x, antes ? foto.arvore : undefined);
        x.libsDaSala = await salas.emprestar(s, { antes, prefixo, base: foto.base }, x, x.falhas.length ? undefined : andou); segue(x); x.na = antes; return x.libsDaSala;
      },
      roda: async (p, antes = false) => { const r = await salas.rodar(s, p.cmd, { prefixo, prazo, x, teste: TESTA.test(p.tipo), antes }); segue(x); return r; },
      ler: (p, r) => R.lerFalha(r.saida, { codigo: r.codigo, pastas, cortada: r.cortada, encadeado: p.encadeado }),
    });
    if ((await x.por(false)).falta && rodam.some((p) => DO_NPM.test(p.cmd))) { acabar(x, { estado: 'ambiente', motivo: 'instalar', alvo: '' }); return; }
    x.env = faltaEnv(t.root, s.dir, prefixo); // com este trabalho na sala

    for (const [i, p] of rodam.entries()) {
      if (p.tipo === 'build' && x.falhas.length) {
        // com outra falha nova, montar não diz nada. Se as outras já existiam, a montagem pode ser justo o que quebrou agora
        await comparar(x); if (x.falhas.some((f) => f.novos.length)) { passo(x, i, { estado: 'pulou' }); continue; }
        await x.por(false);
      }
      passo(x, i, { estado: 'rodando', desde: agora() }); dizer(x, { estado: 'rodando' });
      const r = await x.roda(p);
      if (!r.codigo && !r.demorou) { passo(x, i, { estado: 'passou', ms: r.ms }); continue; }
      const lida = r.demorou ? null : x.ler(p, r);
      if (r.demorou) { passo(x, i, { estado: 'demorou', ms: r.ms }); x.demorou = p.cmd; }
      else { passo(x, i, { estado: 'falhou', ms: r.ms, codigo: r.codigo, resumo: lida.resumo, fim: lida.fim }); x.falhas.push({ i, p, ms: r.ms, codigo: r.codigo, lida, novos: [], velhos: [] }); }
      // sem espaço no disco, ou depois de um comando que não termina, os outros não rodam. O que já falhou ainda conta
      if (r.demorou || lida.ambiente?.id === 'disco') { x.passos = x.passos.map((y) => (y.estado === 'espera' ? { ...y, estado: 'pulou', motivo: 'parou' } : y)); break; }
    }
    await comparar(x); await confirmar(x); await avaliar(x);
  }
  /** O que a tela mostra de um comando que falhou. */
  function mostrar(x, f) {
    const textos = (l) => l.slice(0, NA_TELA).map((y) => y.texto), { novos, velhos, lida } = f, base = { ms: f.ms, codigo: f.codigo, resumo: f.resumo ?? lida.resumo, fim: lida.fim, ...(f.instavel ? { instavel: true } : {}) };
    if (f.ambiente) { soPasso(x, f.i, { ...base, estado: 'naodeu', motivo: f.ambiente.id, alvo: f.ambiente.alvo }); return; }
    const como = novos.length ? { estado: 'falhou', pacotes: f.pacotes ?? lida.pacotes, modulos: lida.modulos } : f.duvida ? { estado: 'duvida', motivo: f.duvida, ...(f.duvida === 'semResposta' ? { vistas: textos(lida.itens), nVistas: lida.itens.length } : {}) } : { estado: 'antes' };
    soPasso(x, f.i, { ...base, ...como, novos: textos(novos), nNovos: novos.length, velhos: textos(velhos), nVelhos: velhos.length });
  }
  /** O que é novo numa falha, e se dá para confiar nisso. */
  function separar(x, f) {
    const c = R.comparar(f.lida, f.antes); f.novos = c.novos; f.velhos = c.velhos;
    // o que falha dos dois lados pode ser só a falta do .env, e a falta esconde o que quebrou
    f.duvida = !c.novos.length && c.velhos.length && x.env && !SEM_ENV.test(f.p.tipo) ? 'env' : c.duvida;
  }
  /**
   * O que falhou aqui roda também na versão de onde o agente saiu, com as bibliotecas do projeto: o que já falhava lá não é
   * culpa dele. `f.antes`: null = lá passava, ou o comando nem existia; { semResposta } = não deu para saber. `falta`: o que
   * faltava lá também.
   */
  async function comparar(x) {
    const { s, foto, prefixo } = x, novas = x.falhas.filter((f) => !f.vista), rodam = []; if (!novas.length) return;
    const lib = await salas.digital(s, foto.base, prefixo), nomes = (await F.git(x.root, ['diff', '--no-ext-diff', '--name-only', '-z', foto.base, foto.arvore])).out, chave = (la) => resumo([foto.base, prefixo, la.cmd, lib, nomes].join('\n')); segue(x);
    for (const f of novas) {
      f.vista = true; const aqui = f.lida.ambiente?.id, la = x.la.get(f.p.id);
      if (aqui && !DELE.test(aqui)) continue; // a porta ou a memória: a outra versão não explica nada
      if (!x.b.passos.some((p) => p.id === f.p.id)) { f.antes = null; continue; }
      if (!la) { f.antes = { semResposta: true }; continue; } // a pessoa não permitiu o que ele fazia lá
      const ja = !x.mao && s.ficha.bases.find((b) => b.chave === chave(la) && Math.abs(agora() - b.em) < 10 * 60_000); if (ja) f.antes = ja.ok ? null : ja; else rodam.push([f, la]);
    }
    if (rodam.length) {
      dizer(x, { estado: 'rodando', antes: true });
      const { falta } = await x.por(true);
      for (const [f, la] of rodam) {
        f.antes = { semResposta: true }; if (falta && DO_NPM.test(la.cmd)) continue; // sem as bibliotecas do projeto, lá nada roda
        const r = await x.roda(la, true), lida = r.codigo && !r.demorou ? x.ler(la, r) : null;
        if (r.demorou || lida?.ambiente) { f.antes.falta = lida?.ambiente; continue; } // não vale como "já falhava", nem como "passava"
        f.antes = lida ? R.resumir(lida) : null; if (!f.antes?.semResposta) s.ficha.bases = [...s.ficha.bases.filter((b) => b.chave !== chave(la)), { chave: chave(la), em: agora(), ...(f.antes ?? { ok: true }) }].slice(-MAX_BASES);
      }
      salas.gravar(s);
    }
    for (const f of novas) {
      const aqui = f.lida.ambiente, la = f.antes?.falta;
      if (DELE.test(aqui?.id) && (!f.antes?.semResposta || (aqui.id === 'programa' && la?.id === 'programa' && la.alvo !== aqui.alvo))) {
        // lá o comando rodava, nem existia, ou pedia outro programa: o que falta é deste trabalho, e quem resolve é o agente
        const texto = aqui.id === 'instalar' ? `${R.FALTA_BAIXAR}${aqui.alvo ? `: ${aqui.alvo}` : ' que este comando usa'}.` : aqui.alvo ? `Falta o programa ${aqui.alvo}, que este comando usa.` : 'Falta um programa que este comando usa.';
        Object.assign(f, { novos: [{ chave: `${aqui.id}|${aqui.alvo}`, texto, vezes: 1 }], resumo: texto.slice(0, -1), pacotes: aqui.id === 'programa' && aqui.alvo && /^(?:npm|pnpm|yarn|bun) /.test(f.p.cmd) ? [aqui.alvo] : [] });
      } else if (aqui) f.ambiente = aqui;
      else separar(x, f);
      mostrar(x, f);
    }
  }
  /**
   * Um teste pode falhar só às vezes. Antes de culpar alguém, o que falhou de novo roda mais uma vez, se for rápido: aqui
   * custa segundos, e mandar um engano custaria uma volta inteira do agente. Fica só o que falha nas duas vezes.
   */
  async function confirmar(x) {
    const quais = x.repetiu || x.demorou ? [] : x.falhas.filter((f) => f.novos.length && !f.lida.ambiente && TESTA.test(f.p.tipo) && f.ms < LIGEIRO); if (!quais.length) return;
    x.na = null; await x.por(false); // limpa: a primeira rodada pode ter criado o que faltava
    for (const f of quais) {
      f.duas = true; passo(x, f.i, { estado: 'rodando', desde: agora() }); dizer(x, { estado: 'rodando', denovo: true });
      const r = await x.roda(f.p), lida = r.codigo && !r.demorou ? x.ler(f.p, r) : null;
      if (!r.codigo && !r.demorou) { x.instavel = true; x.falhas = x.falhas.filter((y) => y !== f); soPasso(x, f.i, { estado: 'passou', ms: r.ms, instavel: true }); continue; }
      if (lida && !lida.ambiente) {
        const era = f.novos; f.lida = lida; f.codigo = r.codigo; separar(x, f);
        if (!f.novos.length) x.instavel = f.instavel = true; else { const nas2 = f.novos.filter((n) => era.some((y) => y.chave === n.chave)); if (nas2.length) f.novos = nas2; }
      }
      mostrar(x, f);
    }
  }
  /** O que fazer com o resultado. */
  async function avaliar(x) {
    const { id, foto, falhas } = x, t = F.ler(id), v = t.volta ?? {}, com = falhas.filter((f) => f.novos.length), novos = com.flatMap((f) => f.novos), velhos = falhas.flatMap((f) => f.velhos), texto = com.map((f) => f.resumo ?? f.lida.resumo).join('. ');
    const ligado = !!L.de(x.raiz)?.ligado, mudou = foto.arvore !== v.arvore || x.libs !== v.comLibs, env = x.env && falhas.some((f) => !SEM_ENV.test(f.p.tipo)) ? { env: true } : {};
    const duvida = ['env', 'semResposta', 'antes'].find((d) => falhas.some((f) => f.duvida === d && !f.novos.length)), fora = x.demorou ? { id: 'demorou', alvo: x.demorou } : ['disco', 'instalar', 'programa', 'memoria', 'porta'].map((a) => falhas.find((f) => f.ambiente?.id === a)?.ambiente).find(Boolean);
    const certeza = x.repetiu || com.every((f) => f.duas || !TESTA.test(f.p.tipo)); // já rodou duas vezes, ou é um comando que não falha só às vezes
    const d = R.decidir({ novos, velhos, ambiente: fora, duvida, vez: v.vez ?? 0, de: DE, ultima: v.ultima, mudou, repetiu: certeza, iguais: v.iguais ?? 0, sozinho: ligado && F.aberta(id) && serve(t), perguntou: R.perguntou(t.resposta) });
    if (/^(?:passou|antes|duvida)$/.test(d.faz)) {
      const atalhos = await atalhosDe(t, foto.base, foto.arvore, v.primeira); segue(x);
      const instavel = x.instavel || ((v.vez ?? 0) > 0 && !mudou && d.faz !== 'duvida'), motivo = d.motivo ? { motivo: d.motivo } : {};
      // passou sem atalho: o que ele mudar daqui em diante é pedido novo. Com atalho, o aviso fica até o arquivo voltar a ser o do projeto
      acabar(x, { estado: d.faz, ...motivo, ...(atalhos.length ? { atalhos } : {}), ...(instavel ? { instavel: true } : {}), ...env }, { oque: { passou: 'conferiu', antes: 'antes', duvida: 'duvida' }[d.faz], ...(instavel ? { motivo: 'instavel' } : motivo), texto: '' }, atalhos.length || d.faz === 'duvida' ? {} : { primeira: undefined }); return;
    }
    if (d.faz === 'repete') { void comecar(abrir(id, { repetiu: true, mao: x.mao })); return; } // ele não mudou nada: pode ser um teste que falha às vezes
    if (!novos.length) { acabar(x, fora.id === 'demorou' ? { estado: 'demorou', alvo: fora.alvo } : { estado: 'ambiente', motivo: fora.id, alvo: fora.alvo }); return; } // o problema é deste computador
    const volta = { ...v, falha: R.assinatura(novos), primeira: v.primeira ?? foto.arvore };
    const para = (estado, motivo) => { F.por(id, { ...F.ler(id), volta }); acabar(x, { estado, motivo, ...env }, { oque: estado, ...(estado === 'desistiu' ? { motivo } : {}), texto }); };
    if (d.faz === 'manda') await devolver(x, com, volta, texto, env, para);
    else para(d.faz === 'desiste' ? 'desistiu' : 'falhou', d.motivo === 'falhou' && ligado && !F.aberta(id) ? 'fechado' : d.motivo);
  }
  /** `l`: [{ cmd, codigo, novos, velhos, mais, maisVelhos, fim, pacotes, modulos }] */
  const recadoDe = (vez, l, env) => R.recado({ vez, de: DE, falhas: l, pacotes: [...new Set(l.flatMap((f) => f.pacotes ?? []))], modulos: [...new Set(l.flatMap((f) => f.modulos ?? []))], env });
  /** Manda a falha para o agente. Se ele fechou bem agora, ou se há um texto da pessoa no terminal, ela decide. */
  async function devolver(x, falhas, volta, texto, env, para) {
    const { id, foto } = x; let nova = null; try { nova = await F.foto(id); } catch { /* a próxima conferência conta por quê */ }
    if (!vale(x)) return;
    if (nova?.arvore !== foto.arvore && (x.outra ?? 0) < 2) { void comecar(abrir(id, { mao: x.mao, outra: (x.outra ?? 0) + 1 })); return; } // alguém mexeu na cópia enquanto o trama conferia: esta falha é de outro trabalho
    const antes = F.ler(id), vez = (volta.vez ?? 0) + 1; if (nova?.arvore !== foto.arvore || !serve(antes) || !F.aberta(id)) { para('falhou', F.aberta(id) ? 'falhou' : 'fechado'); return; }
    const contada = { ...volta, mao: undefined, vez, ultima: volta.falha, iguais: volta.ultima === volta.falha ? (volta.iguais ?? 0) + 1 : 0, arvore: foto.arvore, comLibs: x.libs, vista: foto.arvore, libs: x.libs };
    F.por(id, { ...antes, volta: contada }); dizer(x, { estado: 'falhou', mandou: true, ...env }); correndo.delete(id);
    const recado = recadoDe(vez, falhas.map((f) => ({ cmd: f.p.cmd, codigo: f.codigo, novos: f.novos, velhos: f.velhos, fim: f.lida.fim, pacotes: f.pacotes ?? f.lida.pacotes, modulos: f.lida.modulos })), !!env.env);
    try { await F.mandar(id, recado, { de: 'trama', quem: antes.agente, oque: 'conserta', vez, texto }, true); } catch (e) {
      const t = F.ler(id); if (!t?.confere?.mandou || t.confere.vez !== vez) return; // a pessoa já seguiu por outro caminho
      // com a frase já digitada, ele pode ler a qualquer momento: essa volta conta
      F.por(id, { ...t, volta: e.escrito ? contada : { ...volta, vista: foto.arvore, libs: x.libs }, confere: { ...comEla(t.confere, e.motivo ?? (F.aberta(id) ? 'naoFoi' : 'fechado')), vez: e.escrito ? vez : volta.vez ?? 0, texto: String(e.message).slice(0, 300) } });
    }
  }
  /**
   * O que ele fez com o que confere o trabalho: apagou um teste do projeto (a qualquer hora), ou, depois da primeira falha,
   * mudou um teste, mudou a regra ou mandou ela calar. Não conta o teste que ele mesmo criou, nem o que voltou a ser como no
   * projeto: isso não entra nele. `de`: a versão da primeira falha, se houve uma.
   */
  async function atalhosDe(t, base, para, de) {
    if (base === para) return [];
    const DIFF = ['diff', '--no-ext-diff', '--no-textconv', '-M', '-l400']; // -M: o que só mudou de nome não aparece como apagado
    const entre = async (a, b) => {
      const l = (await F.git(t.root, [...DIFF, '--name-status', '-z', a, b])).out.split('\0'), r = [];
      for (let i = 0; i + 1 < l.length;) if (l[i][0] === 'R') { r.push({ estado: 'R', arquivo: l[i + 2], era: l[i + 1], igual: l[i] === 'R100' }); i += 3; } else { r.push({ estado: l[i][0], arquivo: l[i + 1] }); i += 2; }
      return r;
    };
    const linhas = async (a, b) => { try { return (await F.git(t.root, [...DIFF, '-U0', a, b])).out; } catch { return ''; } }; // grande demais para ler inteiro: valem os nomes
    const dele = await entre(base, para), nomes = new Set(dele.flatMap((x) => [x.arquivo, x.era])), criou = new Set(dele.filter((x) => x.estado === 'A').map((x) => x.arquivo));
    const desde = de && de !== para ? await entre(de, para).catch(() => dele) : []; // a foto da primeira falha pode já ter saído do Git: aí conta tudo o que é dele
    const depois = R.atalhos({ arquivos: desde, diff: desde.length ? await linhas(de, para) : '' }).filter((a) => nomes.has(a.arquivo) && (!/^(?:teste|apagou)$/.test(a.id) || !criou.has(a.arquivo)));
    const inicio = R.atalhos({ arquivos: dele, diff: dele.length ? await linhas(base, para) : '', deInicio: true });
    return [...depois, ...inicio.filter((a) => !depois.some((b) => b.arquivo === a.arquivo))].slice(0, 20);
  }

  /* ---------- o que a pessoa pede ---------- */
  const clicados = new Map();
  /** Dois cliques valem um. */
  const conferir = (id) => { const p = clicados.get(id) ?? conferirAgora(id).finally(() => clicados.delete(id)); clicados.set(id, p); return p; };
  /** "Conferir agora". Sem licença, ou com o comando mudado, ela vê antes o que vai rodar. Devolve false se ela não quis. */
  async function conferirAgora(id) {
    const t = F.pegar(id); if (t.juntada) throw new Error('Esta tarefa já está no projeto.');
    F.conferirQuieto(t); const foto = await F.foto(id), raiz = F.raizDe(t), prefixo = t.prefixo || '', l = L.de(raiz);
    if (!foto.mudou) throw new Error('Esta tarefa ainda não mudou nenhum arquivo.');
    const o = await L.olhar(t.root, foto.arvore, prefixo), b = await L.olhar(t.root, foto.base, prefixo), passos = L.padrao(l, o), falta = L.falta(l, o, b);
    if (!passos.length) throw new Error('Este projeto não tem teste nem verificação para o trama rodar.');
    if (falta && !(await L.pedir({ raiz, nome: t.projeto, o, b, passos, ligado: !!l?.ligado, mudou: l ? falta : undefined }))) return false;
    F.conferirQuieto(F.pegar(id)); await comecar(abrir(id, { mao: true })); return true;
  }
  /** "Pedir para consertar": a última falha vai para o agente, mesmo que ele tenha fechado. No fim, o trama confere uma vez. */
  async function consertar(id) {
    const t = F.pegar(id), c = t.confere, passos = (c?.passos ?? []).filter((p) => p.estado === 'falhou' && p.nNovos);
    if (!passos.length || !/^(?:falhou|desistiu)$/.test(c.estado)) throw new Error('Não há falha para mandar. Confira de novo.');
    F.conferirQuieto(t); if ((await F.foto(id)).arvore !== t.volta?.vista) throw new Error('O trabalho mudou depois desta conferência. Confira de novo.');
    F.conferirQuieto(F.pegar(id)); if (F.pegar(id).confere !== c) throw new Error('Espere a ação anterior terminar.'); cancelar(id); const v = F.pegar(id).volta ?? {}, texto = passos.map((p) => p.resumo).join('. '), comTexto = (l) => l.map((y) => ({ texto: y }));
    const recado = recadoDe(1, passos.map((p) => ({ cmd: p.cmd, codigo: p.codigo, novos: comTexto(p.novos), mais: p.nNovos - p.novos.length, velhos: comTexto(p.velhos ?? []), maisVelhos: (p.nVelhos ?? 0) - (p.velhos ?? []).length, fim: p.fim ?? '', pacotes: p.pacotes, modulos: p.modulos })), !!c.env);
    F.por(id, { ...F.pegar(id), volta: { ...v, vez: 1, ultima: v.falha, iguais: 0, arvore: v.vista, comLibs: v.libs, mao: true }, confere: { ...comEla(c), estado: 'falhou', motivo: undefined, mandou: true, vez: 1, quem: t.agente } });
    try { await F.mandar(id, recado, { de: 'trama', quem: t.agente, oque: 'conserta', vez: 1, texto }); } catch (e) {
      const a = F.ler(id); if (a?.confere?.mandou) F.por(id, { ...a, ...(e.escrito ? { confere: { ...comEla(a.confere, 'naoFoi'), texto: String(e.message).slice(0, 300) } } : { volta: v, confere: c }) }); throw e;
    }
  }
  /**
   * O que a pergunta de juntar diz da conferência. `arvore`: o trabalho como está agora. `junto`: o que vai entrar, já
   * misturado com o que o projeto recebeu. `ruim`: a pessoa precisa olhar antes. `outra`: o trabalho que entra não é o que
   * foi conferido. `junto`: ele foi conferido sozinho, e entra com mudanças que o projeto recebeu depois.
   */
  function aoJuntar(t, arvore, junto = arvore) {
    const { vale, ...r } = daConferencia(t, arvore);
    return vale && junto !== arvore ? { ...r, junto: true, texto: `${r.texto} Mas o projeto mudou depois que este trabalho começou, e os dois juntos ainda não foram conferidos.` } : r;
  }
  function daConferencia(t, arvore) {
    const c = t.confere, passos = c?.passos ?? [], lista = (l) => l.map((p) => p.cmd).join(', '), de = (...e) => lista(passos.filter((p) => e.includes(p.estado))), nao = { texto: 'Este trabalho não foi conferido.', ruim: false };
    if (!c) return ligadoEm(t) ? nao : { texto: '', ruim: false };
    if (CURSO.test(c.estado)) return { texto: 'A conferência ainda está rodando.', ruim: false };
    if (!RESULTADO.test(c.estado)) return nao;
    if (arvore ? arvore !== t.volta?.vista : c.retrato && t.retrato && c.retrato !== t.retrato) return { texto: 'O trabalho mudou depois da última conferência.', ruim: false, outra: true };
    if (c.estado === 'falhou' || c.estado === 'desistiu') return { texto: `Atenção: a conferência falhou por causa deste trabalho. ${passos.filter((p) => p.estado === 'falhou' && p.nNovos).map((p) => `${p.cmd}: ${p.nVelhos ? `${p.nNovos} ${p.nNovos === 1 ? 'falha nova' : 'falhas novas'}` : p.resumo}`).join('. ')}.`, ruim: true };
    const como = c.estado === 'passou' ? `A conferência passou: ${lista(passos)}.${c.instavel ? ' Um teste falhou uma vez e passou na outra, sem ninguém mudar nada.' : ''}`
      : c.estado === 'antes' ? `Conferência: nada novo falhou. O que falha em ${de('antes')} também falha sem este trabalho.`
      : `Conferência: não deu para saber se algo quebrou. ${c.motivo === 'semResposta' ? `Falhou ${de('duvida')}, e o trama não conseguiu ver se já falhava antes.` : c.motivo === 'env' ? `O que falha em ${de('duvida', 'antes')} também falha sem este trabalho. Pode ser a falta do seu .env, que não vai para a conferência.` : `O que falha em ${de('duvida', 'antes')} também falha sem este trabalho, e pode esconder outra falha.`}`;
    const fez = (verbo, l) => { const n = [...new Set((c.atalhos ?? []).filter(l).map((a) => a.arquivo))]; return n.length ? [`${verbo} ${n.slice(0, 4).join(', ')}${n.length > 4 ? ` e mais ${n.length - 4}` : ''}`] : []; }, mexeu = [...fez('apagou', (a) => a.id === 'apagou'), ...fez('mexeu em', (a) => a.id !== 'apagou')].join(', e ');
    if (mexeu) return { texto: `Atenção: o agente ${mexeu}. Olhe antes de juntar. ${como}`, ruim: true, vale: true };
    return { texto: como, ruim: false, vale: true };
  }

  /* ---------- arrumar ---------- */
  let depois = null;
  const emUso = (root) => F.todas().some((t) => !t.juntada && F.mesma(t.root, root) && (aMao.has(t.root) || ligadoEm(t))) || [...correndo.values()].some((x) => F.mesma(x.root, root));
  /** Apaga as salas de projetos sem trabalho aberto: as bibliotecas copiadas ocupam lugar. */
  async function arrumar() {
    for (const root of salas.todas()) {
      if (fechando || emUso(root) || [...andando].some((x) => F.mesma(x.root, root))) continue;
      const x = { root }; andando.add(x);
      try { await salas.apagar(root); } catch { /* um programa ainda usa: sai na próxima vez */ } finally { andando.delete(x); }
    }
    if (!fechando) andar();
  }
  /** Uma tarefa saiu do quadro, ou entrou no projeto. */
  const saiu = (id) => { cancelar(id); clearTimeout(depois); depois = setTimeout(() => void arrumar(), folga); depois.unref?.(); };
  saiu('');
  const emAndamento = (id) => correndo.has(id) && !!correndo.get(id).foto;
  function fechar() { fechando = true; clearTimeout(depois); for (const x of [...correndo.values(), ...andando]) { clearTimeout(x.calma); x.cancelado = true; x.parar?.(true); } }
  return { situacao: L.situacao, ligar, deixa: L.deixa, nota: L.nota, sinal, chegou, pessoa, conferir, consertar, aoJuntar, saiu, emAndamento, fechar };
}
module.exports = { criarConserto, aoAbrir };
