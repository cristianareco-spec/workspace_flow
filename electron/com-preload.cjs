// Ponte de avisos das conversas (WhatsApp, Slack, Discord, Gmail…), carregada só nas páginas da
// sessão isolada de conversas. O próprio site decide quando avisar (é o mesmo aviso que ele daria no
// Chrome): aqui ele chega ao Trama, que mostra o cartão no canto da tela. Nada é lido além do que o
// site já entrega no aviso (título, texto curto e ícone). Senhas e conversas não passam por aqui.
const { contextBridge, ipcRenderer } = require('electron');

const clip = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
let last = 0;
let burst = 0;

// Chamado pela página quando ela cria um aviso. Limite: 20 avisos por minuto por página.
contextBridge.exposeInMainWorld('__tramaAviso', (id, title, body, icon, tag) => {
  const now = Date.now();
  if (now - last > 60000) { burst = 0; last = now; }
  if (++burst > 20) return;
  const ic = typeof icon === 'string' && /^(https:\/\/|data:image\/(png|jpeg|webp|gif);)/i.test(icon) && icon.length < 300000 ? icon : '';
  ipcRenderer.sendToHost('trama-aviso', { id: clip(id, 40), title: clip(title, 120), body: clip(body, 280), icon: ic, tag: clip(tag, 80) });
});

// O Trama pediu para abrir a conversa do aviso: repete o clique do aviso dentro do site.
ipcRenderer.on('trama-aviso-click', (_e, id) => {
  contextBridge.executeInMainWorld({ func: (i) => { try { window.__tramaAvisos?.get(i)?.__abrir(); } catch { /* aviso já fechado */ } }, args: [String(id)] });
});

// Troca a Notification do site por uma que entrega o aviso ao Trama.
contextBridge.executeInMainWorld({
  func: () => {
    const send = window.__tramaAviso;
    if (typeof send !== 'function') return;
    const all = new Map();
    window.__tramaAvisos = all;
    let seq = 0;
    class TramaNotification extends EventTarget {
      constructor(title, opts = {}) {
        super();
        this.title = String(title ?? '');
        this.body = String(opts.body ?? '');
        this.icon = opts.icon || '';
        this.tag = opts.tag || '';
        this.data = opts.data;
        this.onclick = null; this.onclose = null; this.onshow = null; this.onerror = null;
        const id = `n${Date.now().toString(36)}${(seq++).toString(36)}`;
        this.__id = id;
        all.set(id, this);
        if (all.size > 60) all.delete(all.keys().next().value);
        send(id, this.title, this.body, this.icon, this.tag);
        setTimeout(() => { const ev = new Event('show'); this.dispatchEvent(ev); this.onshow?.(ev); }, 0);
      }
      __abrir() { const ev = new Event('click'); this.dispatchEvent(ev); this.onclick?.(ev); }
      close() { all.delete(this.__id); const ev = new Event('close'); this.dispatchEvent(ev); this.onclose?.(ev); }
      static get permission() { return 'granted'; }
      static requestPermission(cb) { cb?.('granted'); return Promise.resolve('granted'); }
      static get maxActions() { return 0; }
    }
    try { Object.defineProperty(window, 'Notification', { value: TramaNotification, configurable: true, writable: true }); } catch { window.Notification = TramaNotification; }
    // Alguns sites avisam pelo service worker; o aviso passa pelo mesmo caminho.
    if (window.ServiceWorkerRegistration) {
      window.ServiceWorkerRegistration.prototype.showNotification = function (title, opts) { new TramaNotification(title, opts); return Promise.resolve(); };
    }
    // Quem pergunta pela permissão ouve "concedida" (o Trama controla o que aparece).
    const q = navigator.permissions?.query?.bind(navigator.permissions);
    if (q) navigator.permissions.query = (d) => (d && d.name === 'notifications' ? Promise.resolve({ state: 'granted', status: 'granted', onchange: null, addEventListener() {}, removeEventListener() {} }) : q(d));
  },
});
