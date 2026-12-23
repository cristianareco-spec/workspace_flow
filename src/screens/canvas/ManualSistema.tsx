/**
 * Manual do sistema: revisa o que o mapa levantou (tela por tela, elemento por elemento) e exporta
 * em HTML (central de ajuda sem internet), PDF e Word.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { IconName } from '../../components/icons';
import { Titulo } from '../../components/Titulo';
import { Icon } from '../../components/ui';
import { desktop, exportText } from '../../platform';
import { NOME_REGIAO, NOME_TIPO, chaveTela } from '../../data/mapear';
import { docManual, grupos, htmlManual, numerar, resumoManual, type Fotos, type ManualSis } from '../../data/manualSistema';
import type { Hotspot, MapaItem, MapaTela, TelaSis, WebTab } from '../../data/types';

const stop = (e: React.KeyboardEvent) => e.stopPropagation();
/** Onde o elemento fica na tela do sistema, desenhado: a barra do lado, a linha de cima, a janela por cima da outra. */
const ICONE_REGIAO: Record<string, IconName> = { menu: 'panel', topo: 'align-t', abas: 'folder', conteudo: 'grid', formulario: 'step', janela: 'stack', rodape: 'align-b' };
const slug = (s: string) => (s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'manual');

/** Desenha os números na foto (para o Word, que não mostra marcadores por cima da imagem). */
async function anotarFoto(src: string, m: MapaTela): Promise<string> {
  const img = new Image();
  await new Promise<void>((ok, erro) => { img.onload = () => ok(); img.onerror = () => erro(new Error('foto')); img.src = src; });
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
  const g = c.getContext('2d'); if (!g) return src;
  g.drawImage(img, 0, 0);
  const num = numerar(m);
  g.font = '700 13px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const i of m.itens) {
    const x = i.w > 0.45 ? i.x * c.width : Math.min(c.width - 14, (i.x + i.w) * c.width + 13), y = i.w > 0.45 ? i.y * c.height : (i.y + i.h / 2) * c.height, t = String(num.get(i.id)), r = t.length > 2 ? 14 : 11;
    g.beginPath(); g.arc(Math.max(r, x), Math.max(r, y), r, 0, Math.PI * 2); g.fillStyle = '#D93A17'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
    g.fillStyle = '#fff'; g.fillText(t, Math.max(r, x), Math.max(r, y) + 0.5);
  }
  return c.toDataURL('image/jpeg', 0.82);
}

