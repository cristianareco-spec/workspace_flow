import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { create } from 'zustand';
import { desktop, storeFile } from '../platform';
import { live } from '../ai/live';
import { insertNode } from '../ai/tools';
import { Icon } from './ui';
import { notify } from './Notice';

/**
 * Gravação de tela para aulas e tutoriais: escolhe tela ou janela, microfone e áudio do sistema,
 * conta 3-2-1, grava com pausa e salva o vídeo direto no canvas.
 */
type Phase = 'idle' | 'pick' | 'count' | 'rec' | 'paused' | 'saving';
type Source = { id: string; name: string; thumb: string; screen: boolean };

export const useRec = create<{ phase: Phase; start: () => void; set: (p: Phase) => void }>((set) => ({
  phase: 'idle',
  start: () => set((s) => (s.phase === 'idle' ? { phase: 'pick' } : {})),
  set: (phase) => set({ phase }),
}));

const supported = () => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia;

export function Recorder() {
  const { phase, set } = useRec();
  const [sources, setSources] = useState<Source[] | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const [mic, setMic] = useState(true);
  const [sys, setSys] = useState(true);
  const [count, setCount] = useState(3);
  const [secs, setSecs] = useState(0);
  const rec = useRef<MediaRecorder | null>(null);
  const streams = useRef<MediaStream[]>([]);
  const chunks = useRef<Blob[]>([]);
  const where = useRef<{ spaceId: string; stepId: string | null } | null>(null);
  const cancelled = useRef(false);
  const started = useRef(0);
  const pausedFor = useRef(0);
  const pausedAt = useRef(0);

  useEffect(() => {
    if (phase !== 'pick') return;
    if (!supported()) { notify('Este computador não permite gravar a tela por aqui.'); set('idle'); return; }
    where.current = live.ui.spaceId ? { spaceId: live.ui.spaceId, stepId: live.ui.stepId } : null;
    if (!desktop) { setSources([]); return; }
    setSources(null);
    desktop.rec.sources().then((l) => { setSources(l); setPick(l.find((s) => s.screen)?.id ?? l[0]?.id ?? null); }).catch(() => setSources([]));
  }, [phase, set]);

  // Cronômetro
  useEffect(() => {
    if (phase !== 'rec') return;
    const t = window.setInterval(() => setSecs(Math.floor((Date.now() - started.current - pausedFor.current) / 1000)), 250);
    return () => window.clearInterval(t);
  }, [phase]);

  const cleanup = () => {
    streams.current.forEach((s) => s.getTracks().forEach((t) => t.stop()));
    streams.current = [];
    rec.current = null;
  };

  const begin = async () => {
    try {
      if (desktop && pick) await desktop.rec.choose(pick);
      const screen = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: sys });
      streams.current = [screen];
      const tracks: MediaStreamTrack[] = [...screen.getVideoTracks()];
      const audio: MediaStream[] = [];
      if (screen.getAudioTracks().length) audio.push(screen);
      if (mic) {
        try {
          const m = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
          streams.current.push(m);
          audio.push(m);
        } catch { notify('Sem acesso ao microfone: gravando sem a sua voz.'); }
      }
      if (audio.length === 1) tracks.push(...audio[0].getAudioTracks());
      else if (audio.length > 1) {
        // Mistura microfone e som do sistema numa faixa só.
        const ctx = new AudioContext();
        const dest = ctx.createMediaStreamDestination();
        audio.forEach((s) => ctx.createMediaStreamSource(s).connect(dest));
        tracks.push(...dest.stream.getAudioTracks());
      }
      // Se a pessoa parar pelo aviso do sistema, salva o que já foi gravado.
      screen.getVideoTracks()[0].addEventListener('ended', () => { if (rec.current?.state !== 'inactive') rec.current?.stop(); });
      const type = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
      const r = new MediaRecorder(new MediaStream(tracks), { mimeType: type, videoBitsPerSecond: 6_000_000 });
      chunks.current = [];
      cancelled.current = false;
      r.ondataavailable = (e) => { if (e.data.size) chunks.current.push(e.data); };
      r.onstop = () => { void finish(); };
      rec.current = r;
      // Contagem antes de começar.
      set('count');
      for (let i = 3; i > 0; i--) { setCount(i); await new Promise((res) => setTimeout(res, 800)); }
      if (cancelled.current) { cleanup(); set('idle'); return; }
      r.start(1000);
      started.current = Date.now();
      pausedFor.current = 0;
      setSecs(0);
      set('rec');
    } catch (e) {
      cleanup();
      set('idle');
      if ((e as Error)?.name !== 'NotAllowedError') notify('Não consegui começar a gravação.');
    }
  };

  const finish = async () => {
    const r = rec.current;
    const blobs = chunks.current;
    const dur = Math.max(1, Math.round((Date.now() - started.current - pausedFor.current) / 1000));
    cleanup();
    if (cancelled.current || !blobs.length) { set('idle'); return; }
    set('saving');
    try {
      const name = `Gravação ${new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(/[/:]/g, '-')}.webm`;
      const url = await storeFile(new Blob(blobs, { type: r?.mimeType || 'video/webm' }), name);
      const id = insertNode({ type: 'media', width: 320, height: 210, data: { title: name.replace(/\.webm$/, ''), minutes: Math.max(1, Math.round(dur / 60)), seconds: dur, url } }, where.current ?? undefined);
      notify(id ? 'Gravação salva no canvas.' : 'Gravação salva. Abra um espaço para colocá-la no canvas.');
    } catch {
      notify('Não consegui salvar a gravação.');
    } finally {
      set('idle');
    }
  };

  const stop = () => { if (rec.current && rec.current.state !== 'inactive') rec.current.stop(); };
  const discard = () => { cancelled.current = true; if (rec.current && rec.current.state !== 'inactive') rec.current.stop(); else { cleanup(); set('idle'); } };
  const pause = () => {
    const r = rec.current;
    if (!r) return;
    if (r.state === 'recording') { r.pause(); pausedAt.current = Date.now(); set('paused'); }
    else if (r.state === 'paused') { r.resume(); pausedFor.current += Date.now() - pausedAt.current; set('rec'); }
  };
  const mmss = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;

  return (
    <>
      <AnimatePresence>
        {phase === 'pick' && (
          <motion.div className="dialog-back" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => { if (e.target === e.currentTarget) set('idle'); }}>
            <motion.div className="dialog float rec-pick" role="dialog" aria-label="Gravar tela" initial={{ opacity: 0, y: 10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: 0.98 }} transition={{ type: 'spring', stiffness: 420, damping: 34 }}>
              <div className="rec-hd">
                <span className="rec-ic"><Icon name="rec" /></span>
                <div className="grow">
                  <div style={{ fontWeight: 600, fontSize: 15 }}>Gravar tela</div>
                  <div className="t3" style={{ fontSize: 12.5 }}>O vídeo vai direto para o canvas, pronto para usar no treinamento.</div>
                </div>
                <button className="btn g i" aria-label="Fechar" onClick={() => set('idle')}><Icon name="x" /></button>
              </div>
              {desktop && (
                <div className="rec-grid">
                  {sources == null && Array.from({ length: 4 }).map((_, i) => <div key={i} className="rec-src skel" />)}
                  {sources?.map((s) => (
                    <button key={s.id} className={`rec-src ${pick === s.id ? 'on' : ''}`} onClick={() => setPick(s.id)} onDoubleClick={() => { setPick(s.id); void begin(); }}>
                      <img src={s.thumb} alt="" />
                      <span className="row" style={{ gap: 6, flexWrap: 'nowrap' }}><Icon name={s.screen ? 'monitor' : 'stack'} /><span className="ell">{s.name}</span></span>
                    </button>
                  ))}
                </div>
              )}
              <div className="rec-opts">
                <button className={`rec-opt ${mic ? 'on' : ''}`} aria-pressed={mic} onClick={() => setMic((v) => !v)}><Icon name="mic" />Microfone<span className="sw" /></button>
                <button className={`rec-opt ${sys ? 'on' : ''}`} aria-pressed={sys} onClick={() => setSys((v) => !v)}><Icon name="media" />Som do computador<span className="sw" /></button>
              </div>
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
                <button className="btn" onClick={() => set('idle')}>Cancelar</button>
                <button className="btn p" disabled={!!desktop && !pick} onClick={() => void begin()}><Icon name="rec" />Começar a gravar</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {phase === 'count' && (
          <motion.div className="rec-count" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.span key={count} initial={{ scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }}>{count}</motion.span>
            <button className="btn" onClick={discard}>Cancelar</button>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {(phase === 'rec' || phase === 'paused' || phase === 'saving') && (
          <motion.div className="rec-bar float" role="status" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}>
            <span className={`rec-dot ${phase === 'rec' ? 'live' : ''}`} />
            <span className="mono" style={{ minWidth: 44 }}>{phase === 'saving' ? 'Salvando…' : mmss}</span>
            {phase !== 'saving' && (
              <>
                <button className="btn g" onClick={pause}><Icon name={phase === 'paused' ? 'play' : 'pause'} />{phase === 'paused' ? 'Continuar' : 'Pausar'}</button>
                <button className="btn p" onClick={stop}><Icon name="ok" />Concluir</button>
                <button className="btn g i" aria-label="Descartar gravação" title="Descartar" onClick={discard}><Icon name="trash" /></button>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
