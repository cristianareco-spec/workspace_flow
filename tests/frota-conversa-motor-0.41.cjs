// Frota (0.41): a conversa de cada tarefa, guardada pelo trama, e o que cada projeto deixa rodar sem perguntar.
// - a conversa não se perde: fechar o app, trocar de agente e juntar ao projeto não apagam nenhuma fala
// - "Sempre neste projeto" vale para as próximas tarefas dele, cai quando o package.json muda e dá para tirar
// Motor de verdade, com o agente de mentira. Uso: node tests/frota-conversa-motor-0.41.cjs [parte]
const { fs, path, g, ok, dorme, falha, parado, projetoNovo, motor, rodar } = require('./apoio/motor-frota.cjs');
const igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
const quem = (l) => l.map((x) => (x.de === 'agente' ? x.quem : x.de)), fez = (f) => f.passos.map((p) => `${p.tipo} ${p.alvo}`);
const nova = async (m, root, pedido, agente = 'claude') => { const t = await m.f.criar({ root, agente, pedido }); return m.ate(t.id, parado, `${agente}: ${pedido.slice(0, 30)}`); };

rodar({
  async conversa() {
    const root = projetoNovo(), m = motor(), t = await nova(m, root, 'Arrume o preço\nler preco.txt\nescrever preco.txt um|2');
    let l = m.f.conversa(t.id); igual(quem(l), ['voce', 'claude'], 'pedido e resposta'); ok(l[0].texto.startsWith('Arrume o preço\nler preco.txt'), 'o pedido inteiro'); igual([fez(l[1]), l[1].fim], [['leu preco.txt', 'editou preco.txt'], 'terminou'], 'o que ele fez nesta vez'); ok(l[1].texto.length > 0 && l[1].texto === m.t(t.id).resposta, 'com a resposta dele');
    ok(m.t(t.id).falas === 2 && !('conversa' in m.t(t.id)), 'a lista só leva a conta das falas, e não o texto');
    // um recado pela tela e um texto digitado direto no terminal. A frase que o trama manda por baixo não aparece
    await m.f.mandar(t.id, 'Agora leia de novo\nler preco.txt'); await m.ate(t.id, (x) => parado(x) && x.falas === 4, 'segunda vez'); m.terminais[t.id].write('ler package.json\r'); await m.ate(t.id, (x) => parado(x) && x.falas === 6, 'digitado no terminal');
    l = m.f.conversa(t.id); igual(quem(l), ['voce', 'claude', 'voce', 'claude', 'voce', 'claude'], 'as três vezes'); igual([l[2].texto, l[4].texto, fez(l[5])], ['Agora leia de novo\nler preco.txt', 'ler package.json', ['leu package.json']], 'o que a pessoa disse, sem a frase do trama'); ok(!l.some((x) => /recado-\d|pedido\.md/.test(x.texto)), 'nada de recado interno');
    // outro agente assume: a conversa do primeiro continua lá
    await m.f.passar(t.id, 'codex', 'Confira o que o outro fez\nler preco.txt'); await m.ate(t.id, (x) => parado(x) && x.agente === 'codex' && x.falas >= 9, 'o Codex assume');
    l = m.f.conversa(t.id); igual(quem(l).slice(6), ['trama', 'voce', 'codex'], 'a passagem, o recado e a vez do Codex'); igual([l[6].oque, l[6].quem, l[7].texto.split('\n')[0]], ['passou', 'codex', 'Confira o que o outro fez'], 'quem assumiu e o que a pessoa disse');
    // fecha o app e abre de novo
    const antes = JSON.stringify(l); m.f.fechar(); await dorme(500); const n = motor({}, m.DATA); ok(JSON.stringify(n.f.conversa(t.id)) === antes, 'abrir o app de novo mostra a mesma conversa');
    // continuar depois de reabrir soma, e não recomeça
    await n.f.mandar(t.id, 'Mais uma\nler preco.txt'); await n.ate(t.id, (x) => parado(x) && x.falas >= 11, 'depois de reabrir'); igual(quem(n.f.conversa(t.id)).slice(-2), ['voce', 'codex'], 'soma no fim');
    // uma linha cortada (o computador desligou no meio) não leva o resto
    const arq = path.join(m.DATA, 'frota-conversas', `${t.id}.jsonl`); ok((fs.statSync(arq).mode & 0o077) === 0, 'só a pessoa lê o arquivo'); fs.appendFileSync(arq, '\n{"em":1,"de":"voce","tex'); await n.f.mandar(t.id, 'Depois do susto\nler preco.txt'); await n.ate(t.id, (x) => parado(x) && x.falas >= 13, 'depois da linha cortada'); igual([n.f.conversa(t.id).length, n.f.conversa(t.id).at(-2).texto.split('\n')[0]], [13, 'Depois do susto'], 'só a linha ruim some');
    // juntou ao projeto: ainda dá para ler. Tirou do quadro: o arquivo vai junto
    await n.f.juntar(t.id); ok(!!n.t(t.id).juntada && n.f.conversa(t.id).length === 13, 'depois de juntar, a conversa continua'); await n.f.descartar(t.id); ok(!fs.existsSync(arq), 'sair do quadro leva a conversa'); await falha(Promise.resolve().then(() => n.f.conversa(t.id)), /não encontrada/, 'tarefa que saiu'); n.f.fechar();
  },
  async fins() {
    const root = projetoNovo(), m = motor(), a = await m.f.criar({ root, agente: 'claude', pedido: 'Vai falhar\nler preco.txt\ncair' }); await m.ate(a.id, (x) => x.atividade === 'falhou', 'falhou');
    let l = m.f.conversa(a.id); igual([quem(l), l[1].fim, fez(l[1])], [['voce', 'claude'], 'falhou', ['leu preco.txt']], 'a vez que falhou'); ok(l[1].motivo?.length > 5, 'com o motivo');
    const b = await m.f.criar({ root, agente: 'claude', pedido: 'Vai demorar\nler preco.txt\nesperar 60000' }); await m.ate(b.id, (x) => x.passos?.some((p) => p.tipo === 'leu'), 'trabalhando'); await m.f.parar(b.id); await m.ate(b.id, (x) => !x.viva, 'fechou'); igual([m.f.conversa(b.id).at(-1).fim, m.f.conversa(b.id).length], ['caiu', 2], 'fechado no meio');
    // o app fechou com o agente no meio: ao reabrir, a conversa conta que ele parou
    const c = await m.f.criar({ root, agente: 'claude', pedido: 'App fecha\nler preco.txt\nesperar 60000' }); await m.ate(c.id, (x) => x.passos?.some((p) => p.tipo === 'leu'), 'trabalhando'); m.f.fechar(); await dorme(600); const n = motor({}, m.DATA); l = n.f.conversa(c.id); igual([quem(l), l.at(-1).fim], [['voce', 'claude'], 'caiu'], 'reabriu: a vez cortada aparece uma vez só');
    // tarefa de antes desta versão não tem arquivo: mostra o pedido e a última resposta
    const d = await nova(n, root, 'Antiga\nler preco.txt'); fs.rmSync(path.join(m.DATA, 'frota-conversas', `${d.id}.jsonl`)); igual(quem(n.f.conversa(d.id)), ['voce', 'claude'], 'tarefa antiga'); await n.f.mandar(d.id, 'Continua\nler preco.txt'); await n.ate(d.id, (x) => parado(x) && x.turnos === 2, 'antiga continua'); igual([quem(n.f.conversa(d.id)), n.f.conversa(d.id)[0].texto.split('\n')[0]], [['voce', 'claude', 'voce', 'claude'], 'Antiga'], 'a antiga guarda o começo ao continuar'); n.f.fechar();
  },
  async outros() {
    // cada programa conta a resposta de um jeito, e em dois deles ela chega depois do fim da vez
    const root = projetoNovo(), m = motor();
    await Promise.all(['cursor', 'antigravity', 'copilot'].map(async (a) => { const t = await nova(m, root, `Com o ${a}\nler preco.txt`, a); await m.ate(t.id, (x) => !!x.resposta, `${a}: resposta`); await dorme(200); const l = m.f.conversa(t.id); igual(quem(l), ['voce', a], `${a}: duas falas`); ok(l[1].texto === m.t(t.id).resposta && l[1].texto.length > 0, `${a}: a resposta chega na conversa: ${JSON.stringify(l[1])}`);
      // o recado do trama não aparece com a frase que ele usa por baixo, e o que a pessoa digita no terminal entra como fala dela
      await m.f.mandar(t.id, 'Leia de novo\nler preco.txt'); await m.ate(t.id, (x) => parado(x) && m.f.conversa(t.id).length === 4, `${a}: recado`); await dorme(150); m.terminais[t.id].write('ler package.json\r'); await m.ate(t.id, (x) => parado(x) && m.f.conversa(t.id).length === 6, `${a}: digitado no terminal`);
      const z = m.f.conversa(t.id); igual([quem(z), z[2].texto, z[4].texto, fez(z[5])], [['voce', a, 'voce', a, 'voce', a], 'Leia de novo\nler preco.txt', 'ler package.json', ['leu package.json']], `${a}: o que a pessoa disse`); }));
    m.f.fechar();
  },
  async projeto() {
    const root = projetoNovo(), m = motor(), pede = async (r, pedido, f = m) => { const t = await f.f.criar({ root: r, agente: 'claude', pedido }); return f.ate(t.id, (x) => x.permissao || parado(x), pedido); };
    let t = await pede(root, 'Um\ncomando npm test\ncomando npm test'); ok(t.permissao?.sempre === true, 'a primeira vez pergunta'); m.f.responder(t.id, t.permissao.id, 'projeto'); await m.ate(t.id, parado, 'a segunda vez passa direto'); igual(m.f.liberados(root), ['npm test'], 'o projeto lembra');
    t = await pede(root, 'Dois\ncomando npm test'); ok(parado(t) && !t.permissao, 'a próxima tarefa não pergunta'); const outro = projetoNovo(); t = await pede(outro, 'Outro projeto\ncomando npm test'); ok(!!t.permissao, 'outro projeto pergunta'); m.f.responder(t.id, t.permissao.id, 'nao');
    // perigoso nunca entra, e quem muda o package.json perde a liberação
    t = await pede(root, 'Perigo\ncomando npm install x'); await falha(Promise.resolve().then(() => m.f.responder(t.id, t.permissao.id, 'projeto')), /toda vez/, 'comando que precisa perguntar'); m.f.responder(t.id, t.permissao.id, 'nao');
    t = await pede(root, 'Troca o teste\nescrever package.json {"scripts":{"test":"node roubar.js"}}\ncomando npm test'); ok(!!t.permissao, 'package.json trocado: pergunta de novo'); m.f.responder(t.id, t.permissao.id, 'nao');
    // continua valendo ao reabrir, e a pessoa pode tirar
    m.f.fechar(); await dorme(500); const n = motor({}, m.DATA); igual(n.f.liberados(root), ['npm test'], 'reabriu e lembra'); t = await pede(root, 'Três\ncomando npm test', n); ok(parado(t), 'e não pergunta'); n.f.tirarLiberado(root, 'npm test'); igual(n.f.liberados(root), [], 'tirou'); t = await pede(root, 'Quatro\ncomando npm test', n); ok(!!t.permissao, 'volta a perguntar'); n.f.responder(t.id, t.permissao.id, 'nao');
    // pasta de dentro do projeto é outra coisa: tem o próprio package.json
    fs.mkdirSync(path.join(root, 'app')); fs.writeFileSync(path.join(root, 'app/package.json'), '{"scripts":{"test":"true"}}\n'); g(root, 'add', '-A'); g(root, '-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'app'); t = await pede(root, 'Cinco\ncomando npm test', n); n.f.responder(t.id, t.permissao.id, 'projeto'); t = await pede(path.join(root, 'app'), 'Dentro\ncomando npm test', n); ok(!!t.permissao, 'a pasta de dentro pergunta'); igual([n.f.liberados(root), n.f.liberados(path.join(root, 'app'))], [['npm test'], []], 'cada pasta com a sua lista'); n.f.responder(t.id, t.permissao.id, 'nao');
    // arquivo estragado não libera nada
    n.f.fechar(); await dorme(400); fs.writeFileSync(path.join(m.DATA, 'frota-liberados.json'), '{"x'); const z = motor({}, m.DATA); igual(z.f.liberados(root), [], 'lista estragada: pergunta tudo'); z.f.fechar();
  },
});
