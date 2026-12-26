/**
 * A licença do conserto automático (0.45): nenhum comando roda sem a pessoa ter lido o que ele faz.
 *
 * A pergunta mostra cada comando e tudo o que ele roda por dentro. A resposta vale para o que ela leu: se um arquivo que
 * manda nos comandos muda (o "test" do package.json, o Makefile), o trama pergunta de novo, e diz o que mudou e quem mudou.
 * Só a pessoa responde: a pergunta é a protegida (electron/pergunta-segura.cjs).
 */
const fs = require('./disco.cjs');
const path = require('node:path');
const crypto = require('node:crypto');
const R = require('./conserto-regras.cjs');
const A = require('./frota-arquivo.cjs');
const { visivel } = require('./frota-regras.cjs');

const resumo = (x) => crypto.createHash('sha256').update(x).digest('hex').slice(0, 16);
const LER = /^(?:package\.json|turbo\.jsonc?|nx\.json|pyproject\.toml|setup\.cfg|tox\.ini|pubspec\.yaml|GNUmakefile|[Mm]akefile)$/;
const COM_TEXTO = 4, CABE = 18_000, UM_SO = 2000;
/** Decidem o que o comando faz. O tsconfig muda a regra dos tipos, e não o que roda: mexer nele não derruba a licença. */
const pedeLicenca = (f) => R.manda(f) && !/(?:^|\/)tsconfig[^/]*\.json$/.test(f) && !/(?:^|\/)node_modules\//.test(f);
/** `textos`: [arquivo, conteúdo]. O fim de linha não conta: no Windows o Git troca. */
const digitalDe = (textos) => ['c1', ...textos.map(([f, s]) => `${f}\t${resumo(R.oQueManda(f, s.replace(/\r\n/g, '\n')))}`).sort()].join('\n');
/** Os arquivos que mudaram, entraram ou saíram entre duas digitais. */
const diferentes = (de, para) => { const [a, b] = [de, para].map((x) => new Map(x.split('\n').slice(1).map((y) => y.split('\t')))); return [...[...b].filter(([f, h]) => a.get(f) !== h).map(([f]) => f), ...[...a.keys()].filter((f) => !b.has(f))]; };
const lerJson = (s) => { try { return JSON.parse(String(s ?? '').replace(/^\uFEFF/, '')); } catch { return null; } };
/** Um .env guardado no histórico vai para a conferência como qualquer arquivo. Os de exemplo não têm segredo. */
const ENV = /(?:^|\/)\.env(?:\.[\w-]+)*$/, DE_EXEMPLO = /\.(?:example|sample|template|exemplo|modelo|dist|defaults?|schema)$/i, ehEnv = (f) => ENV.test(f) && !DE_EXEMPLO.test(f);
/** Qual arquivo faz o projeto rodar com cada gerenciador. */
const TRAVA = { pnpm: ['pnpm-lock.yaml'], yarn: ['yarn.lock'], bun: ['bun.lock', 'bun.lockb'], npm: ['package-lock.json'] }, gerente = (cmd) => cmd.split(' ')[0];

const chaveDe = (x) => resumo(`${x.onde}\n${x.nome}`).slice(0, 12), textoDe = (x) => resumo(x.texto).slice(0, 12), igualA = (x) => chaveDe(x) + textoDe(x);
/** O comando, e tudo o que ele roda: cada linha que a pessoa lê. */
const linhasDe = (p) => [{ onde: '$', nome: p.id, texto: p.cmd }, ...(p.roda ?? [])];
/**
 * O que a pessoa lê na pergunta: cada comando e, embaixo, tudo o que ele roda. `visto`: o que ela já permitiu antes; o que
 * é novo ou mudou vem com "+". O que não couber é contado, e nunca some calado. Uma letra invisível aparece pelo número
 * dela: não dá para esconder um comando. Devolve { texto, marcas }.
 */
