/**
 * Edição visual (0.19): com a interface do projeto aberta num card, você clica num elemento da tela real,
 * ajusta tamanho, espaços, cores e cantos (com o mouse ou nos campos), vê na hora e salva no código.
 * - Só liga em endereços do próprio computador (localhost) — nunca em sites de terceiros.
 * - "Salvar no código" altera a regra CSS do elemento no arquivo do projeto (data/cssPatch.ts), pela mesma ponte segura dos arquivos.
 * - Quando o estilo não vem de um arquivo CSS (Tailwind, estilo em linha), monta o pedido exato para a IA aplicar.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../../components/ui';
import { notify } from '../../components/Notice';
import { useChatUI } from '../../components/ChatDock';
import { desktop } from '../../platform';
import { ESTADO_PT, coresDoDegrade, escolherRegra, escritaNoArquivo, estadosCom, patchCss, soDoArquivo, trocarCorDoDegrade, type Estado } from '../../data/cssPatch';
import { fraseDoErro } from '../../data/voz';

export const isLocalUrl = (u: string) => { try { const x = new URL(u); return /^(localhost|127\.0\.0\.1|\[::1\])$/.test(x.hostname) || x.origin === window.location.origin; } catch { return false; } };
export const DEVICES = { celular: { nome: 'Celular', w: 390 }, tablet: { nome: 'Tablet', w: 820 }, desktop: { nome: 'Desktop', w: 0 } } as const;
export type Device = keyof typeof DEVICES;

type Rule = { selector: string; file: string; props: string[] };
type Sel = { tag: string; id: string; classes: string[]; texto: string; w: number; h: number; css: Record<string, string>; rules: Rule[]; fonte: string; n: number };
type Msg = { t: 'sel'; sel: Sel } | { t: 'size'; w: number; h: number } | { t: 'none' };

/** Roda dentro da página do projeto. Sem dependências; pode ser injetado mais de uma vez. */
const INSPECTOR = String.raw`(() => {
  if (window.__trama) { window.__trama.on(); return 'ok'; }
  const send = (o) => { try { if (window.parent !== window) window.parent.postMessage({ __trama: o }, '*'); } catch (e) {} console.debug('__TRAMA__' + JSON.stringify(o)); };
  const mk = (css) => { const d = document.createElement('div'); d.setAttribute('data-trama', ''); d.style.cssText = 'position:fixed;z-index:2147483646;pointer-events:none;box-sizing:border-box;' + css; document.documentElement.appendChild(d); return d; };
  const hov = mk('border:1px dashed #4C8DF6;background:rgba(76,141,246,.08);display:none;');
  const box = mk('border:2px solid #C6F135;display:none;');
  const tag = mk('background:#C6F135;color:#10140A;font:600 11px/18px system-ui,sans-serif;padding:0 6px;border-radius:4px;display:none;white-space:nowrap;');
  const hs = ['e', 's', 'se'].map((k) => { const h = mk('width:12px;height:12px;background:#C6F135;border:2px solid #10140A;border-radius:50%;pointer-events:auto;display:none;cursor:' + (k === 'e' ? 'ew' : k === 's' ? 'ns' : 'nwse') + '-resize;'); h.dataset.k = k; return h; });
  let sel = null, active = true, n = 0; const touched = new Map();
  const mine = (el) => el && el.closest && el.closest('[data-trama]');
  const place = () => {
    if (!sel || !sel.isConnected) { box.style.display = tag.style.display = 'none'; hs.forEach((h) => (h.style.display = 'none')); return; }
    const r = sel.getBoundingClientRect();
    box.style.cssText += ';display:block;left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;';
    tag.style.display = 'block'; tag.style.left = Math.max(0, r.left) + 'px'; tag.style.top = Math.max(0, r.top - 22) + 'px';
    tag.textContent = sel.tagName.toLowerCase() + (sel.classList[0] ? '.' + sel.classList[0] : '') + '  ' + Math.round(r.width) + ' × ' + Math.round(r.height);
    const p = { e: [r.right - 6, r.top + r.height / 2 - 6], s: [r.left + r.width / 2 - 6, r.bottom - 6], se: [r.right - 6, r.bottom - 6] };
    hs.forEach((h) => { h.style.display = 'block'; h.style.left = p[h.dataset.k][0] + 'px'; h.style.top = p[h.dataset.k][1] + 'px'; });
  };
  const rulesOf = (el) => {
    const out = [];
    const walk = (list, file) => { for (const r of list) { try {
      if (r.type === 1 && r.selectorText) { let ok = false; try { ok = el.matches(r.selectorText.replace(/:(hover|focus-visible|focus-within|focus|active)\\b/g, '')); } catch (e) {} if (ok) out.push({ selector: r.selectorText, file, props: Array.from(r.style) }); }
      else if (r.cssRules && r.type !== 4) walk(r.cssRules, file);
    } catch (e) {} } };
    for (const s of document.styleSheets) { try { const o = s.ownerNode; walk(s.cssRules, (o && o.getAttribute && (o.getAttribute('data-vite-dev-id') || o.getAttribute('data-file'))) || s.href || ''); } catch (e) {} }
    return out.slice(-24);
  };
  const fonteOf = (el) => { try { for (let e = el; e && e !== document.body; e = e.parentElement) { const d = e.getAttribute('data-source') || e.getAttribute('data-loc') || e.getAttribute('data-inspector-relative-path'); if (d) return d; const k = Object.keys(e).find((x) => x.startsWith('__reactFiber$')); let f = k && e[k]; for (let i = 0; f && i < 12; i++, f = f.return) if (f._debugSource) return f._debugSource.fileName + ':' + f._debugSource.lineNumber; } } catch (e) {} return ''; };
  const info = () => {
    const c = getComputedStyle(sel), r = sel.getBoundingClientRect(), css = {};
    for (const p of ['color', 'background-color', 'font-size', 'font-weight', 'line-height', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'border-radius', 'gap', 'display', 'width', 'height', 'opacity', 'background-image']) css[p] = c.getPropertyValue(p);
    return { tag: sel.tagName.toLowerCase(), id: sel.id || '', classes: Array.from(sel.classList), texto: (sel.innerText || '').trim().slice(0, 60), w: Math.round(r.width), h: Math.round(r.height), css, rules: rulesOf(sel), fonte: fonteOf(sel), n: ++n };
  };
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => place()) : null;
  const pick = (el) => { sel = el; if (ro) { ro.disconnect(); ro.observe(el); } place(); send({ t: 'sel', sel: info() }); };
  const over = (e) => { if (!active || mine(e.target)) return; const r = e.target.getBoundingClientRect(); hov.style.cssText += ';display:block;left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;'; };
  const click = (e) => { if (!active || mine(e.target)) return; e.preventDefault(); e.stopPropagation(); if (justDragged || e.target === document.documentElement) return; pick(e.target); };
  let drag = null, justDragged = false;
  const down = (e) => { const h = mine(e.target); if (!h || !h.dataset.k || !sel) return; e.preventDefault(); e.stopPropagation(); const r = sel.getBoundingClientRect(); drag = { k: h.dataset.k, x: e.clientX, y: e.clientY, w: r.width, h: r.height }; };
  const move = (e) => { if (!drag) return; e.preventDefault(); const w = Math.max(8, Math.round(drag.w + e.clientX - drag.x)), h = Math.max(8, Math.round(drag.h + e.clientY - drag.y)); if (drag.k !== 's') api.set('width', w + 'px'); if (drag.k !== 'e') api.set('height', h + 'px'); send({ t: 'size', w: drag.k !== 's' ? w : 0, h: drag.k !== 'e' ? h : 0 }); };
  const up = () => { if (drag) { justDragged = true; setTimeout(() => { justDragged = false; }, 60); } drag = null; };
  const api = {
    on() { active = true; document.documentElement.style.cursor = 'crosshair'; place(); },
    off() { active = false; sel = null; document.documentElement.style.cursor = ''; hov.style.display = 'none'; place(); },
    set(p, v) { if (!sel) return; if (!touched.has(sel)) touched.set(sel, sel.getAttribute('style')); sel.style.setProperty(p, v, 'important'); place(); },
    clear() { for (const [el, st] of touched) { if (st == null) el.removeAttribute('style'); else el.setAttribute('style', st); } touched.clear(); place(); if (sel && sel.isConnected) send({ t: 'sel', sel: info() }); },
    parent() { if (sel && sel.parentElement && sel.parentElement !== document.documentElement) pick(sel.parentElement); },
    refresh() { place(); },
  };
  window.__trama = api;
  document.addEventListener('mousemove', over, true); document.addEventListener('click', click, true); document.addEventListener('mousedown', (e) => { down(e); if (active && !mine(e.target)) { e.preventDefault(); e.stopPropagation(); } }, true);
  document.addEventListener('mousemove', move, true); document.addEventListener('mouseup', up, true);
  window.addEventListener('scroll', place, true); window.addEventListener('resize', place);
  document.addEventListener('mouseleave', () => { hov.style.display = 'none'; });
  api.on();
  return 'ok';
})()`;

