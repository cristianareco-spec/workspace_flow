// A página da pergunta protegida. O texto entra como texto, nunca como código. Os ícones são os do app (src/components/icons.ts).
const ICONES = {
  terminal: '<path d="m4 17 6-5-6-5M12 19h8"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  folder: '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.7-.9l-.8-1.2A2 2 0 0 0 7.9 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4"/>',
  bell: '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
  trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  ramo: '<line x1="6" x2="6" y1="3" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/>',
  juntar: '<circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M6 21V9a9 9 0 0 0 9 9"/>',
  banco: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
};
const $ = (s) => document.querySelector(s), raiz = document.documentElement, sim = $('.sim'), nao = $('.nao');
const botoes = () => [$('.ops input:checked'), nao, sim].filter((b) => b && (b.type === 'radio' || b.textContent));
let so = false; // aviso: um botão só, e Esc também fecha

window.pergunta.dados().then((d) => {
  raiz.dataset.tema = d.tema; if (d.puro) raiz.dataset.puro = '1'; if (d.perigo) raiz.dataset.perigo = '1'; if (d.licenca) raiz.dataset.licenca = '1';
  $('.marca').innerHTML = `<svg viewBox="0 0 24 24">${ICONES[d.icone] ?? ICONES[d.perigo ? 'alert' : 'lock']}</svg>`;
  $('h1').textContent = d.titulo; $('.det').textContent = d.detalhe; $('.cod').textContent = d.codigo; $('.nota').textContent = d.nota; sim.textContent = d.sim; nao.textContent = d.nao; so = !d.nao;
  $('.ops').replaceChildren(...(d.opcoes ?? []).map((o, i) => { const l = document.createElement('label'), r = document.createElement('input'); r.type = 'radio'; r.name = 'op'; r.value = String(i); r.checked = !i; l.append(r, o); return l; }));
  raiz.dataset.pronta = '1'; (d.foco === 'sim' ? sim : nao).focus(); window.pergunta.pronta();
});
const escolhida = () => { const r = $('.ops input:checked'); return r ? Number(r.value) : undefined; };
sim.addEventListener('click', () => window.pergunta.responder(true, escolhida()));
nao.addEventListener('click', () => window.pergunta.responder(false));
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { e.preventDefault(); window.pergunta.responder(so); }
  if (e.key === 'Tab') { e.preventDefault(); const l = botoes(), i = l.indexOf(document.activeElement); l[(i + (e.shiftKey ? l.length - 1 : 1)) % l.length].focus(); }
});
// clicar fora não responde (a pergunta pode ter aparecido no meio de outra coisa), e o teclado continua nos botões
addEventListener('mousedown', (e) => { if (!e.target.closest('button, .cod, .ops')) e.preventDefault(); });