function mostrar(passos, visto = null, cabe = CABE) {
  let marcas = 0; const AVISA = { fora: '   (atenção: parece publicar, instalar ou mexer num banco de dados)', aberto: '   (atenção: pode não terminar sozinho)', escuro: '   (atenção: parte do que ele roda está num arquivo que o trama não lê)' };
  const marcaDe = (x) => { const ja = visto?.[chaveDe(x)], m = !visto || ja?.includes(textoDe(x)) ? '' : ja ? 'mudou' : 'novo'; if (m) marcas++; return m; };
  const blocos = passos.map((p) => {
    const grupos = new Map(), [cmd, ...roda] = linhasDe(p), dela = marcaDe(cmd);
    for (const x of roda) {
      const k = `${x.onde ? 1 : 0}\n${x.nome}\n${x.texto}`, g = grupos.get(k) ?? { nome: x.nome, texto: x.texto, onde: [], marca: '' }; if (x.onde) g.onde.push(x.onde);
      const marca = marcaDe(x); if (marca) g.marca = g.marca === 'mudou' ? g.marca : marca; grupos.set(k, g);
    }
    return { cabeca: `${dela ? '+ ' : ''}${p.cmd}${AVISA[p.fora] ?? ''}${dela ? `   (${dela})` : ''}`, linhas: [...grupos.values()].map((g) => {
      const t = visivel(g.texto.trim()), corte = t.length > UM_SO ? `${t.slice(0, UM_SO)} … (cortado: faltam ${t.length - UM_SO} letras)` : t;
      return { marca: g.marca, texto: `${g.marca ? ' + ' : '   '}${g.nome}: ${corte.replace(/\n/g, '\n      ')}${g.onde.length ? `   (em ${g.onde.slice(0, 6).join(', ')}${g.onde.length > 6 ? ` e mais ${g.onde.length - 6}` : ''})` : ''}${g.marca ? `   (${g.marca})` : ''}` };
    }) };
  });
  // cada comando tem o seu espaço, e o que mudou passa na frente do que ela já conhece
  const cada = Math.floor(cabe / Math.max(1, blocos.length));
  const texto = blocos.map(({ cabeca, linhas }) => {
    let n = cabeca.length; const entra = new Set(); for (const l of [...linhas.filter((x) => x.marca), ...linhas.filter((x) => !x.marca)]) { if (entra.size && n + l.texto.length > cada) continue; entra.add(l); n += l.texto.length + 1; }
    const fica = linhas.filter((l) => !entra.has(l)), novas = fica.filter((l) => l.marca).length;
    return [cabeca, ...linhas.filter((l) => entra.has(l)).map((l) => l.texto), ...(fica.length ? [`   … e mais ${fica.length}, que não cabem aqui${visto ? (novas ? `. ${novas} ${novas === 1 ? 'é novo ou mudou' : 'são novos ou mudaram'}` : ', iguais aos que você já permitiu') : ''}`] : [])].join('\n');
  }).join('\n');
  return { texto: visivel(texto), marcas };
}

/**
 * `F`: o que a Frota empresta. `licenciar(p)`: a pergunta que só a pessoa responde. Cada licença guarda, por projeto:
 * - passos: [{ id, cmds, ligado }], os comandos que ela já viu e quais rodam
 * - digitais: [{ h, ids, l }], as versões que ela permitiu e quais comandos leu em cada uma
 * - visto: o que ela já leu, para marcar o que é novo
 */
