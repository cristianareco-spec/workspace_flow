/**
 * Conserto automático (0.45): o agente termina, o trama confere, e o que falhou por causa do trabalho volta para ele.
 *
 * - Nada roda sem a licença da pessoa: uma pergunta protegida por projeto, com os comandos à vista. Se um arquivo que
 *   manda neles muda (o "test" do package.json, o Makefile), a licença cai e ela vê o comando novo antes.
 * - Só volta para o agente o que o trabalho dele quebrou: a mesma conferência roda também na versão de onde ele saiu.
 * - No máximo 3 vezes. A mesma falha duas vezes seguidas, ou um agente que não mudou nada, também param.
 * - Quem fala antes é a pessoa: um recado dela, uma pergunta do agente ou um pedido aberto param a volta.
 * - Nada entra no projeto daqui. Quem junta continua sendo a pessoa.
 *
 * As regras puras ficam em conserto-regras.cjs, e a pasta onde os comandos rodam, em conserto-sala.cjs. Aqui ficam só
 * fatos: a tela escreve as frases (src/data/conserto.ts).
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const R = require('./conserto-regras.cjs');
const A = require('./frota-arquivo.cjs');
const { Cancelada, segue } = require('./conserto-sala.cjs');

const DE = 3, JUNTAS = 2, PRAZO = 10 * 60_000, CALMA = 900, NA_TELA = 12, MAX_BASES = 16;
const CURSO = /^(?:fila|preparando|rodando)$/;
const resumo = (x) => crypto.createHash('sha256').update(x).digest('hex').slice(0, 16);
/** O app fechou no meio: a conferência não segue sozinha, e quem estava consertando também parou. */
function aoAbrir(t) {
  const c = t.confere; if (!c) return t;
  if (CURSO.test(c.estado)) return { ...t, confere: { ...c, estado: 'parou', motivo: 'fechou' } };
  if (!c.mandou) return t;
  const { mandou: _m, ...r } = c; return { ...t, confere: { ...r, motivo: 'fechado' } };
}
/** Decidem o que o comando faz. O tsconfig muda a regra dos tipos, e não o que roda: mexer nele não derruba a licença. */
const pedeLicenca = (f) => R.manda(f) && !/(?:^|\/)tsconfig[^/]*\.json$/.test(f) && !/(?:^|\/)node_modules\//.test(f);
/** `textos`: [arquivo, conteúdo]. O fim de linha não conta: no Windows o Git troca. */
const digitalDe = (textos) => ['c1', ...textos.map(([f, s]) => `${f}\t${resumo(R.oQueManda(f, s.replace(/\r\n/g, '\n')))}`).sort()].join('\n');
const LER = /^(?:package\.json|pyproject\.toml|setup\.cfg|tox\.ini|pubspec\.yaml|GNUmakefile|[Mm]akefile)$/;

/**
 * `F`: o que a Frota empresta (electron/frota.cjs). `salas`: electron/conserto-sala.cjs. `licenciar(p)`: a pergunta que só a
 * pessoa responde. `folga`: quanto tempo a sala espera antes de sair, quando o projeto não tem mais trabalho aberto.
 */