export function ManualSistema({ nome, telas, tabs, autor, onChange, onNome, onClose }: { nome: string; telas: TelaSis[]; tabs: WebTab[]; autor?: string; onChange: (t: TelaSis[]) => void; onNome: (n: string) => void; onClose: () => void }) {
  const [sel, setSel] = useState(telas[0]?.id ?? '');
  const [foco, setFoco] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<MapaItem['tipo'] | ''>('');
  const [msg, setMsg] = useState('');
  const [fazendo, setFazendo] = useState('');
  const lista = useRef<HTMLDivElement>(null);
  const tela = telas.find((t) => t.id === sel) ?? telas[0];
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true); }, [onClose]);
  const num = useMemo(() => (tela ? numerar(tela.mapa) : new Map<string, number>()), [tela]);
  const upTela = (p: Partial<TelaSis>) => tela && onChange(telas.map((t) => (t.id === tela.id ? { ...t, ...p } : t)));
  const upMapa = (p: Partial<MapaTela>) => tela && upTela({ mapa: { ...tela.mapa, ...p } });
  const upItem = (id: string, p: Partial<MapaItem>) => tela && upMapa({ itens: tela.mapa.itens.map((i) => (i.id === id ? { ...i, ...p, rev: true } : i)) });
  const notasDe = (t: TelaSis): Hotspot[] => tabs.find((a) => a.url && chaveTela(a.url) === chaveTela(t.url))?.notes ?? [];
  const manual = (): ManualSis => ({ nome: nome || 'Sistema', em: Date.now(), autor, telas: telas.map((t) => ({ ...t, notes: notasDe(t) })) });
  const r = resumoManual({ nome, em: 0, telas });

  const fotos = async (anotar: boolean): Promise<Fotos> => {
    const out: Fotos = {};
    for (const t of telas) {
      if (out[t.mapa.foto] || !desktop?.live.arquivo) continue;
      try { const d = await desktop.live.arquivo(t.mapa.foto); out[t.mapa.foto] = anotar ? await anotarFoto(d, t.mapa) : d; } catch { /* a foto foi apagada do computador: o manual sai sem ela */ }
    }
    return out;
  };
  const exportar = async (tipo: 'html' | 'pdf' | 'doc') => {
    if (fazendo) return;
    setMsg(''); setFazendo(tipo === 'html' ? 'Montando a central de ajuda…' : tipo === 'pdf' ? 'Gerando o PDF…' : 'Gerando o Word…');
    try {
      const base = `manual-${slug(nome)}`;
      const m = manual();
      let salvo: string | null = null;
      if (tipo === 'doc') salvo = await exportText(`${base}.doc`, docManual(m, await fotos(true)), 'application/msword');
      else {
        const html = htmlManual(m, await fotos(false));
        if (tipo === 'html') salvo = await exportText(`${base}.html`, html, 'text/html');
        else if (desktop?.live.pdf) salvo = await desktop.app.exportFile(`${base}.pdf`, await desktop.live.pdf(html));
        else { setMsg('PDF só no aplicativo de computador. No navegador, exporte em HTML e use Imprimir → Salvar como PDF.'); return; }
      }
      const faltam = desktop?.live.arquivo ? 0 : telas.length;
      if (salvo) setMsg(`Manual salvo: ${salvo}${faltam ? ' (sem as fotos: elas ficam no aplicativo de computador)' : ''}`);
    } catch (e) { setMsg(`Não foi possível exportar: ${String((e as Error)?.message ?? e)}`); } finally { setFazendo(''); }
  };
  const focar = (id: string, rolar: 'lista' | 'foto') => {
    setFoco(id);
    const alvo = rolar === 'lista' ? lista.current?.querySelector(`[data-item="${id}"]`) : document.querySelector(`.ms-foto [data-mk="${id}"]`);
    alvo?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  if (!tela) return null;
  const tipos = (['botao', 'campo', 'opcao', 'filtro', 'aba', 'link', 'indicador', 'secao'] as const).filter((tp) => tela.mapa.itens.some((i) => i.tipo === tp));
  return (
    <div className="ms" role="dialog" aria-label="Manual do sistema">
      <div className="ms-top">
        <Icon name="book" size={18} />
        <div className="ms-nome"><input value={nome} placeholder="Nome do sistema" aria-label="Nome do sistema" onChange={(e) => onNome(e.target.value)} onKeyDown={stop} /><span>{r.telas} {r.telas === 1 ? 'tela' : 'telas'} · {r.itens} elementos · {r.revisados} com texto revisado por você</span></div>
        <span className="ms-grow" />
        {msg && <span className="ms-msg" role="status">{msg}</span>}
        <button className="btn p" disabled={!!fazendo} onClick={() => void exportar('html')} title="Um arquivo só, com menu, busca e filtros. Abre em qualquer navegador, sem internet."><Icon name="download" />{fazendo && /central/.test(fazendo) ? fazendo : 'Exportar HTML'}</button>
        <button className="btn g" disabled={!!fazendo} onClick={() => void exportar('pdf')}><Icon name="doc" />{fazendo && /PDF/.test(fazendo) ? fazendo : 'PDF'}</button>
        <button className="btn g" disabled={!!fazendo} onClick={() => void exportar('doc')}><Icon name="doc" />{fazendo && /Word/.test(fazendo) ? fazendo : 'Word'}</button>
        <button className="btn g" onClick={onClose} aria-label="Fechar o manual"><Icon name="x" />Fechar</button>
      </div>
      <div className="ms-body">
        <nav className="ms-telas" aria-label="Telas">
          {telas.map((t, k) => (
            <button key={t.id} className={t.id === tela.id ? 'on' : ''} onClick={() => { setSel(t.id); setFoco(null); setFiltro(''); }}>
              <i>{k + 1}</i><span>{t.title}</span><small>{t.mapa.itens.length}</small>
            </button>
          ))}
        </nav>
        <div className="ms-meio">
          <div className="ms-foto">
            <img src={tela.mapa.foto} alt={`Tela ${tela.title}`} draggable={false} />
            {tela.mapa.itens.filter((i) => !filtro || i.tipo === filtro).map((i) => (
              <button key={i.id} data-mk={i.id} className={`ms-mk${foco === i.id ? ' on' : ''}${i.w > 0.45 ? ' larga' : ''}`} title={i.nome} style={{ left: `${i.x * 100}%`, top: `${i.y * 100}%`, width: `${i.w * 100}%`, height: `${i.h * 100}%` }} onClick={() => focar(i.id, 'lista')}><b>{num.get(i.id)}</b></button>
            ))}
          </div>
          {tela.mapa.cortada && <p className="ms-aviso">Esta tela é mais comprida do que a foto: o fim dela não foi fotografado.</p>}
        </div>
        <div className="ms-lado" ref={lista}>
          <div className="ms-ficha">
            <input className="ms-titulo" value={tela.title} aria-label="Nome da tela" onChange={(e) => upTela({ title: e.target.value })} onKeyDown={stop} />
            <label><span>Quem usa esta tela</span><input value={tela.mapa.quem ?? ''} placeholder="Ex.: atendimento, financeiro, gerente" aria-label="Quem usa esta tela" onChange={(e) => upMapa({ quem: e.target.value || undefined })} onKeyDown={stop} /></label>
            <label><span>Para que serve</span><textarea rows={2} value={tela.mapa.resumo ?? ''} aria-label="Para que serve" onChange={(e) => upMapa({ resumo: e.target.value || undefined })} onKeyDown={stop} /></label>
            <label><span>Passo a passo (uma linha por passo)</span><textarea rows={3} value={tela.mapa.passos ?? ''} placeholder={'Abra o menu Clientes\nClique em Novo\nPreencha e salve'} aria-label="Passo a passo" onChange={(e) => upMapa({ passos: e.target.value || undefined })} onKeyDown={stop} /></label>
            <button className="ms-tirar" onClick={() => { const resto = telas.filter((t) => t.id !== tela.id); onChange(resto); setSel(resto[0]?.id ?? ''); if (!resto.length) onClose(); }}><Icon name="trash" size={13} /> Tirar esta tela do manual</button>
          </div>
          <div className="ms-filtros">
            <button className={!filtro ? 'on' : ''} onClick={() => setFiltro('')}>Tudo ({tela.mapa.itens.length})</button>
            {tipos.map((tp) => <button key={tp} className={filtro === tp ? 'on' : ''} onClick={() => setFiltro(tp)}>{NOME_TIPO[tp]} ({tela.mapa.itens.filter((i) => i.tipo === tp).length})</button>)}
          </div>
          {grupos(tela.mapa).map((g) => { const its = g.itens.filter((i) => !filtro || i.tipo === filtro); return its.length ? (
            <section key={g.regiao}>
              <Titulo n={4} icone={ICONE_REGIAO[g.regiao] ?? 'grid'}>{NOME_REGIAO[g.regiao] ?? 'Conteúdo'} <span className="tit-n">{its.length}</span></Titulo>
              {its.map((i) => (
                <div key={i.id} data-item={i.id} className={`ms-item${foco === i.id ? ' on' : ''}`} onFocusCapture={() => setFoco(i.id)}>
                  <button className="ms-n" title="Mostrar na foto" onClick={() => focar(i.id, 'foto')}>{num.get(i.id)}</button>
                  <div>
                    <div className="ms-item-h"><input value={i.nome} aria-label={`Nome do elemento ${num.get(i.id)}`} onChange={(e) => upItem(i.id, { nome: e.target.value })} onKeyDown={stop} /><em>{NOME_TIPO[i.tipo]}</em>{i.rev && <u title="Texto revisado por você">revisado</u>}
                      <button className="ms-x" aria-label={`Tirar ${i.nome} do manual`} title="Tirar do manual" onClick={() => upMapa({ itens: tela.mapa.itens.filter((x) => x.id !== i.id) })}><Icon name="x" size={12} /></button></div>
                    <textarea rows={2} value={i.texto} aria-label={`O que faz: ${i.nome}`} onChange={(e) => upItem(i.id, { texto: e.target.value })} onKeyDown={stop} />
                  </div>
                </div>
              ))}
            </section>
          ) : null; })}
        </div>
      </div>
    </div>
  );
}