function criarLicencas({ ARQ, F, licenciar }) {
  const lista = Array.isArray, certa = (x) => typeof x?.raiz === 'string' && lista(x.passos) && x.passos.every((p) => typeof p?.id === 'string' && lista(p.cmds)) && lista(x.digitais) && x.digitais.every((d) => typeof d?.h === 'string' && lista(d.ids));
  let licencas = (() => { try { const l = JSON.parse(fs.readFileSync(fs.existsSync(ARQ) ? ARQ : `${ARQ}.novo`, 'utf8')); return lista(l) ? l.filter(certa) : []; } catch { return []; } })();
  const de = (raiz) => licencas.find((x) => F.mesma(x.raiz, raiz));
  // primeiro no disco: se ele recusa, a pessoa vê o erro e nada fica valendo só na memória
  const guardar = (x) => { const l = [...licencas.filter((y) => !F.mesma(y.raiz, x.raiz)), x].slice(-200); A.gravar(ARQ, l); licencas = l; };

  const vistas = new Map(); // o que já foi lido: uma versão nunca muda
  /**
   * O que dá para rodar numa versão do projeto, com tudo o que cada comando roda por dentro, e a digital do que manda neles.
   * Lê do Git: não abre arquivo solto. `nomes`: os arquivos da pasta. `env`: os .env que o projeto guarda no histórico.
   */
  async function olhar(base, arvore, prefixo) {
    const k = `${arvore}\n${prefixo}`, ja = vistas.get(k); if (ja) return ja;
    const l = (await F.git(base, ['ls-tree', '-r', '-z', '--full-tree', arvore])).out.split('\0').map((x) => /^(\d+) blob (\w+)\t([\s\S]+)$/.exec(x)).filter(Boolean).map(([, modo, sha, f]) => ({ atalho: modo === '120000', sha, f })), todos = new Map(l.map((x) => [x.f, x])), textos = new Map();
    const ler = async (quais) => {
      const falta = [...new Set(quais.map((x) => x.sha))].filter((h) => !textos.has(h)), marca = crypto.randomBytes(12).toString('hex'); if (!falta.length) return;
      for (const x of (await F.git(base, ['cat-file', `--batch=${marca}%(objectname)`], { entrada: falta.join('\n') + '\n' })).out.split(marca).slice(1)) { const i = x.indexOf('\n'); textos.set(x.slice(0, i), x.slice(i + 1, -1)); }
    };
    const daqui = l.filter((x) => x.f.startsWith(prefixo) && !x.f.slice(prefixo.length).includes('/')).map((x) => x.f.slice(prefixo.length)), manda = l.filter((x) => pedeLicenca(x.f)), le = daqui.filter((n) => LER.test(n)).map((n) => todos.get(prefixo + n));
    await ler([...manda, ...le]);
    // um arquivo que é um atalho vale pelo que está no lugar para onde ele leva
    for (const x of new Set([...manda, ...le].filter((y) => y.atalho))) { let a = x, caminho = ''; for (let n = 0; a?.atalho && n < 8; n++) { await ler([a]); const para = textos.get(a.sha) ?? ''; caminho += `-> ${para}\n`; a = todos.get(path.posix.normalize(path.posix.join(path.posix.dirname(a.f), para))); } if (a && !a.atalho) await ler([a]); x.leva = { caminho, texto: a && !a.atalho ? textos.get(a.sha) ?? '' : '' }; }
    const texto = (x) => x?.leva?.texto ?? textos.get(x?.sha) ?? '', um = (n) => (todos.has(prefixo + n) ? texto(todos.get(prefixo + n)) : ['turbo.json', 'turbo.jsonc', 'nx.json'].includes(n) && todos.has(n) ? texto(todos.get(n)) : undefined);
    const dentro = manda.filter((x) => path.posix.basename(x.f) === 'package.json' && x.f !== `${prefixo}package.json`).map((x) => ({ p: lerJson(texto(x)), onde: path.posix.relative(prefixo || '.', path.posix.dirname(x.f)) || '.' })).filter(({ p }) => p?.scripts && typeof p.scripts === 'object' && !Array.isArray(p.scripts)).map(({ p, onde }) => ({ onde, nome: String(p.name ?? ''), scripts: p.scripts }));
    const semLer = manda.some((x) => /(?:^|\/)project\.json$|\/turbo\.jsonc?$/.test(x.f) || (path.posix.basename(x.f) === 'package.json' && lerJson(texto(x))?.nx?.targets));
    const r = {
      digital: digitalDe(manda.map((x) => [x.f, (x.leva?.caminho ?? '') + texto(x)])), nomes: new Set(daqui), env: l.map((x) => x.f).filter(ehEnv),
      passos: R.acharPassos({ pacote: lerJson(um('package.json')), nomes: daqui, textos: Object.fromEntries([...new Set([...daqui.filter((n) => LER.test(n)), 'turbo.json', 'turbo.jsonc', 'nx.json'])].filter((n) => um(n) !== undefined).map((n) => [n, um(n)])), dentro, semLer }),
    };
    vistas.set(k, r); if (vistas.size > 12) vistas.delete(vistas.keys().next().value); return r;
  }

  const dela = (l, p) => l?.passos.find((y) => y.id === p.id), ligadoEm = (l, p) => dela(l, p)?.ligado ?? p.ligado, versaoEm = (l, o) => l?.digitais.find((d) => d.h === resumo(o.digital));
  /** Ela leu o que este comando faz nesta versão, e disse sim. */
  const leu = (l, o, p) => !!dela(l, p)?.cmds.includes(p.cmd) && !!versaoEm(l, o)?.ids.includes(p.id);
  /** Os mesmos comandos na versão de antes. Um que lá publicava, e que o trabalho trocou por outro, não roda nem para comparar. */
  const daBase = (b, passos) => b.passos.filter((p) => passos.some((q) => q.id === p.id && (!p.fora || q.fora)));
  /** Os comandos ligados de uma versão. Um que a pessoa ainda não conhece vem ligado, e por isso é perguntado. */
  const padrao = (l, o) => o.passos.filter((p) => ligadoEm(l, p));
  /** Os que podem rodar: ligados, e lidos por ela. */
  const quais = (l, o) => padrao(l, o).filter((p) => leu(l, o, p));
  /**
   * O que falta a pessoa permitir para conferir esta versão: null = nada. `motivo`: o arquivo que mudou. `quem`: 'agente', se
   * foi o trabalho dele (a versão `b`, de onde ele saiu, é diferente nesse arquivo), ou 'projeto'. A versão `b` também roda
   * quando algo falha: o que é dela pede a mesma permissão.
   */
  function falta(l, o, b) {
    if (!l) return { motivo: '', quem: '' };
    const rodam = padrao(l, o), dele = new Set(b ? diferentes(b.digital, o.digital) : []);
    for (const [v, passos] of [[o, rodam], ...(b && b.digital !== o.digital ? [[b, daBase(b, rodam)]] : [])]) {
      const novos = passos.filter((p) => !leu(l, v, p)); if (!novos.length) continue;
      if (!versaoEm(l, v)) { // compara com a versão permitida mais parecida com esta
        const perto = l.digitais.filter((d) => d.l).map((d) => diferentes(d.l, v.digital)).reverse().sort((x, y) => x.length - y.length)[0] ?? [], f = perto.find((x) => dele.has(x)) ?? perto[0] ?? '';
        return { motivo: f, quem: f ? (v === o && dele.has(f) ? 'agente' : 'projeto') : '' };
      }
      // o mesmo comando, agora com outro gerenciador ("npm test" virou "pnpm run test"): quem decide isso é o arquivo de trava
      const p = novos.find((x) => dela(l, x)?.cmds.length && !dela(l, x).cmds.includes(x.cmd)); if (!p) return { motivo: '', quem: '' };
      const nomes = TRAVA[gerente(p.cmd) === 'npm' ? gerente(dela(l, p).cmds.at(-1)) : gerente(p.cmd)] ?? ['package.json'], mudou = (n) => v === o && !!b && o.nomes.has(n) !== b.nomes.has(n), f = nomes.find(mudou) ?? nomes.find((n) => v.nomes.has(n)) ?? nomes[0];
      return { motivo: f, quem: mudou(f) ? 'agente' : 'projeto' };
    }
    return null;
  }

  /** O que a tela mostra de um projeto: os comandos achados e quais rodam. */
  async function situacao(raiz) {
    const p = await F.lugar(raiz); if (!p) return { ligado: false, aceito: false, passos: [] };
    const l = de(p.raiz), o = await olhar(p.topo, p.commit, p.prefixo);
    return { ligado: !!l?.ligado, aceito: !!l, passos: o.passos.map(({ roda: _r, ...x }) => ({ ...x, ligado: ligadoEm(l, x) })) };
  }
  /** Dois cliques, ou duas tarefas do mesmo projeto, esperam a mesma pergunta. */
  const pedidos = new Map();
  const pedir = (p) => { const k = resumo([p.raiz, p.o.digital, p.b?.digital ?? '', p.ligado, ...p.passos.map((x) => x.cmd)].join('\n')), ja = pedidos.get(k) ?? perguntar(p).finally(() => pedidos.delete(k)); pedidos.set(k, ja); return ja; };
  /**
   * A pergunta. `b`: a versão de onde o trabalho saiu, que também roda quando algo falha; o que ela tem de diferente entra na
   * mesma pergunta. `mudou`: { motivo, quem } desde o último sim.
   */
  async function perguntar({ raiz, nome, o, b, passos, ligado, mudou }) {
    const l = de(raiz), iguais = new Set(passos.flatMap((p) => linhasDe(p).map(igualA))), antes = b && b.digital !== o.digital ? daBase(b, passos).filter((p) => !leu(l, b, p)) : [];
    const so = antes.map((p) => ({ ...p, roda: (p.roda ?? []).filter((x) => !iguais.has(igualA(x))) })).filter((p) => p.roda.length || !iguais.has(igualA(linhasDe(p)[0])));
    const m = mostrar(passos, l?.visto ?? null), f = mudou?.motivo, permite = !!f || (ligado && !!l?.ligado), vai = [...new Set([...o.env, ...(antes.length ? b.env : [])])];
    const novo = m.marcas ? 'O que é novo está marcado com “+”.' : '', comeco = !f ? novo && `${novo}\n\n` : `${mudou.quem === 'agente' ? `O trabalho deste agente mudou ${f}, que decide o que estes comandos fazem.` : `O ${f} do projeto mudou desde a sua permissão. Ele decide o que estes comandos fazem.`} ${novo || (mudou.quem === 'agente' ? 'Veja esse arquivo na lista de arquivos da tarefa antes de permitir.' : 'Veja esse arquivo antes de permitir.')}\n\n`;
    const sim = await licenciar({
      titulo: permite ? `Permitir estes comandos em ${nome}?` : ligado ? `Ligar o conserto automático em ${nome}?` : `Rodar a conferência em ${nome}?`, janela: 'Conserto automático', licenca: true, icone: 'shield-check', sim: permite ? 'Permitir' : ligado ? 'Ligar' : 'Rodar', nao: 'Agora não', perigo: !!f,
      detalhe: `${comeco}${ligado ? 'Quando um agente terminar, o trama roda estes comandos sozinho. Se algo falhar por causa do trabalho dele, ele conserta e o trama confere de novo, até 3 vezes.' : 'O trama roda estes comandos com o trabalho do agente.'} Roda numa cópia à parte, e nada entra no projeto sem a sua aprovação.`,
      codigo: `${so.length ? mostrar(passos, l?.visto ?? null, CABE / 2).texto : m.texto}${so.length ? `\n\nNa versão de antes deste trabalho:\n${mostrar(so, null, CABE / 2).texto}` : ''}`,
      nota: `Eles rodam neste computador o código que o agente escreveu.${ligado ? ' O agente também pode rodar estes comandos na cópia dele, sem perguntar.' : ''} ${vai.length ? `Este projeto guarda ${vai.slice(0, 3).join(', ')} no histórico, então ${vai.length === 1 ? 'esse arquivo vai junto' : 'esses arquivos vão junto'}. O .env que o Git ignora não vai.` : 'O arquivo .env não vai junto.'} Se o que eles fazem mudar, o trama pergunta de novo.`,
    });
    if (!sim) return null;
    const a = de(raiz), visto = { ...a?.visto }; // com a pergunta aberta, ela pode ter respondido outra do mesmo projeto
    for (const x of [...passos, ...antes].flatMap(linhasDe)) { const k = chaveDe(x), h = textoDe(x); visto[k] = [...(visto[k] ?? []).filter((y) => y !== h), h].slice(-4); }
    const cmds = (p) => [...new Set([...(dela(a, p)?.cmds ?? []), ...antes.filter((y) => y.id === p.id).map((y) => y.cmd), p.cmd])].slice(-6);
    const digitais = (a?.digitais ?? []).map((d) => ({ ...d }));
    for (const [v, l2] of [...(antes.length ? [[b, antes]] : []), [o, passos]]) {
      const h = resumo(v.digital), i = digitais.findIndex((d) => d.h === h), ja = i < 0 ? [] : digitais.splice(i, 1)[0].ids; digitais.push({ h, ids: [...new Set([...ja, ...l2.map((p) => p.id)])], l: v.digital });
    }
    guardar({
      raiz, ligado: ligado || !!a?.ligado, visto: Object.fromEntries(Object.entries(visto).slice(-5000)), digitais: digitais.slice(-20).map((d, i, t) => (i >= t.length - COM_TEXTO ? d : { h: d.h, ids: d.ids })),
      passos: [...outros(a, o, passos, ligado && !f), ...passos.map((p) => ({ id: p.id, cmds: cmds(p), ligado: true }))],
    });
    return de(raiz);
  }
  /** Os comandos que ficaram fora da escolha. `escolheu`: ela marcou quais quer, e os outros desta versão ficam desligados. */
  const outros = (l, o, passos, escolheu) => {
    const fora = (l?.passos ?? []).filter((y) => !passos.some((p) => p.id === y.id)), aqui = o.passos.filter((p) => !passos.includes(p)); if (!escolheu) return fora;
    return [...fora.map((y) => (aqui.some((p) => p.id === y.id) ? { ...y, ligado: false } : y)), ...aqui.filter((p) => !dela(l, p)).map((p) => ({ id: p.id, cmds: [], ligado: false }))];
  };
  /** Liga num projeto. `cmds`: os comandos que a pessoa escolheu; sem isso, os que o trama achou. */
  async function ligar(p, cmds) {
    const l = de(p.raiz), o = await olhar(p.topo, p.commit, p.prefixo), passos = lista(cmds) ? o.passos.filter((x) => cmds.includes(x.cmd)) : padrao(l, o);
    if (!passos.length) throw new Error('Este projeto não tem teste nem verificação para o trama rodar.');
    // desmarcar um comando não pede licença; ligar, ou marcar um que ela ainda não leu, pede
    if (l?.ligado && passos.every((x) => leu(l, o, x))) guardar({ ...l, passos: [...outros(l, o, passos, true), ...passos.map((x) => ({ ...dela(l, x), ligado: true }))] });
    else await pedir({ raiz: p.raiz, nome: p.nome, o, passos, ligado: true });
  }
  const desligar = (raiz) => { const l = de(raiz); if (l) guardar({ ...l, ligado: false }); };
  /** O agente pode rodar este comando na cópia dele sem parar: o automático está ligado, a pessoa liberou o comando, e ele faz o mesmo que fazia. */
  function deixa(t, cmd) {
    const l = de(F.raizDe(t)), p = l?.ligado && l.passos.find((x) => x.ligado && (x.cmds.includes(cmd) || x.cmds.includes(R.inteiro(cmd)))); if (!p) return false;
    const textos = F.mandamDe(t, pedeLicenca); return !!textos && !!versaoEm(l, { digital: digitalDe(textos) })?.ids.includes(p.id);
  }
  /** Vai junto do pedido: o agente não precisa instalar nada só para testar. Vazio se o automático está desligado. */
  function nota(raiz) {
    const l = de(raiz), c = l?.ligado ? l.passos.filter((x) => x.ligado).map((x) => x.cmds.at(-1)) : [];
    return c.length ? `\n\n---\nDo trama: quando você terminar, o trama roda sozinho numa cópia à parte, com as bibliotecas do projeto: ${c.join(', ')}. Só para testar, não instale bibliotecas nesta pasta nem faça atalho para as do projeto. Se algo falhar por causa do seu trabalho, você recebe o erro e conserta.` : '';
  }
  return { de, olhar, padrao, quais, falta, situacao, pedir, ligar, desligar, deixa, nota };
}
module.exports = { criarLicencas, mostrar, digitalDe, diferentes, pedeLicenca, ehEnv };