function criarConserto({ DATA, F, salas, licenciar, prazo = PRAZO, folga = 10 * 60_000, agora = Date.now }) {
  const ARQ = path.join(DATA, 'frota-conserto.json');
  const correndo = new Map(); // tarefa -> a conferência que vale para ela
  const andando = new Set(); // as que estão usando uma sala, também as canceladas que ainda estão fechando
  const aMao = new Set(); // projetos conferidos por um clique, com o automático desligado
  let fechando = false;

  /* ---------- licença ---------- */
  let licencas = (() => { try { const l = JSON.parse(fs.readFileSync(ARQ, 'utf8')); return Array.isArray(l) ? l.filter((x) => typeof x?.raiz === 'string' && Array.isArray(x.passos) && Array.isArray(x.digitais)) : []; } catch { return []; } })();
  const licencaDe = (raiz) => licencas.find((x) => F.mesma(x.raiz, raiz));
  // primeiro no disco: se ele recusa, a pessoa vê o erro e nada fica valendo só na memória
  const guardar = (x) => { const l = [...licencas.filter((y) => !F.mesma(y.raiz, x.raiz)), x].slice(-200); A.gravar(ARQ, l); licencas = l; };
  /** O que dá para rodar numa versão do projeto, e a digital do que manda nesses comandos. Lê do Git: não abre arquivo solto. */
  async function olhar(base, arvore, prefixo) {
    const l = (await F.git(base, ['ls-tree', '-r', '-z', '--full-tree', arvore])).out.split('\0').map((x) => /^\d+ blob (\w+)\t([\s\S]+)$/.exec(x)).filter(Boolean).map(([, sha, f]) => ({ sha, f }));
    const daqui = l.filter((x) => x.f.startsWith(prefixo) && !x.f.slice(prefixo.length).includes('/')).map((x) => ({ sha: x.sha, n: x.f.slice(prefixo.length) }));
    const manda = l.filter((x) => pedeLicenca(x.f)).slice(0, 600), quais = [...new Set([...manda, ...daqui.filter((x) => LER.test(x.n))].map((x) => x.sha))], textos = new Map();
    if (quais.length) {
      const marca = crypto.randomBytes(12).toString('hex');
      for (const x of (await F.git(base, ['cat-file', `--batch=${marca}%(objectname)`], { entrada: quais.join('\n') + '\n' })).out.split(marca).slice(1)) { const i = x.indexOf('\n'); textos.set(x.slice(0, i), x.slice(i + 1, -1)); }
    }
    const ler = (n) => textos.get(daqui.find((x) => x.n === n)?.sha), pacote = (() => { try { return JSON.parse(ler('package.json')); } catch { return null; } })();
    return { digital: digitalDe(manda.map((x) => [x.f, textos.get(x.sha) ?? ''])), passos: R.acharPassos({ pacote, nomes: daqui.map((x) => x.n), textos: Object.fromEntries(daqui.filter((x) => LER.test(x.n)).map((x) => [x.n, ler(x.n) ?? ''])) }) };
  }
  /** O que a tela mostra de um projeto: os comandos achados e quais rodam. */
  async function situacao(raiz) {
    const p = await F.lugar(raiz); if (!p) return { ligado: false, aceito: false, passos: [] };
    const l = licencaDe(p.raiz), o = await olhar(p.topo, p.commit, p.prefixo);
    return { ligado: !!l?.ligado, aceito: !!l, passos: o.passos.map((x) => ({ ...x, ligado: l?.passos.find((y) => y.cmd === x.cmd)?.ligado ?? x.ligado })) };
  }
  /** Dois cliques, ou duas tarefas do mesmo projeto, esperam a mesma pergunta. */
  const pedidos = new Map();
  const pedir = (p) => { const k = resumo([p.raiz, p.o.digital, p.ligado, ...p.cmds].join('\n')), ja = pedidos.get(k) ?? perguntar(p).finally(() => pedidos.delete(k)); pedidos.set(k, ja); return ja; };
  /** A pergunta. `mudou`: o arquivo que mudou desde o último sim. */
  async function perguntar({ raiz, nome, o, cmds, ligado, mudou = '' }) {
    const l = licencaDe(raiz), certos = o.passos.filter((p) => cmds.includes(p.cmd));
    const comeco = mudou ? `O trabalho deste agente mudou ${mudou}, que decide o que estes comandos fazem. Confira antes de permitir.\n\n` : '';
    const sim = await licenciar({
      titulo: mudou ? `Permitir estes comandos em ${nome}?` : ligado ? `Ligar o conserto automático em ${nome}?` : `Rodar a conferência em ${nome}?`, janela: 'Conserto automático', licenca: true, icone: 'shield-check', sim: mudou ? 'Permitir' : ligado ? 'Ligar' : 'Rodar', nao: 'Agora não', perigo: !!mudou,
      detalhe: `${comeco}${ligado ? 'Quando um agente terminar, o trama roda estes comandos sozinho. Se algo falhar por causa do trabalho dele, ele conserta e o trama confere de novo, até 3 vezes.' : 'O trama roda estes comandos com o trabalho do agente.'} Roda numa cópia à parte, e nada entra no projeto sem a sua aprovação.`,
      codigo: certos.map((p) => (p.faz ? `${p.cmd}\n   ${p.faz}` : p.cmd)).join('\n'),
      nota: 'Eles rodam neste computador o código que o agente escreveu. O agente também pode rodar estes comandos na cópia dele, sem perguntar. O arquivo .env não vai junto. Se o que eles fazem mudar, o trama pergunta de novo.',
    });
    if (!sim) return null;
    const antes = (l?.passos ?? []).filter((x) => !certos.some((y) => y.cmd === x.cmd)).map((x) => ({ ...x, ligado: mudou ? x.ligado : false }));
    const novo = { raiz, ligado: ligado || !!l?.ligado, passos: [...antes, ...certos.map((p) => ({ cmd: p.cmd, ligado: true }))], digitais: [...(l?.digitais ?? []).filter((d) => d !== o.digital), o.digital].slice(-20) };
    guardar(novo); return novo;
  }
  /** Liga ou desliga num projeto. `cmds`: os comandos que a pessoa escolheu; sem isso, os que o trama achou. */
  async function ligar(raiz, ligado, cmds) {
    const p = await F.lugar(raiz); if (!p) throw new Error('Este projeto ainda não tem histórico de versões.');
    const l = licencaDe(p.raiz);
    if (!ligado) { if (l) guardar({ ...l, ligado: false }); for (const x of [...correndo.values()]) if (F.mesma(x.raiz, p.raiz) && !x.mao) cancelar(x.id); aMao.delete(p.topo); void arrumar(); return situacao(p.raiz); }
    const o = await olhar(p.topo, p.commit, p.prefixo), quais = o.passos.filter((x) => (Array.isArray(cmds) ? cmds.includes(x.cmd) : l?.passos.find((y) => y.cmd === x.cmd)?.ligado ?? x.ligado)).map((x) => x.cmd);
    if (!quais.length) throw new Error('Este projeto não tem teste nem verificação para o trama rodar.');
    // desmarcar um comando não pede licença; ligar, ou marcar um que ela ainda não viu, pede
    if (l?.ligado && l.digitais.includes(o.digital) && quais.every((c) => l.passos.some((x) => x.cmd === c))) guardar({ ...l, passos: l.passos.map((x) => ({ ...x, ligado: quais.includes(x.cmd) })) });
    else await pedir({ raiz: p.raiz, nome: p.nome, o, cmds: quais, ligado: true });
    return situacao(p.raiz);
  }
  /** O agente pode rodar este comando na cópia dele sem parar: é um dos que a pessoa já liberou, e faz o mesmo que fazia. */
  function deixa(t, cmd) {
    const l = licencaDe(F.raizDe(t)); if (!l?.passos.some((x) => x.cmd === cmd && x.ligado)) return false;
    const textos = F.mandamDe(t, pedeLicenca); return !!textos && l.digitais.includes(digitalDe(textos));
  }
  /** Vai junto do pedido: o agente não precisa instalar nada só para testar. Vazio se o automático está desligado. */
  function nota(raiz) {
    const l = licencaDe(raiz), c = l?.ligado ? l.passos.filter((x) => x.ligado).map((x) => x.cmd) : [];
    return c.length ? `\n\n---\nDo trama: quando você terminar, o trama roda sozinho numa cópia à parte, com as bibliotecas do projeto: ${c.join(', ')}. Não instale bibliotecas nesta pasta só para testar. Se algo falhar por causa do seu trabalho, você recebe o erro e conserta.` : '';
  }

  /* ---------- a fila ---------- */
  const vale = (x) => !x.cancelado && correndo.get(x.id) === x;
  /** Põe na tarefa o que a conferência está fazendo, ou como acabou. */
  function dizer(x, c) {
    const t = F.ler(x.id); if (!vale(x) || !t || t.juntada) return;
    F.por(x.id, { ...t, confere: { vez: t.volta?.vez ?? 0, de: DE, retrato: x.foto?.retrato ?? '', passos: x.passos ?? [], em: agora(), ...c } });
  }
  /** Acabou. `fala`: o que a conversa da tarefa conta. */
  function acabar(x, c, fala) {
    if (!vale(x)) return;
    dizer(x, c); correndo.delete(x.id); const t = F.ler(x.id); if (!t) return;
    const disse = `${c.estado}|${c.motivo ?? ''}|${x.foto?.arvore ?? ''}`, { mao: _m, ...v } = t.volta ?? {};
    F.por(x.id, { ...t, volta: { ...v, vista: x.foto?.arvore, disse } });
    if (fala && v.disse !== disse) F.falar(x.id, { de: 'trama', vez: t.confere?.vez ?? 0, ...fala });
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
    const antes = correndo.get(id)?.antes ?? F.ler(id).confere; cancelar(id);
    const t = F.ler(id), x = { id, root: t.root, raiz: F.raizDe(t), antes, cancelado: false, parar: null, ...mais }; correndo.set(id, x); dizer(x, { estado: 'fila' }); return x;
  }
  /** A pessoa agiu nesta tarefa: a conta das voltas começa de novo. */
  function pessoa(id) {
    cancelar(id); const t = F.ler(id); if (!t || (!t.volta && !t.confere?.mandou)) return;
    const { mandou: _m, ...c } = t.confere ?? {};
    F.por(id, { ...t, ...(t.confere ? { confere: c } : {}), volta: { vista: t.volta?.vista, disse: t.volta?.disse, falha: t.volta?.falha } });
  }
  function andar() {
    for (const x of [...correndo.values()].filter((y) => y.foto && !y.anda)) {
      if (andando.size >= JUNTAS) return;
      if ([...andando].some((y) => y.root === x.root)) continue; // uma por vez em cada projeto: a sala é uma só
      x.anda = true; andando.add(x);
      void conferirJa(x).catch((e) => { if (e instanceof Cancelada || !vale(x)) return; acabar(x, e?.code === 'ENOSPC' ? { estado: 'ambiente', motivo: 'disco', alvo: '' } : { estado: 'parou', texto: String(e?.message ?? e).slice(0, 400) }); })
        .finally(() => { andando.delete(x); andar(); });
    }
  }
  /** Tira a foto do trabalho e entra na fila. Sem nada de novo desde o último resultado, ele continua valendo. */
  async function comecar(x) {
    const { id } = x;
    try { x.foto = await F.foto(id); } catch (e) { acabar(x, { estado: 'parou', texto: String(e.message).slice(0, 400) }); return; }
    if (!vale(x)) return;
    const t = F.ler(id);
    // ele desfez tudo o que tinha feito: não há trabalho para conferir, e a falha de antes foi embora com ele
    if (!x.foto.mudou) { correndo.delete(id); const { confere: _c, volta: _v, ...r } = t; F.por(id, r); return; }
    if (!x.mao && !x.repetiu && t.volta?.vista === x.foto.arvore && /^(?:passou|antes|desistiu)$/.test(x.antes?.estado)) { correndo.delete(id); devolverAntes(x); return; }
    if (x.mao) aMao.add(x.root);
    dizer(x, { estado: 'fila' }); andar();
  }
  const serve = (t) => !!t && !t.juntada && t.atividade === 'parado' && !t.interrompida && !F.esperando(t);
  /** Chegou um aviso do agente. Terminou a vez: confere. Começou outra: a conferência em curso não vale mais. */
  function sinal(id, ev) {
    if (fechando) return; const t = F.ler(id); if (!t) return;
    if (t.atividade !== 'parado' || t.interrompida) { cancelar(id); return; }
    if (ev !== 'Stop' || t.juntada || !(licencaDe(F.raizDe(t))?.ligado || t.volta?.mao)) return;
    // um recado da pessoa que já estava na fila sai neste instante: ele vem antes
    const x = abrir(id);
    x.calma = setTimeout(() => { if (!vale(x)) return; if (serve(F.ler(id))) void comecar(x); else cancelar(id); }, CALMA);
  }

  /* ---------- uma conferência ---------- */
  const passo = (x, i, p) => { x.passos = x.passos.map((y, k) => (k === i ? { ...y, ...p } : y)); };
  async function conferirJa(x) {
    const { id, foto } = x, t = F.ler(id), prefixo = t.prefixo || '', l = licencaDe(x.raiz);
    dizer(x, { estado: 'preparando' });
    const o = await olhar(t.root, foto.arvore, prefixo); segue(x);
    if (!l || !l.digitais.includes(o.digital)) { acabar(x, { estado: 'licenca', motivo: l ? F.mudouEm(l.digitais.at(-1), o.digital) : '' }); return; }
    const rodam = o.passos.filter((p) => l.passos.some((y) => y.cmd === p.cmd && y.ligado));
    if (!rodam.length) { acabar(x, { estado: 'nada' }); return; }
    x.passos = rodam.map(({ cmd, tipo }) => ({ cmd, tipo, estado: 'espera' })); dizer(x, { estado: 'preparando' });
    const s = await salas.abrir(t.root, foto.commit); segue(x);
    await salas.encher(s, foto.arvore, foto.commit, x);
    let visto = 0; const andou = (n) => { if (agora() - visto > 500) { visto = agora(); dizer(x, { estado: 'preparando', copiados: n }); } };
    const libs = await salas.emprestar(s, { copia: t.copia, prefixo, base: foto.base }, x, andou); segue(x);
    if (libs.falta) { acabar(x, { estado: 'ambiente', motivo: 'instalar', alvo: '' }); return; }
    const pastas = [...new Set([s.dir, t.copia, t.root].flatMap((d) => [d, F.real(d)]).flatMap((d) => [path.join(d, prefixo), d]))].sort((a, b) => b.length - a.length);
    const roda = (cmd, tipo) => salas.rodar(s, cmd, { prefixo, prazo, x, teste: tipo === 'teste' || tipo === 'geral' });

    const falhas = [];
    for (const [i, p] of rodam.entries()) {
      if (p.tipo === 'build' && falhas.length) { passo(x, i, { estado: 'pulou' }); continue; } // com teste ou tipo falhando, montar não diz nada de novo
      passo(x, i, { estado: 'rodando', desde: agora() }); dizer(x, { estado: 'rodando' });
      const r = await roda(p.cmd, p.tipo); segue(x);
      if (r.demorou) { passo(x, i, { estado: 'demorou', ms: r.ms }); acabar(x, { estado: 'demorou', alvo: p.cmd }); return; }
      if (!r.codigo) { passo(x, i, { estado: 'passou', ms: r.ms }); continue; }
      const lida = R.lerFalha(r.saida, { codigo: r.codigo, pastas });
      passo(x, i, { estado: 'falhou', ms: r.ms, codigo: r.codigo, resumo: lida.resumo, fim: lida.fim });
      if (lida.ambiente) { acabar(x, { estado: 'ambiente', motivo: lida.ambiente.id, alvo: lida.ambiente.alvo }); return; }
      falhas.push({ i, cmd: p.cmd, tipo: p.tipo, codigo: r.codigo, lida });
    }
    if (falhas.length) {
      await compararComAntes(x, s, falhas, { prefixo, libs, roda, copia: t.copia, pastas });
      // só olha se o arquivo existe: ele nunca é aberto
      x.env = ['.env', '.env.local', '.env.test'].some((n) => fs.existsSync(path.join(t.root, prefixo, n)) && !fs.existsSync(path.join(s.dir, prefixo, n)));
    }
    await avaliar(x, falhas, l);
  }
  /** Roda o que falhou também na versão de onde o agente saiu: o que já falhava lá não é culpa dele. */
  async function compararComAntes(x, s, falhas, { prefixo, libs, roda, copia, pastas }) {
    const { foto } = x, chave = (f) => resumo([foto.base, prefixo, f.cmd, libs.digital].join('\n')), falta = falhas.filter((f) => !s.ficha.bases.some((b) => b.chave === chave(f)));
    // um comando que o projeto ainda não tinha não tem "antes": tudo o que falhou nele é novo
    const havia = falta.length ? (await olhar(s.root, foto.base, prefixo)).passos.map((p) => p.cmd) : [], rodam = falta.filter((f) => havia.includes(f.cmd)); segue(x);
    if (rodam.length) {
      dizer(x, { estado: 'rodando', antes: true });
      await salas.encher(s, foto.base, foto.commit, x); await salas.emprestar(s, { copia, prefixo, base: foto.base }, x);
      for (const f of rodam) {
        const r = await roda(f.cmd, f.tipo); segue(x);
        const lida = r.codigo && !r.demorou ? R.lerFalha(r.saida, { codigo: r.codigo, pastas }) : null;
        if (r.demorou || lida?.ambiente) continue; // sem resposta: não vale como "já falhava"
        s.ficha.bases = [...s.ficha.bases, { chave: chave(f), itens: (lida?.itens ?? []).map(({ chave: c, vezes }) => ({ chave: c, vezes })) }].slice(-MAX_BASES);
      }
      salas.gravar(s);
    }
    for (const f of falhas) {
      Object.assign(f, R.comparar(f.lida, s.ficha.bases.find((b) => b.chave === chave(f)) ?? null));
      const textos = (l) => l.slice(0, NA_TELA).map((y) => y.texto);
      passo(x, f.i, { estado: f.novos.length ? 'falhou' : 'antes', novos: textos(f.novos), nNovos: f.novos.length, velhos: textos(f.velhos), nVelhos: f.velhos.length });
    }
  }
  /** O que fazer com o resultado. */
  async function avaliar(x, falhas, l) {
    const { id, foto } = x, t = F.ler(id), v = t.volta ?? {}, novos = falhas.flatMap((f) => f.novos), velhos = falhas.flatMap((f) => f.velhos), texto = falhas.filter((f) => f.novos.length).map((f) => f.lida.resumo).join('. ');
    const d = R.decidir({ novos, velhos, vez: v.vez ?? 0, de: DE, ultima: v.ultima, mudou: foto.arvore !== v.arvore, repetiu: x.repetiu, iguais: v.iguais ?? 0, sozinho: !!licencaDe(x.raiz)?.ligado && l.ligado && F.aberta(id) && serve(t), perguntou: R.perguntou(t.resposta) });
    const falha = novos.length ? R.assinatura(novos) : undefined;
    if (d.faz === 'passou' || d.faz === 'antes') {
      const atalhos = v.primeira ? await atalhosDe(t, v.primeira, foto.arvore, foto.base) : []; segue(x);
      acabar(x, { estado: d.faz, ...(atalhos.length ? { atalhos } : {}), ...(x.env ? { env: true } : {}) }, { oque: d.faz === 'passou' ? 'conferiu' : 'antes', texto: '' }); return;
    }
    if (d.faz === 'repete') { void comecar(abrir(id, { repetiu: true, mao: x.mao })); return; } // ele não mudou nada: pode ser um teste que falha às vezes
    const volta = { ...v, falha, primeira: v.primeira ?? foto.arvore };
    if (d.faz === 'manda') { await devolver(x, falhas, volta, texto); return; }
    F.por(id, { ...F.ler(id), volta });
    if (d.faz === 'desiste') { acabar(x, { estado: 'desistiu', motivo: d.motivo, ...(x.env ? { env: true } : {}) }, { oque: 'desistiu', motivo: d.motivo, texto }); return; }
    acabar(x, { estado: 'falhou', motivo: d.motivo === 'falhou' && licencaDe(x.raiz)?.ligado && !F.aberta(id) ? 'fechado' : d.motivo, ...(x.env ? { env: true } : {}) }, { oque: 'falhou', texto });
  }
  const recadoDe = (vez, falhas) => R.recado({ vez, de: DE, falhas: falhas.filter((f) => f.novos.length).map((f) => ({ cmd: f.cmd, codigo: f.codigo, novos: f.novos, velhos: f.velhos, fim: f.lida.fim })), pacotes: [...new Set(falhas.filter((f) => f.novos.length).flatMap((f) => f.lida.pacotes))] });
  /** Manda a falha para o agente. Se ele fechou bem agora, a pessoa decide. */
  async function devolver(x, falhas, volta, texto) {
    const { id, foto } = x, vez = (volta.vez ?? 0) + 1, antes = F.ler(id);
    if (!vale(x)) return;
    F.por(id, { ...antes, volta: { ...volta, vez, ultima: volta.falha, iguais: volta.ultima === volta.falha ? (volta.iguais ?? 0) + 1 : 0, arvore: foto.arvore, vista: foto.arvore } });
    dizer(x, { estado: 'falhou', mandou: true, vez }); correndo.delete(id);
    try { await F.mandar(id, recadoDe(vez, falhas), { de: 'trama', oque: 'conserta', vez, texto }, true); } catch (e) {
      const t = F.ler(id); if (!t?.confere?.mandou || t.confere.vez !== vez) return; // a pessoa já seguiu por outro caminho
      const { mandou: _m, ...c } = t.confere; F.por(id, { ...t, volta: { ...volta, vista: foto.arvore }, confere: { ...c, vez: volta.vez ?? 0, motivo: 'naoFoi', texto: String(e.message).slice(0, 300) } });
    }
  }
  /** Entre a primeira falha e agora, ele mexeu nos testes do projeto, na regra, ou mandou a regra calar? O teste que ele mesmo criou não conta. */
  async function atalhosDe(t, de, para, base) {
    if (de === para) return [];
    try {
      const l = (await F.git(t.root, ['diff', '--no-ext-diff', '--no-textconv', '--no-renames', '--name-status', '-z', de, para])).out.split('\0'), arquivos = [];
      for (let i = 0; i + 1 < l.length; i += 2) arquivos.push({ estado: l[i], arquivo: l[i + 1] });
      const quais = arquivos.map((a) => a.arquivo), havia = new Set(quais.length ? (await F.git(t.root, ['ls-tree', '-z', '--full-tree', '--name-only', base, '--', ...quais.slice(0, 400)])).out.split('\0') : []);
      return R.atalhos({ arquivos, diff: (await F.git(t.root, ['diff', '--no-ext-diff', '--no-textconv', '--no-renames', '-U0', de, para])).out }).filter((a) => !/^(?:teste|apagou)$/.test(a.id) || havia.has(a.arquivo));
    } catch { return []; }
  }

  /* ---------- o que a pessoa pede ---------- */
  const clicados = new Map();
  /** Dois cliques valem um. */
  const conferir = (id) => { const p = clicados.get(id) ?? conferirAgora(id).finally(() => clicados.delete(id)); clicados.set(id, p); return p; };
  /** "Conferir agora". Sem licença, ou com o comando mudado, ela vê antes o que vai rodar. Devolve false se ela não quis. */
  async function conferirAgora(id) {
    const t = F.pegar(id); if (t.juntada) throw new Error('Esta tarefa já está no projeto.');
    F.conferirQuieto(t); const foto = await F.foto(id), raiz = F.raizDe(t), l = licencaDe(raiz);
    if (!foto.mudou) throw new Error('Esta tarefa ainda não mudou nenhum arquivo.');
    const o = await olhar(t.root, foto.arvore, t.prefixo || ''), cmds = o.passos.filter((p) => l?.passos.find((y) => y.cmd === p.cmd)?.ligado ?? p.ligado).map((p) => p.cmd);
    if (!cmds.length) throw new Error('Este projeto não tem teste nem verificação para o trama rodar.');
    if (!l || !l.digitais.includes(o.digital)) { if (!(await pedir({ raiz, nome: t.projeto, o, cmds, ligado: !!l?.ligado, mudou: l ? F.mudouEm(l.digitais.at(-1), o.digital) : '' }))) return false; }
    F.conferirQuieto(F.pegar(id)); await comecar(abrir(id, { mao: true })); return true;
  }
  /** "Pedir para consertar": a última falha vai para o agente, mesmo que ele tenha fechado. No fim, o trama confere uma vez. */
  async function consertar(id) {
    const t = F.pegar(id), c = t.confere, falhas = (c?.passos ?? []).filter((p) => p.estado === 'falhou' && p.nNovos).map((p) => ({ cmd: p.cmd, codigo: p.codigo, novos: p.novos.map((texto) => ({ texto })), velhos: (p.velhos ?? []).map((texto) => ({ texto })), lida: { fim: p.fim ?? '', resumo: p.resumo, pacotes: [] } }));
    if (!falhas.length || !/^(?:falhou|desistiu)$/.test(c.estado)) throw new Error('Não há falha para mandar. Confira de novo.');
    F.conferirQuieto(t); cancelar(id); const v = t.volta ?? {}, texto = falhas.map((f) => f.lida.resumo).join('. '), { motivo: _m, texto: _x, ...limpo } = c;
    F.por(id, { ...F.pegar(id), volta: { ...v, vez: 1, ultima: v.falha, iguais: 0, arvore: v.vista, mao: true }, confere: { ...limpo, estado: 'falhou', mandou: true, vez: 1 } });
    try { await F.mandar(id, recadoDe(1, falhas), { de: 'trama', oque: 'conserta', vez: 1, texto }); } catch (e) { const a = F.ler(id); if (a) F.por(id, { ...a, volta: v, confere: c }); throw e; }
  }
  /** O que a pergunta de juntar diz da conferência. `ruim`: a pessoa precisa olhar antes. */
  function aoJuntar(t) {
    const c = t.confere, cmds = (c?.passos ?? []).map((p) => p.cmd).join(', '); if (!c) return { texto: '', ruim: false };
    if (CURSO.test(c.estado)) return { texto: 'A conferência ainda está rodando.', ruim: false };
    if (!/^(?:passou|antes|falhou|desistiu)$/.test(c.estado)) return { texto: 'Este trabalho não foi conferido.', ruim: false };
    if (c.retrato && t.retrato && c.retrato !== t.retrato) return { texto: 'O trabalho mudou depois da última conferência.', ruim: false };
    if (c.atalhos?.length) return { texto: `Atenção: a conferência passou, mas para isso o agente mexeu em ${[...new Set(c.atalhos.map((a) => a.arquivo))].slice(0, 4).join(', ')}. Confira se o teste ainda testa o certo.`, ruim: true };
    if (c.estado === 'passou') return { texto: `A conferência passou: ${cmds}.`, ruim: false };
    if (c.estado === 'antes') return { texto: `Conferência: este trabalho não quebrou nada. O que falha em ${cmds} já falhava antes.`, ruim: false };
    return { texto: `Atenção: a conferência falhou por causa deste trabalho. ${c.passos.filter((p) => p.nNovos).map((p) => `${p.cmd}: ${p.resumo}`).join('. ')}.`, ruim: true };
  }

  /* ---------- arrumar ---------- */
  let depois = null;
  const emUso = (root) => F.todas().some((t) => !t.juntada && F.mesma(t.root, root) && (aMao.has(t.root) || licencaDe(F.raizDe(t))?.ligado)) || [...correndo.values()].some((x) => x.root === root);
  /** Apaga as salas de projetos sem trabalho aberto: as bibliotecas copiadas ocupam lugar. */
  async function arrumar() {
    for (const root of salas.todas()) {
      if (fechando || emUso(root) || [...andando].some((x) => x.root === root)) continue;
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
  return { situacao, ligar, deixa, nota, sinal, pessoa, conferir, consertar, aoJuntar, saiu, emAndamento, fechar };
}
module.exports = { criarConserto, aoAbrir };
