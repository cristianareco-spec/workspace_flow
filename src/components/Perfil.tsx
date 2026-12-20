/**
 * Perfil da pessoa (0.24): pop-up que abre ao clicar num avatar. Mostra quem é, o papel, os marcadores,
 * os espaços em que trabalha (para abrir e acompanhar), o que fez por último e por onde conversar.
 *
 * Nada aqui é de enfeite: espaços, etapas e atividade vêm do que está guardado neste computador.
 * Quando o trama tiver sincronização de equipe, estes mesmos campos passam a vir da conta da empresa.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from './ui';
import { useConversas } from './Conversas';
import { usePerfil } from '../data/perfil';
import { useTrama } from '../data/store';
import { canManageTeam, roleOf, useEspacosVisiveis, useMyRole } from '../data/account';
import { COM_SERVICES } from '../data/services';
import { ROLE_LABEL, type StepData } from '../data/types';
import { fotoDePerfil, fotoValida } from '../data/foto';

const iniciais = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();

export function Perfil() {
  const aberto = usePerfil((s) => s.aberto);
  const fechar = usePerfil((s) => s.fechar);
  if (!aberto) return null;
  return <Cartao key={aberto.id} id={aberto.id} x={aberto.x} y={aberto.y} fechar={fechar} />;
}

function Cartao({ id, x, y, fechar }: { id: string; x: number; y: number; fechar: () => void }) {
  const p = useTrama((s) => s.people[id]);
  const me = useTrama((s) => s.me);
  const spaces = useEspacosVisiveis();
  const boards = useTrama((s) => s.boards);
  const activity = useTrama((s) => s.activity);
  const updatePerson = useTrama((s) => s.updatePerson);
  const navigate = useNavigate();
  const pode = canManageTeam(useMyRole()) || id === me;
  const caixa = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });
  const [nova, setNova] = useState('');

  // Posição: cabe sempre na janela. Mede a altura real (não a do efeito de entrada) e refaz quando o conteúdo muda.
  useLayoutEffect(() => {
    const el = caixa.current; if (!el) return;
    const por = () => {
      const w = el.offsetWidth, h = el.offsetHeight;
      setPos({ left: Math.max(12, Math.min(x - w / 2, window.innerWidth - w - 12)), top: Math.max(12, Math.min(y, window.innerHeight - h - 12)) });
    };
    por();
    const ro = new ResizeObserver(por); ro.observe(el);
    window.addEventListener('resize', por);
    return () => { ro.disconnect(); window.removeEventListener('resize', por); };
  }, [x, y]);
  useEffect(() => {
    const fora = (e: PointerEvent) => { if (!caixa.current?.contains(e.target as Node)) fechar(); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); fechar(); } };
    const t = window.setTimeout(() => window.addEventListener('pointerdown', fora, true), 0);
    window.addEventListener('keydown', esc, true);
    return () => { window.clearTimeout(t); window.removeEventListener('pointerdown', fora, true); window.removeEventListener('keydown', esc, true); };
  }, [fechar]);

  const trabalho = useMemo(() => spaces.filter((s) => !s.arquivado).map((s) => {
    const etapas = (boards[s.id]?.nodes ?? []).filter((n) => n.type === 'step' && (n.data as StepData).owner === id);
    return { s, dono: s.owner === id, etapas: etapas.length, prontas: etapas.filter((n) => (n.data as StepData).status === 'ok').length };
  }).filter((x) => x.dono || x.etapas), [spaces, boards, id]);
  const feitos = activity.filter((a) => a.who === id).slice(0, 4);
  const servicos = COM_SERVICES();
  const canal = servicos.find((s) => s.id === p?.canal);
  if (!p) return null;
  const tags = p.tags ?? [];
  const total = trabalho.reduce((t, w) => t + w.etapas, 0), prontas = trabalho.reduce((t, w) => t + w.prontas, 0);

  return (
    <div ref={caixa} className="perfil float pop" role="dialog" aria-label={`Perfil de ${p.name}`} style={pos}>
      <button className="btn g i sm perfil-x" aria-label="Fechar perfil" onClick={fechar}><Icon name="x" size={13} /></button>
      <FotoPerfil id={id} nome={p.name} foto={p.foto} pode={pode} onFoto={(foto) => updatePerson(id, { foto })} />
      <b className="perfil-nome">{p.name}</b>
      <span className="perfil-sub"><span className={`role-chip r-${roleOf(id)}`}><b>{ROLE_LABEL[roleOf(id)]}</b></span>{id === me && <span className="mono t3">VOCÊ</span>}</span>
      {pode
        ? <input className="perfil-campo" defaultValue={p.cargo ?? ''} placeholder="Cargo (ex.: Designer de produto)" aria-label="Cargo" onBlur={(e) => updatePerson(id, { cargo: e.target.value.trim() || undefined })} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') e.currentTarget.blur(); }} />
        : p.cargo && <span className="t2 perfil-cargo">{p.cargo}</span>}
      {pode
        ? <textarea className="perfil-campo perfil-sobre-ed" rows={1} ref={(el) => { if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`; } }} onInput={(e) => { const el = e.currentTarget; el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`; }} defaultValue={p.sobre ?? ''} placeholder="Uma linha sobre a pessoa: no que é boa, o que cuida" aria-label="Sobre" onBlur={(e) => updatePerson(id, { sobre: e.target.value.trim() || undefined })} onKeyDown={(e) => e.stopPropagation()} />
        : p.sobre && <p className="t2 perfil-sobre">{p.sobre}</p>}
      <div className="perfil-tags">
        {tags.map((t) => <span key={t} className="xtag c-cinza">{t}{pode && <button aria-label={`Tirar ${t}`} onClick={() => updatePerson(id, { tags: tags.filter((x) => x !== t) })}>×</button>}</span>)}
        {pode && tags.length < 8 && <input value={nova} onChange={(e) => setNova(e.target.value.slice(0, 24))} placeholder="+ marcador" aria-label="Novo marcador"
          onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter' && nova.trim() && !tags.includes(nova.trim())) { updatePerson(id, { tags: [...tags, nova.trim()] }); setNova(''); } }} />}
      </div>

      <div className="perfil-h">Trabalho <span className="mono t3">{total ? `${prontas}/${total} ETAPAS PRONTAS` : ''}</span></div>
      {trabalho.length === 0 && <p className="t3 perfil-vazio">Ainda não é responsável por nenhum espaço ou etapa.</p>}
      {trabalho.slice(0, 5).map(({ s, dono, etapas, prontas: ok }) => (
        <button key={s.id} className="perfil-esp" onClick={() => { fechar(); navigate(`/espacos/${s.id}`); }} title={`Abrir o espaço ${s.name}`}>
          <span className="ell"><b>{s.name}</b><small>{[dono ? 'dona do espaço' : '', etapas ? `${ok}/${etapas} etapas` : ''].filter(Boolean).join(' · ')}</small></span>
          {etapas > 0 && <i className="perfil-barra"><i style={{ width: `${(ok / etapas) * 100}%` }} /></i>}
          <Icon name="arrow" size={14} />
        </button>
      ))}

      {feitos.length > 0 && <>
        <div className="perfil-h">Fez por último</div>
        <ul className="perfil-feitos">{feitos.map((a, i) => <li key={i}><span className="t2">{a.what}</span> <b>{a.obj}</b><span className="mono t3"> · {a.when}</span></li>)}</ul>
      </>}

      <div className="perfil-h">Conversar</div>
      <div className="perfil-conv">
        <select value={p.canal ?? ''} disabled={!pode} aria-label="Por onde falar com a pessoa" onChange={(e) => updatePerson(id, { canal: e.target.value || undefined })}>
          <option value="">Escolher o canal…</option>
          {servicos.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <button className="btn p sm" disabled={!canal} onClick={() => { if (canal) { useConversas.getState().show(canal.id); fechar(); } }} title={canal ? `Abre o ${canal.name} no painel Conversas, com o seu login` : 'Escolha um canal primeiro'}><Icon name="chat" size={13} />Abrir conversa</button>
      </div>
    </div>
  );
}

/** Foto da pessoa: quem pode editar clica para escolher uma imagem (fica só neste computador). */
function FotoPerfil({ id, nome, foto, pode, onFoto }: { id: string; nome: string; foto?: string; pode: boolean; onFoto: (f: string | undefined) => void }) {
  const [erro, setErro] = useState('');
  const conteudo = fotoValida(foto) ? <img src={foto} alt="" draggable={false} /> : iniciais(nome) || id.slice(0, 2);
  if (!pode) return <span className="av perfil-av">{conteudo}</span>;
  return (
    <div className="perfil-foto">
      <label className="av perfil-av editavel" title="Trocar foto">
        {conteudo}
        <span className="perfil-foto-cam" aria-hidden><Icon name="camera" size={16} /></span>
        <input type="file" accept="image/png,image/jpeg,image/webp" aria-label={`Foto de ${nome}`} onChange={async (e) => {
          const arq = e.target.files?.[0]; e.target.value = '';
          if (!arq) return;
          try { setErro(''); onFoto(await fotoDePerfil(arq)); } catch (x) { setErro((x as Error).message); }
        }} />
      </label>
      {fotoValida(foto) && <button className="btn g sm" onClick={() => onFoto(undefined)}>Tirar foto</button>}
      {erro && <span className="perfil-foto-erro" role="alert">{erro}</span>}
    </div>
  );
}