export type FrameEl = HTMLElement & { executeJavaScript?: (code: string) => Promise<unknown>; getURL?: () => string; contentWindow?: Window | null };
function bridge(el: FrameEl, allow: (u: string) => boolean) {
  const web = typeof el.executeJavaScript === 'function';
  return {
    run: (code: string): Promise<unknown> => { try { if (web && !allow(el.getURL?.() ?? '')) return Promise.reject(new Error('fora do projeto')); return web ? el.executeJavaScript!(code) : Promise.resolve((el.contentWindow as unknown as { eval: (c: string) => unknown }).eval(code)); } catch (e) { return Promise.reject(e); } },
    on: (cb: (m: Msg) => void) => {
      if (web) { const h = (e: Event) => { const t = String((e as Event & { message?: string }).message ?? ''); if (t.startsWith('__TRAMA__')) { try { cb(JSON.parse(t.slice(9))); } catch { /* */ } } }; el.addEventListener('console-message', h); return () => el.removeEventListener('console-message', h); }
      const h = (e: MessageEvent) => { if (e.source === el.contentWindow && e.data?.__trama) cb(e.data.__trama as Msg); };
      window.addEventListener('message', h); return () => window.removeEventListener('message', h);
    },
    onLoad: (cb: () => void) => { const ev = web ? 'dom-ready' : 'load'; el.addEventListener(ev, cb); return () => el.removeEventListener(ev, cb); },
  };
}

