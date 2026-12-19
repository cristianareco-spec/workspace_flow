import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTrama } from '../../data/store';
import { useEspacosVisiveis } from '../../data/account';
import { KIND } from '../../data/types';
import { Icon } from '../../components/ui';
import { criarSim, limites, montarRede, passo, posicoes, vizinhos, type RedeGuardada, type Sim } from '../../graph/rede';

type Cam = { x: number; y: number; k: number };
const NOME_TIPO = (t: string) => (t === 'espaco' ? 'Espaço' : t === 'pessoa' ? 'Pessoa' : t === 'phase' ? 'Fase' : (KIND as Record<string, { label: string }>)[t]?.label ?? 'Elemento');
const raio = (tipo: string, grau: number) => (tipo === 'espaco' ? 9 : tipo === 'pessoa' ? 6 : 2.6 + Math.sqrt(grau) * 1.5);

/** O espaço visto como rede de pontos ligados. Desenho em canvas, forças calculadas por nós. */
export function RedeView({ spaceId, onAbrir }: { spaceId: string; onAbrir: (espaco: string, quadro: string, ref: string) => void }) {
  const spaces = useEspacosVisiveis();
  const boards = useTrama((s) => s.boards);
  const people = useTrama((s) => s.people);
  const [tudo, setTudo] = useState(false);
  const [pessoas, setPessoas] = useState(true);
  const [busca, setBusca] = useState('');
  const [sel, setSel] = useState<number | null>(null);
  const rede = useMemo(() => montarRede(spaces, boards, people, { so: tudo ? undefined : spaceId, pessoas }), [spaces, boards, people, tudo, spaceId, pessoas]);
  const viz = useMemo(() => vizinhos(rede), [rede]);
  const achados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return q ? new Set(rede.nos.map((n, i) => (n.rotulo.toLowerCase().includes(q) ? i : -1)).filter((i) => i >= 0)) : null;
  }, [busca, rede]);
  const tipos = useMemo(() => {
    const c = new Map<string, number>();
    for (const n of rede.nos) c.set(n.tipo, (c.get(n.tipo) ?? 0) + 1);
    return [...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, 7);
  }, [rede]);

  const cv = useRef<HTMLCanvasElement>(null);
  const sim = useRef<Sim | null>(null);
  const cam = useRef<Cam>({ x: 0, y: 0, k: 1 });
  const livre = useRef(false); // a pessoa já moveu a câmera: paramos de enquadrar sozinhos
  const hover = useRef(-1);
  const st = useRef({ sel, achados, rede, viz });
  st.current = { sel, achados, rede, viz };
  const pedir = useRef<() => void>(() => {});
  const salvar = useRef<() => void>(() => {});
  const soltar = useRef<() => void>(() => {});
  const [fixos, setFixos] = useState(0);

  const enquadrar = useCallback(() => {
    const c = cv.current, s = sim.current;
    if (!c || !s) return;
    const l = limites(s), w = c.clientWidth, h = c.clientHeight;
    const k = Math.min(2.2, Math.max(0.03, Math.min((w - 120) / Math.max(l.x1 - l.x0, 60), (h - 230) / Math.max(l.y1 - l.y0, 60))));
    cam.current = { k, x: w / 2 - ((l.x0 + l.x1) / 2) * k, y: h / 2 + 26 - ((l.y0 + l.y1) / 2) * k };
  }, []);

  useEffect(() => {
    const c = cv.current;
    if (!c) return;
    // a rede reabre como a pessoa deixou (posições guardadas só neste computador)
    const chave = `trama:rede:${tudo ? '*' : spaceId}`;
    let guardadas: RedeGuardada | undefined;
    try { guardadas = JSON.parse(localStorage.getItem(chave) ?? 'null') ?? undefined; if (guardadas && typeof guardadas.p !== 'object') guardadas = undefined; } catch { guardadas = undefined; }
    const veio = !!guardadas && rede.nos.length > 0 && rede.nos.filter((n) => guardadas!.p[n.id]).length / rede.nos.length >= 0.7;
    sim.current = criarSim(rede, guardadas);
    const guardar = () => { try { if (sim.current && rede.nos.length <= 6000) localStorage.setItem(chave, JSON.stringify(posicoes(rede, sim.current))); } catch { /* sem espaço: segue sem guardar */ } };
    salvar.current = guardar;
    soltar.current = () => { const s = sim.current; if (!s) return; s.fixo.fill(0); s.alfa = 0.6; try { localStorage.removeItem(chave); } catch { /* nada a apagar */ } setFixos(0); pedir.current(); };
    setFixos(sim.current.fixo.reduce((t, v) => t + v, 0));
    livre.current = false;
    setSel(null);
    const ctx = c.getContext('2d')!;
    const css = getComputedStyle(c);
    const cor = (v: string, pad: string) => css.getPropertyValue(v).trim() || pad;
    const cores = new Map<string, string>();
    const corDe = (tipo: string) => {
      let v = cores.get(tipo);
      if (!v) {
        const k = tipo === 'espaco' ? '--text' : tipo === 'pessoa' ? '--k-milestone' : `--k-${tipo}`;
        v = cor(k, '') || cor('--text-3', '#999');
        cores.set(tipo, v);
      }
      return v;
    };
    const texto = cor('--text', '#111'), fio = cor('--line', '#888'), fundo = cor('--canvas', '#fff'), acento = cor('--accent-line', '#36c');
    let quadro = 0, vivo = true, parado = 0;

    const desenhar = () => {
      const s = sim.current!;
      const { rede: r, sel: sl, achados: ac, viz: vz } = st.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = c.clientWidth, h = c.clientHeight;
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const { x: ox, y: oy, k } = cam.current;
      const foco = hover.current >= 0 ? hover.current : sl ?? -1;
      const perto = foco >= 0 ? new Set([foco, ...vz[foco]]) : null;
      // ligações: primeiro as fracas, num traço só (rápido com milhares)
      ctx.lineWidth = 1;
      for (const passe of [0, 1] as const) {
        ctx.beginPath();
        for (const e of s.elos) {
          const forte = e.tipo === 'liga' || e.tipo === 'subtela' || e.tipo === 'mencao';
          if ((passe === 1) !== forte) continue;
          const ax = s.x[e.a] * k + ox, ay = s.y[e.a] * k + oy, bx = s.x[e.b] * k + ox, by = s.y[e.b] * k + oy;
          if ((ax < 0 && bx < 0) || (ax > w && bx > w) || (ay < 0 && by < 0) || (ay > h && by > h)) continue;
          ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
        }
        ctx.strokeStyle = fio;
        ctx.globalAlpha = (passe ? 0.9 : 0.2) * (perto || ac ? 0.6 : 1);
        ctx.stroke();
      }
      if (perto) {
        ctx.beginPath();
        for (const e of s.elos) {
          if (e.tipo === 'pertence' || (e.a !== foco && e.b !== foco)) continue;
          ctx.moveTo(s.x[e.a] * k + ox, s.y[e.a] * k + oy); ctx.lineTo(s.x[e.b] * k + ox, s.y[e.b] * k + oy);
        }
        ctx.strokeStyle = acento; ctx.globalAlpha = 0.95; ctx.lineWidth = 1.6; ctx.stroke();
      }
      // pontos
      const rot: number[] = [];
      for (let i = 0; i < s.n; i++) {
        const px = s.x[i] * k + ox, py = s.y[i] * k + oy;
        if (px < -20 || px > w + 20 || py < -20 || py > h + 20) continue;
        const n = r.nos[i];
        const rr = Math.max(1.1, raio(n.tipo, n.grau) * Math.min(1.6, Math.max(0.45, Math.sqrt(k))));
        const aceso = ac ? ac.has(i) : perto ? perto.has(i) : true;
        ctx.globalAlpha = aceso ? 1 : 0.34;
        ctx.fillStyle = corDe(n.tipo);
        ctx.beginPath(); ctx.arc(px, py, rr, 0, 6.2832); ctx.fill();
        if (i === sl || i === hover.current) { ctx.globalAlpha = 1; ctx.strokeStyle = texto; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(px, py, rr + 3, 0, 6.2832); ctx.stroke(); }
        if (aceso && (n.tipo === 'espaco' || n.tipo === 'pessoa' || i === foco || (perto && perto.has(i)) || (ac && ac.size <= 40) || k > 0.9 || (k > 0.45 && n.grau >= 3))) rot.push(i);
      }
      ctx.globalAlpha = 1; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      // rótulos: os mais importantes primeiro, e nenhum por cima de outro
      const peso = (i: number) => (i === foco ? 1e6 : r.nos[i].tipo === 'espaco' ? 1e5 : r.nos[i].tipo === 'pessoa' ? 5e4 : 0) + (perto && perto.has(i) ? 1e4 : 0) + r.nos[i].grau;
      rot.sort((a, b) => peso(b) - peso(a));
      const caixas: number[] = [];
      let postos = 0;
      for (const i of rot) {
        if (postos >= 260) break;
        const n = r.nos[i];
        const px = s.x[i] * k + ox, py = s.y[i] * k + oy + raio(n.tipo, n.grau) * Math.min(1.6, Math.max(0.45, Math.sqrt(k))) + 4;
        const centro = n.tipo === 'espaco';
        ctx.font = `${centro ? 600 : 500} ${centro ? 13 : 11}px ${css.fontFamily}`;
        const t = n.rotulo.length > 34 ? n.rotulo.slice(0, 33) + '…' : n.rotulo;
        const lw = ctx.measureText(t).width / 2 + 4, x0 = px - lw, x1 = px + lw, y1 = py + (centro ? 17 : 14);
        let livreAqui = true;
        for (let c2 = 0; c2 < caixas.length; c2 += 4) if (x0 < caixas[c2 + 2] && x1 > caixas[c2] && py < caixas[c2 + 3] && y1 > caixas[c2 + 1]) { livreAqui = false; break; }
        if (!livreAqui && i !== foco) continue;
        caixas.push(x0, py, x1, y1); postos++;
        ctx.lineWidth = 3; ctx.strokeStyle = fundo; ctx.strokeText(t, px, py);
        ctx.fillStyle = texto; ctx.fillText(t, px, py);
      }
    };
    const laco = () => {
      if (!vivo) return;
      quadro = 0;
      const s = sim.current!;
      const e = passo(s);
      if (!livre.current) enquadrar();
      desenhar();
      parado = e < 0.004 && s.preso < 0 ? parado + 1 : 0;
      if (parado < 30) quadro = requestAnimationFrame(laco);
    };
    pedir.current = () => { parado = 0; if (!quadro && vivo) quadro = requestAnimationFrame(laco); };
    // aquecimento: a rede já aparece arrumada, sem ficar pulando na frente da pessoa
    const calma = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const aquece = veio ? 0 : Math.min(calma ? 500 : 140, Math.max(40, Math.round(600000 / Math.max(rede.nos.length, 1))));
    for (let i = 0; i < aquece; i++) passo(sim.current);
    if (calma) sim.current.alfa = 0.02;
    pedir.current();
    const ro = new ResizeObserver(() => pedir.current());
    ro.observe(c);
    return () => { guardar(); vivo = false; cancelAnimationFrame(quadro); ro.disconnect(); };
  }, [rede, enquadrar, tudo, spaceId]);
  useEffect(() => { pedir.current(); }, [sel, achados]);

  const noEm = (cx: number, cy: number) => {
    const s = sim.current, c = cv.current;
    if (!s || !c) return -1;
    const b = c.getBoundingClientRect(), { x: ox, y: oy, k } = cam.current;
    const mx = cx - b.left, my = cy - b.top;
    let melhor = -1, dm = 14 * 14;
    for (let i = 0; i < s.n; i++) {
      const dx = s.x[i] * k + ox - mx, dy = s.y[i] * k + oy - my, d = dx * dx + dy * dy;
      if (d < dm) { dm = d; melhor = i; }
    }
    return melhor;
  };
  const arrasto = useRef<{ no: number; x: number; y: number; andou: boolean } | null>(null);
  const zoom = (f: number, cx?: number, cy?: number) => {
    const c = cv.current!; const b = c.getBoundingClientRect();
    const mx = cx == null ? b.width / 2 : cx - b.left, my = cy == null ? b.height / 2 : cy - b.top;
    const { x, y, k } = cam.current, nk = Math.min(6, Math.max(0.02, k * f));
    cam.current = { k: nk, x: mx - ((mx - x) / k) * nk, y: my - ((my - y) / k) * nk };
    livre.current = true; pedir.current();
  };
  useEffect(() => {
    const c = cv.current; if (!c) return;
    const roda = (e: WheelEvent) => { e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.0016), e.clientX, e.clientY); };
    c.addEventListener('wheel', roda, { passive: false });
    return () => c.removeEventListener('wheel', roda);
  }, []);

  const abrir = (i: number) => { const n = rede.nos[i]; if (n?.quadro && n.ref) onAbrir(n.espaco, n.quadro, n.ref); else if (n?.tipo === 'espaco') onAbrir(n.espaco, n.espaco, ''); };
  const escolhido = sel != null ? rede.nos[sel] : null;
  const ligacoes = rede.elos.filter((e) => e.tipo !== 'pertence').length;
  const vazio = rede.nos.length <= 1;

  return (
    <div className="rede grid-bg">
      <canvas ref={cv} className="rede-cv" role="img" tabIndex={0}
        aria-label={`Rede com ${rede.nos.length} pontos e ${ligacoes} ligações. Use a busca para achar um ponto.`}
        onPointerDown={(e) => { const no = noEm(e.clientX, e.clientY); arrasto.current = { no, x: e.clientX, y: e.clientY, andou: false }; e.currentTarget.setPointerCapture(e.pointerId); if (no >= 0 && sim.current) sim.current.preso = no; }}
        onPointerMove={(e) => {
          const a = arrasto.current, s = sim.current;
          if (!a || !s) { const h = noEm(e.clientX, e.clientY); if (h !== hover.current) { hover.current = h; e.currentTarget.style.cursor = h >= 0 ? 'pointer' : 'grab'; pedir.current(); } return; }
          const dx = e.clientX - a.x, dy = e.clientY - a.y;
          if (!a.andou && Math.hypot(dx, dy) < 4) return;
          a.andou = true; a.x = e.clientX; a.y = e.clientY;
          if (a.no >= 0) { s.x[a.no] += dx / cam.current.k; s.y[a.no] += dy / cam.current.k; s.alfa = Math.max(s.alfa, 0.35); }
          else { cam.current = { ...cam.current, x: cam.current.x + dx, y: cam.current.y + dy }; }
          livre.current = true; pedir.current();
        }}
        onPointerUp={() => { const a = arrasto.current; arrasto.current = null; if (sim.current) sim.current.preso = -1; if (a?.andou && a.no >= 0 && sim.current) { sim.current.fixo[a.no] = 1; setFixos((n) => n + 1); salvar.current(); } if (a && !a.andou) setSel(a.no >= 0 ? a.no : null); pedir.current(); }}
        onPointerLeave={() => { if (hover.current >= 0) { hover.current = -1; pedir.current(); } }}
        onDoubleClick={(e) => { const no = noEm(e.clientX, e.clientY); if (no >= 0) abrir(no); }}
        onKeyDown={(e) => { if (e.key === '+' || e.key === '=') zoom(1.25); else if (e.key === '-') zoom(0.8); else if (e.key === 'Enter' && sel != null) abrir(sel); else if (e.key === 'Escape') setSel(null); }} />

      <div className="rede-topo float">
        <label className="rede-busca"><Icon name="search" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar ponto" aria-label="Buscar ponto na rede" />
          {achados && <span className="mono t3">{achados.size}</span>}
        </label>
        <span className="seg">
          <button className={!tudo ? 'on' : ''} onClick={() => setTudo(false)}>Este espaço</button>
          <button className={tudo ? 'on' : ''} onClick={() => setTudo(true)}>Todos os espaços</button>
        </span>
        <label className="rede-chk"><input type="checkbox" checked={pessoas} onChange={(e) => setPessoas(e.target.checked)} />Pessoas</label>
      </div>

      <div className="rede-leg float" aria-label="Legenda">
        <span className="mono t3">{rede.nos.length} {rede.nos.length === 1 ? 'PONTO' : 'PONTOS'} · {ligacoes} {ligacoes === 1 ? 'LIGAÇÃO' : 'LIGAÇÕES'}</span>
        {tipos.map(([t, q]) => (
          <span key={t} className="rede-leg-i"><i style={{ background: t === 'espaco' ? 'var(--text)' : t === 'pessoa' ? 'var(--k-milestone)' : `var(--k-${t}, var(--text-3))` }} />{NOME_TIPO(t)}<b className="mono t3">{q}</b></span>
        ))}
      </div>

      <div className="rede-zoom float row">
        <button className="btn g i" aria-label="Diminuir zoom" onClick={() => zoom(0.8)}><Icon name="minus" /></button>
        <button className="btn g i" aria-label="Aumentar zoom" onClick={() => zoom(1.25)}><Icon name="plus" /></button>
        <button className="btn g i" aria-label="Ajustar à tela" onClick={() => { livre.current = false; enquadrar(); pedir.current(); }}><Icon name="fit" /></button>
        {fixos > 0 && <button className="btn g sm" title="Os pontos que você arrastou ficam onde você deixou. Soltar devolve todos ao arranjo automático." onClick={() => soltar.current()}><Icon name="unlock" />Soltar pontos</button>}
      </div>

      {vazio && (
        <div className="rede-vazio">
          <b>Ainda não há o que ligar</b>
          <span className="t2">Crie cards, notas e etapas no Mapa. Cada um vira um ponto aqui, e cada ligação vira um fio.</span>
        </div>
      )}

      {escolhido && sel != null && (
        <aside className="rede-painel float" aria-label="Ponto escolhido">
          <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
            <span className="mono t3">{NOME_TIPO(escolhido.tipo)}{tudo && escolhido.espaco ? ` · ${spaces.find((s) => s.id === escolhido.espaco)?.name ?? ''}` : ''}</span>
            <button className="btn g i sm" aria-label="Fechar" onClick={() => setSel(null)}><Icon name="x" /></button>
          </div>
          <b className="rede-painel-t">{escolhido.rotulo}</b>
          {escolhido.tipo !== 'pessoa' && <button className="btn p" onClick={() => abrir(sel)}>{escolhido.tipo === 'espaco' ? 'Abrir o espaço' : 'Abrir no mapa'}</button>}
          <span className="mono t3">{viz[sel].length} {viz[sel].length === 1 ? 'LIGAÇÃO' : 'LIGAÇÕES'}</span>
          <div className="rede-viz">
            {viz[sel].slice(0, 60).map((j) => (
              <button key={j} onClick={() => setSel(j)}><i style={{ background: rede.nos[j].tipo === 'pessoa' ? 'var(--k-milestone)' : `var(--k-${rede.nos[j].tipo}, var(--text-3))` }} />{rede.nos[j].rotulo}</button>
            ))}
            {viz[sel].length === 0 && <span className="t3" style={{ fontSize: 12 }}>Este ponto ainda não tem ligação.</span>}
          </div>
        </aside>
      )}
    </div>
  );
}
