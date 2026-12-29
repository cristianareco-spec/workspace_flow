// A ponte das permissões (0.47.1): roda antes de cada página do navegador, das conversas e do projeto, e também nos quadros dentro delas.
// O Electron só sabe dizer "sim" ou "não", e todo site que perguntava antes ouvia "bloqueado". Aqui ele ouve a verdade: "ainda não perguntei".
// Nada disto fica ao alcance do site: as funções que falam com o trama moram dentro da própria troca, sem nome em lugar nenhum da página.
const { contextBridge, ipcRenderer } = require('electron');

function trocar(ponte) {
  // tudo o que é usado depois fica guardado agora: a página pode mexer nos originais, e o sinal de "em uso" não pode apagar por causa disso
  const { apply } = Reflect, le = (dono, nome) => { try { return Object.getOwnPropertyDescriptor(dono, nome); } catch { return undefined; } };
  const Mapa = WeakMap, pega = Mapa.prototype.get, poe = Mapa.prototype.set, avisa = EventTarget.prototype.dispatchEvent, ouve = EventTarget.prototype.addEventListener, Evento = Event;
  const troca = (dono, nome, faz) => { const d = le(dono, nome), qual = d && (d.get ? 'get' : 'value'); if (d && d.configurable && typeof d[qual] === 'function') Object.defineProperty(dono, nome, { ...d, [qual]: new Proxy(d[qual], { apply: faz }) }); };

  /* ---------- "posso?" ---------- */
  const REGRAS = { microphone: 1, camera: 1, geolocation: 1, 'clipboard-read': 1, 'window-management': 1, notifications: 0 }, estados = new Mapa(), vivos = [];
  const cabe = (nome) => { if (!REGRAS[nome]) return true; try { return document.featurePolicy.allowsFeature(nome); } catch { return true; } };
  if (window.Permissions && window.PermissionStatus) {
    troca(PermissionStatus.prototype, 'state', (f, eu, a) => apply(pega, estados, [eu]) ?? apply(f, eu, a));
    troca(Permissions.prototype, 'query', async (f, eu, a) => {
      const s = await apply(f, eu, a), nome = String(a[0]?.name); if (!(nome in REGRAS) || !Object.hasOwn(REGRAS, nome) || !(s instanceof PermissionStatus) || !cabe(nome)) return s;
      const v = await ponte.pergunta(nome); apply(poe, estados, [s, v]); vivos[vivos.length] = { nome, ref: new WeakRef(s) }; if (vivos.length > 60) vivos.shift(); return s;
    });
  }
  if (window.Notification && window.top === window) troca(Notification, 'permission', (f, eu, a) => { const v = apply(f, eu, a); return v === 'denied' && ponte.agora('notifications') === 'prompt' ? 'default' : v; });

  /* ---------- o que está em uso ---------- */
  const donos = new Mapa(), abertas = []; let esperando = 0;
  const Faixa = window.MediaStreamTrack, Fluxo = window.MediaStream; if (!Faixa || !Fluxo) return;
  const vida = le(Faixa.prototype, 'readyState').get, jeito = le(Faixa.prototype, 'kind').get, para = Faixa.prototype.stop, copia = Faixa.prototype.clone, faixas = Fluxo.prototype.getTracks;
  const conta = () => {
    let k = 0, audio = 0, video = 0; for (let i = 0; i < abertas.length; i++) { const t = abertas[i]; if (apply(vida, t, []) === 'ended') continue; if (apply(jeito, t, []) === 'audio') audio++; else video++; abertas[k++] = t; }
    abertas.length = k; if (!esperando) ponte.uso(audio, video);
  };
  const entra = (t) => { if (apply(pega, donos, [t])) return; apply(poe, donos, [t, true]); abertas[abertas.length] = t; apply(ouve, t, ['ended', conta]); };
  const entraTudo = (s) => { const l = apply(faixas, s, []); for (let i = 0; i < l.length; i++) entra(l[i]); };
  troca(Faixa.prototype, 'stop', (f, eu, a) => { apply(f, eu, a); conta(); });
  troca(Faixa.prototype, 'clone', (f, eu, a) => { const t = apply(f, eu, a); if (apply(pega, donos, [eu])) { entra(t); conta(); } return t; });
  troca(Fluxo.prototype, 'clone', (f, eu, a) => { const l = apply(faixas, eu, []), s = apply(f, eu, a); let minha = false; for (let i = 0; i < l.length; i++) minha ||= !!apply(pega, donos, [l[i]]); if (minha) { entraTudo(s); conta(); } return s; });
  if (window.MediaDevices) troca(MediaDevices.prototype, 'getUserMedia', async (f, eu, a) => { esperando++; try { const s = await apply(f, eu, a); entraTudo(s); return s; } finally { esperando--; conta(); } });
  // o jeito antigo de pedir, com resposta por função, que alguns sites ainda usam
  for (const nome of ['getUserMedia', 'webkitGetUserMedia']) troca(Navigator.prototype, nome, (f, eu, [q, bom, ruim]) => {
    esperando++; const fim = (s) => { esperando--; if (s) entraTudo(s); conta(); }; return apply(f, eu, [q, (s) => { fim(s); bom?.(s); }, (e) => { fim(); ruim?.(e); }]);
  });

  ponte.ouvir(async (tipo) => {
    // a pessoa tirou a permissão com o microfone aberto: ele fecha agora, e o site fica sabendo
    const corta = { audio: 'audio', video: 'video' }[tipo]; if (corta) for (const t of [...abertas]) if (apply(jeito, t, []) === corta) { apply(para, t, []); apply(avisa, t, [new Evento('ended')]); }
    conta();
    for (const { nome, ref } of [...vivos]) { const s = ref.deref(); if (!s) continue; const v = await ponte.pergunta(nome); if (apply(pega, estados, [s]) !== v) { apply(poe, estados, [s, v]); apply(avisa, s, [new Evento('change')]); } }
  });
}

try {
  let uso = '0 0', ouvinte = null;
  ipcRenderer.on('permissoes:mudou', (_e, tipo) => { try { ouvinte?.(String(tipo)); } catch { /* a página está saindo */ } });
  contextBridge.executeInMainWorld({ func: trocar, args: [{
    pergunta: (nome) => ipcRenderer.invoke('permissoes:estado', String(nome)), agora: (nome) => ipcRenderer.sendSync('permissoes:agora', String(nome)),
    uso: (a, v) => { const k = `${a} ${v}`; if (k === uso && k !== '0 0') return; uso = k; ipcRenderer.send('permissoes:uso', a > 0, v > 0); }, ouvir: (f) => { ouvinte = f; },
  }] });
} catch { /* página sem acesso: ela segue com o "bloqueado" do Electron */ }

// O Copiloto do navegador pede para ouvir os cliques (electron/page-reader.cjs). O recado sai por aqui, do lado do trama: a página não o alcança.
if (window.top === window) globalThis.tramaClique = (c) => ipcRenderer.send('copiloto:clique', c);