const px = (v?: string) => { const n = parseFloat(v ?? ''); return Number.isFinite(n) ? String(Math.round(n * 10) / 10) : ''; };
const hex = (v?: string) => { if (/^#[0-9a-f]{6}$/i.test(v ?? '')) return v!; const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/.exec(v ?? ''); if (!m || m[4] === '0') return ''; return '#' + [m[1], m[2], m[3]].map((x) => Number(x).toString(16).padStart(2, '0')).join(''); };
const SIDES = ['top', 'right', 'bottom', 'left'] as const;
const SIDE_PT = { top: 'cima', right: 'direita', bottom: 'baixo', left: 'esquerda' };

/** O arquivo de estilos dentro da pasta do projeto, quando a página conta qual é (Vite). */
const dentroDe = (root: string, file: string) => { const base = root.replace(/\\/g, '/').replace(/\/$/, ''), f = file.replace(/\\/g, '/').split('?')[0]; return f.startsWith(base + '/') ? f.slice(base.length + 1) : ''; };

export function VisualPanel({ frame, root, device, onClose, host }: { frame: () => FrameEl | null; root: string; device: Device; onClose: () => void; /** endereço da prévia publicada do próprio projeto (além do localhost) */ host?: string }) {
  const nuvem = root.startsWith('github:');
  const allow = (u: string) => isLocalUrl(u) || (!!host && (() => { try { return new URL(u).host === host; } catch { return false; } })());
  const [sel, setSel] = useState<Sel | null>(null);
  const [chg, setChg] = useState<Record<string, string>>({});
  const [soCel, setSoCel] = useState(false);
  const [estado, setEstado] = useState<Estado>('normal');
  /** Última gravação: guarda o texto de antes para o "Desfazer no código". */
  const [ultimo, setUltimo] = useState<{ file: string; antes: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [falha, setFalha] = useState('');
  const br = useRef<ReturnType<typeof bridge> | null>(null);
  const run = useCallback((code: string) => br.current?.run(code).catch(() => undefined), []);
  useEffect(() => {
    const el = frame(); if (!el) return;
    const b = bridge(el, allow); br.current = b;
    const start = () => void b.run(INSPECTOR).then(() => setFalha('')).catch(() => setFalha('Não consegui entrar nesta página. A edição visual funciona na interface do seu projeto: rodando no computador (localhost) ou na prévia publicada de um ramo seu.'));
    const offMsg = b.on((m) => {
      if (m.t === 'sel') { setSel(m.sel); setChg({}); setEstado('normal'); }
      if (m.t === 'size') setChg((c) => ({ ...c, ...(m.w ? { width: m.w + 'px' } : {}), ...(m.h ? { height: m.h + 'px' } : {}) }));
    });
    const offLoad = b.onLoad(start);
    start();
    return () => { offMsg(); offLoad(); void b.run('window.__trama && (window.__trama.clear(), window.__trama.off())').catch(() => undefined); br.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { const t = window.setTimeout(() => void run('window.__trama && window.__trama.refresh()'), 260); return () => window.clearTimeout(t); }, [device, run]);

  const val = (p: string) => chg[p] ?? sel?.css[p] ?? '';
  const set = (p: string, v: string) => { if (!v) return; setChg((c) => ({ ...c, [p]: v })); void run(`window.__trama.set(${JSON.stringify(p)}, ${JSON.stringify(v)})`); };
  const num = (p: string, label: string, max = 400) => (
    <label className="ve-f" key={p}><span>{label}</span><input type="number" min={0} max={max} value={px(val(p))} aria-label={label} onChange={(e) => set(p, `${e.target.value || 0}px`)} /></label>
  );
  const cor = (p: string, label: string) => (
    <label className="ve-f ve-cor"><span>{label}</span><input type="color" value={hex(val(p)) || '#000000'} aria-label={label} onChange={(e) => set(p, e.target.value)} /><code>{hex(val(p)) || 'sem cor'}</code></label>
  );
  const n = Object.keys(chg).length;
  // Só vale a regra que está escrita no arquivo. A do Tailwind só existe na página: gravar nela mudaria o projeto inteiro.
  const [textos, setTextos] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!sel || !desktop?.proj || nuvem) return;
    let vale = true;
    const l = [...new Set(sel.rules.map((r) => r.file))].filter((f) => !/node_modules/.test(f) && dentroDe(root, f));
    void Promise.all(l.map((f) => desktop!.proj.read(root, dentroDe(root, f)).then((x) => [f, x.texto] as const, () => undefined))).then((x) => { if (vale) setTextos(Object.fromEntries(x.filter((y) => !!y))); });
    return () => { vale = false; };
  }, [sel, root, nuvem]);
  const regras = useMemo(() => (sel ? soDoArquivo(sel.rules, textos) : []), [sel, textos]);
  const estados = sel ? estadosCom(regras, sel) : (['normal'] as Estado[]);
  const est = estados.includes(estado) ? estado : 'normal';
  const regra = sel ? escolherRegra(regras, sel, est) : null;
  const media = soCel || device === 'celular' ? '@media (max-width: 480px)' : undefined;
  const cssTxt = () => Object.entries(chg).map(([p, v]) => `${p}: ${v};`).join('\n  ');
  const pedirIA = () => {
    if (!sel) return;
    useChatUI.getState().ask(`Aplique esta mudança de estilo no código do projeto, do jeito que o projeto já faz (classe CSS, Tailwind ou estilo do componente), sem mexer em mais nada.\n\nElemento: <${sel.tag}${sel.id ? ` id="${sel.id}"` : ''}${sel.classes.length ? ` class="${sel.classes.join(' ')}"` : ''}>${sel.texto ? ` com o texto "${sel.texto}"` : ''}\n${sel.fonte ? `Arquivo provável: ${sel.fonte}\n` : ''}${media ? 'Vale só para celular (até 480px de largura).\n' : ''}\nNovo estilo:\n  ${cssTxt()}`);
  };
  const salvar = async () => {
    if (!sel || !n) return;
    if (!desktop?.proj || !root) { notify(regra ? `No app de desktop isto grava em ${regra.file.split('/').pop()} → ${regra.selector} { ${cssTxt().replace(/\n\s*/g, ' ')} }` : 'No app de desktop, com a pasta do projeto aberta, isto vira código salvo.'); return; }
    if (!regra) { pedirIA(); return; }
    setBusy(true);
    try {
      // arquivo da regra: caminho que o Vite informa, ou busca pelo seletor nos arquivos de estilo do projeto
      let file = nuvem ? '' : dentroDe(root, regra.file);
      if (!file) {
        const hits = await desktop.proj.search(root, regra.selector.split(',')[0].trim());
        const h = hits.find((x) => /\.(css|scss|less|pcss)$/.test(x.arquivo) && x.linha);
        if (!h) { setBusy(false); pedirIA(); notify('Não achei o arquivo CSS desta regra; deixei o pedido pronto para a IA aplicar.'); return; }
        file = h.arquivo;
      }
      const cur = await desktop.proj.read(root, file);
      if (!escritaNoArquivo(cur.texto, regra.selector, file)) { setBusy(false); pedirIA(); notify('Este estilo não está escrito no arquivo (deve vir do Tailwind). Deixei o pedido pronto para a IA mudar só este elemento.'); return; }
      const next = patchCss(cur.texto, regra.selector, chg, media);
      await desktop.proj.write(root, file, next, cur.mtime);
      setUltimo({ file, antes: cur.texto });
      notify(nuvem ? `Gravado no ramo do GitHub: ${file} (${regra.selector}). A prévia publicada atualiza sozinha em cerca de um minuto.` : `Salvo em ${file} (${regra.selector}${media ? ', só no celular' : ''}).`);
      const at = media ? next.lastIndexOf(regra.selector) : next.indexOf(regra.selector);
      window.dispatchEvent(new CustomEvent('trama:arquivo-gravado', { detail: { root, file, line: at < 0 ? 1 : next.slice(0, at).split('\n').length } }));
      setChg({});
      if (!nuvem) window.setTimeout(() => void run('window.__trama && window.__trama.clear()'), 700);
    } catch (e) { notify(fraseDoErro(e), 'erro'); }
    setBusy(false);
  };
  const desfazerNoCodigo = async () => {
    if (!ultimo || !desktop?.proj) return;
    setBusy(true);
    try {
      const cur = await desktop.proj.read(root, ultimo.file);
      await desktop.proj.write(root, ultimo.file, ultimo.antes, cur.mtime);
      window.dispatchEvent(new CustomEvent('trama:arquivo-gravado', { detail: { root, file: ultimo.file, line: 1 } }));
      notify(`Desfeito: ${ultimo.file} voltou a ser como era antes de salvar.`);
      setUltimo(null);
    } catch (e) { notify(fraseDoErro(e), 'erro'); }
    setBusy(false);
  };
  const grad = coresDoDegrade(val('background-image'));
  return (
    <aside className="ve nodrag nowheel" onKeyDown={(e) => e.stopPropagation()}>
      <header className="ve-hd"><b>Edição visual</b><button className="btn g i sm" title="Sair da edição visual" aria-label="Sair da edição visual" onClick={onClose}><Icon name="x" size={13} /></button></header>
      {falha ? <p className="ve-vazio">{falha}</p> : !sel ? <p className="ve-vazio">Clique em qualquer coisa na tela ao lado: um botão, um texto, um cartão.</p> : (
        <div className="ve-bd">
          <div className="ve-el"><code>{sel.tag}{sel.classes[0] ? '.' + sel.classes[0] : ''}</code><span>{chg.width ? px(chg.width) : sel.w} × {chg.height ? px(chg.height) : sel.h}</span><button className="btn g sm" title="Selecionar o elemento de fora (o que contém este)" onClick={() => void run('window.__trama.parent()')}>Pai</button></div>
          {sel.texto && <small className="ve-tx ell">"{sel.texto}"</small>}
          <h5>Tamanho <em>ou arraste as bolinhas na tela</em></h5>
          <div className="ve-g2">{num('width', 'Largura', 4000)}{num('height', 'Altura', 4000)}</div>
          <h5>Espaço por dentro</h5>
          <div className="ve-g4">{SIDES.map((s) => num(`padding-${s}`, SIDE_PT[s]))}</div>
          <h5>Espaço por fora</h5>
          <div className="ve-g4">{SIDES.map((s) => num(`margin-${s}`, SIDE_PT[s]))}</div>
          <div className="ve-g2">{num('gap', 'Entre os itens')}{num('border-radius', 'Cantos')}</div>
          <h5>Cores</h5>
          {cor('color', 'Texto')}
          {grad.length ? (
            <>
              <p className="ve-aviso">Este elemento usa degradê: a cor de fundo simples não aparece. Mude as cores do degradê:</p>
              {grad.map((c, i) => (
                <label className="ve-f ve-cor" key={i}><span>Degradê {i + 1}</span><input type="color" value={hex(c) || '#000000'} aria-label={`Cor ${i + 1} do degradê`} onChange={(e) => set('background-image', trocarCorDoDegrade(val('background-image'), i, e.target.value))} /><code>{hex(c) || c}</code></label>
              ))}
            </>
          ) : cor('background-color', 'Fundo')}
          <h5>Texto</h5>
          <div className="ve-g2">{num('font-size', 'Tamanho', 200)}<label className="ve-f"><span>Peso</span><select value={val('font-weight')} aria-label="Peso do texto" onChange={(e) => set('font-weight', e.target.value)}>{['300', '400', '500', '600', '700', '800'].map((w) => <option key={w} value={w}>{w}</option>)}</select></label></div>
          {estados.length > 1 && <label className="ve-f ve-est"><span>Estado</span><select value={est} aria-label="Estado do elemento" onChange={(e) => setEstado(e.target.value as Estado)}>{estados.map((x) => <option key={x} value={x}>{ESTADO_PT[x]}</option>)}</select></label>}
          <p className="ve-onde">{regra ? <>Vai salvar em <code>{regra.selector}</code>{media ? ' (só no celular)' : ''}<br /><small>{regra.file.split('?')[0].split('/').slice(-2).join('/') || 'arquivo de estilo do projeto'}</small>{n > 0 && <code className="ve-diff">{Object.entries(chg).map(([p, v]) => `+ ${p}: ${v.length > 46 ? v.slice(0, 44) + '…' : v};`).join('\n')}</code>}</> : 'Este elemento não usa uma regra de arquivo CSS (provavelmente Tailwind ou estilo no componente): o trama monta o pedido para a IA aplicar no lugar certo.'}</p>
        </div>
      )}
      <footer className="ve-ft">
        <label className="ve-chk"><input type="checkbox" checked={soCel || device === 'celular'} disabled={device === 'celular'} onChange={(e) => setSoCel(e.target.checked)} />Só no celular</label>
        <button className="btn sm" disabled={!n} onClick={() => { setChg({}); void run('window.__trama.clear()'); }}>Desfazer</button>
        {ultimo && !n && <button className="btn sm" disabled={busy} title={`Voltar ${ultimo.file} para como era antes de salvar`} onClick={() => void desfazerNoCodigo()}>Desfazer no código</button>}
        <button className="btn sm p" disabled={!n || busy} onClick={() => void salvar()}>{regra || !desktop ? `Salvar no código${n ? ` (${n})` : ''}` : 'Pedir para a IA aplicar'}</button>
      </footer>
    </aside>
  );
}
