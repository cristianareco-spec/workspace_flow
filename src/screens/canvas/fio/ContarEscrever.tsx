/** A história do quadro (0.43): contar (para quem assiste) e escrever (para quem monta). O fio com nós é a linha do tempo dela. */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Icon } from '../../../components/ui';
import { Titulo } from '../../../components/Titulo';
import type { Historia, PassoHistoria } from '../../../data/puxarFio';
import { Bola } from './Novelo';
import { useFoco } from './useFoco';

const tituloDe = (p: PassoHistoria, nome: (id: string) => string) => p.titulo || nome(p.alvo);

export function Contar({ h, vivos, i, nome, toca, dura, ir, sair, porFases, escrever }: {
  h: Historia; vivos: PassoHistoria[]; i: number; nome: (id: string) => string; toca: boolean; dura: number; ir: (i: number, toca?: boolean) => void; sair: () => void; porFases?: () => void; escrever?: () => void;
}) {
  const foco = useFoco<HTMLDivElement>(), p = vivos[i], fim = i >= vivos.length - 1, parte = vivos.length > 1 ? i / (vivos.length - 1) : 1;
  return (
    <div className="float cv-float pf-conta" ref={foco} tabIndex={-1} role="group" aria-label={`História: ${h.nome}`}>
      <div className="pf-linha" style={{ '--ate': parte } as CSSProperties}>
        <i className="pf-la-h" /><span className="pf-anda" style={{ left: `${parte * 100}%` }}><Bola tam={24} /></span>
        {vivos.map((x, k) => <button key={x.id} type="button" className={k === i ? 'aqui' : k < i ? 'foi' : ''} style={{ left: `${vivos.length > 1 ? (k / (vivos.length - 1)) * 100 : 100}%` }} aria-label={`Passo ${k + 1}: ${tituloDe(x, nome)}`} aria-current={k === i ? 'step' : undefined} title={tituloDe(x, nome)} onClick={() => ir(k)} />)}
      </div>
      <div className="pf-fala" aria-live="polite"><div key={p.id}><Titulo n={2} grande tom="voce" marca={<b className="pf-num">{i + 1}</b>}>{tituloDe(p, nome)}</Titulo>{p.texto && <p>{p.texto}</p>}</div></div>
      <div className="pf-manda">
        <button type="button" className="btn g i" aria-label="Passo anterior" title="Anterior (←)" aria-disabled={!i} onClick={() => i > 0 && ir(i - 1)}><Icon name="chev-l" /></button>
        <button type="button" className="btn i pf-toca" aria-label={toca ? 'Pausar' : 'Contar sozinho'} title={`${toca ? 'Pausar' : fim ? 'Contar de novo' : 'Contar sozinho'} (P)`} onClick={() => (toca ? ir(i, false) : ir(fim ? 0 : i, true))}>{toca && <i key={p.id} className="pf-anel" style={{ '--dura': `${dura}ms` } as CSSProperties} />}<Icon name={toca ? 'pause' : fim ? 'reload' : 'play'} /></button>
        <button type="button" className="btn g i" aria-label="Próximo passo" title="Próximo (→)" aria-disabled={fim} onClick={() => !fim && ir(i + 1)}><Icon name="chev-r" /></button>
        <span>{i + 1} de {vivos.length}</span>
        <span className="pf-nomeh" title={h.nome}>{h.nome}</span>
        {porFases && <button type="button" className="btn g" onClick={porFases}><Icon name="camadas" />Ver por fases</button>}
        {escrever && <button type="button" className="btn g" onClick={escrever}><Icon name="pen" />Editar</button>}
        <button type="button" className="btn" onClick={sair}>Sair<span className="kbd">Esc</span></button>
      </div>
    </div>
  );
}

export function Escrever({ h, guardadas, rascunho, atual, vivos, existe, nome, readOnly, guardar, ir, contar, abrir, apagar, pedirIA, sair }: {
  h?: Historia; guardadas: readonly Historia[]; rascunho: boolean; atual?: string; vivos: PassoHistoria[]; /** Ainda está no quadro, mesmo que escondido. */ existe: (id: string) => boolean; nome: (id: string) => string; readOnly: boolean;
  guardar: (h: Historia) => void; ir: (id: string) => void; contar: () => void; abrir: (id: string) => void; apagar: (id: string) => void; pedirIA: () => void; sair: () => void;
}) {
  const foco = useFoco<HTMLElement>(), [certeza, setCerteza] = useState(false), lista = useRef<HTMLOListElement>(null);
  useEffect(() => { setCerteza(false); }, [h?.id]);
  useEffect(() => { lista.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' }); }, [atual]);
  if (!h) return null;
  const passo = (id: string, muda: Partial<PassoHistoria>) => guardar({ ...h, passos: h.passos.map((p) => (p.id === id ? { ...p, ...muda } : p)) });
  const move = (k: number, para: number) => { const l = [...h.passos], [p] = l.splice(k, 1); l.splice(para, 0, p); guardar({ ...h, passos: l }); };
  const tira = (k: number) => { const l = h.passos.filter((_, j) => j !== k), vai = l[Math.max(0, k - 1)]; if (!l.length) { apagar(h.id); return; } guardar({ ...h, passos: l }); if (h.passos[k].id === atual) ir(vai.id); };
  return (
    <aside ref={foco} tabIndex={-1} className="float cv-float pf-ficha pf-escreve" aria-label="História do quadro">
      <Titulo n={2} grande marca={<Bola tam={34} />} dica={rascunho ? 'Sugestão, ainda não guardada' : 'Guardada neste quadro'} lado={<button type="button" className="btn g i" aria-label="Fechar a história" title="Fechar (Esc)" onClick={sair}><Icon name="x" /></button>}>História do quadro</Titulo>
      {guardadas.length > 1 && <div className="pf-abas" role="tablist" aria-label="Histórias deste quadro">{guardadas.map((x) => <button key={x.id} type="button" role="tab" aria-selected={x.id === h.id} className={x.id === h.id ? 'on' : ''} onClick={() => abrir(x.id)}>{x.nome}</button>)}</div>}
      <input className="field pf-nome" key={`${h.id}${h.nome}`} defaultValue={h.nome} readOnly={readOnly} maxLength={80} aria-label="Nome da história" placeholder="Nome da história" onBlur={(e) => { const v = e.currentTarget.value.trim(); if (v && v !== h.nome) guardar({ ...h, nome: v }); else e.currentTarget.value = h.nome; }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
      <ol className="pf-fila pf-passos" ref={lista}>
        {h.passos.map((p, k) => {
          const aqui = p.id === atual, fora = !vivos.some((x) => x.id === p.id), sumiu = fora && !existe(p.alvo);
          return (
            <li key={p.id} className={`${aqui ? 'aqui' : ''}${sumiu ? ' sumiu' : fora ? ' oculto' : ''}`} aria-current={aqui ? 'step' : undefined}>
              {aqui && !readOnly ? (
                <div className="pf-campo">
                  <input className="field" key={`t${p.id}${p.titulo}`} defaultValue={p.titulo} maxLength={120} aria-label="Título do passo" placeholder={nome(p.alvo)} onBlur={(e) => { const v = e.currentTarget.value.trim(); if (v !== p.titulo) passo(p.id, { titulo: v }); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
                  <textarea className="field" key={`x${p.id}${p.texto}`} defaultValue={p.texto} maxLength={600} rows={3} aria-label="O que dizer neste passo" placeholder="O que dizer aqui" onBlur={(e) => { const v = e.currentTarget.value.trim(); if (v !== p.texto) passo(p.id, { texto: v }); }} />
                  <div className="pf-mexe">
                    <button type="button" className="btn g i" aria-label="Subir o passo" title="Subir" disabled={!k} onClick={() => move(k, k - 1)}><Icon name="chev-d" style={{ transform: 'scaleY(-1)' }} /></button>
                    <button type="button" className="btn g i" aria-label="Descer o passo" title="Descer" disabled={k === h.passos.length - 1} onClick={() => move(k, k + 1)}><Icon name="chev-d" /></button>
                    <button type="button" className="btn g i" aria-label="Tirar o passo" title="Tirar da história" onClick={() => tira(k)}><Icon name="trash" /></button>
                  </div>
                </div>
              ) : <button type="button" onClick={() => !fora && ir(p.id)} title={sumiu ? 'O elemento foi apagado do quadro. Este passo não aparece.' : fora ? 'O elemento está recolhido ou fora da rolagem. O passo volta quando ele aparecer.' : undefined}>{tituloDe(p, nome)}{fora && !sumiu && <small>Escondido no quadro</small>}</button>}
              {sumiu && !readOnly && <button type="button" className="btn g i pf-tira" aria-label="Tirar o passo" title="Tirar da história" onClick={() => tira(k)}><Icon name="trash" /></button>}
            </li>
          );
        })}
      </ol>
      {!readOnly && <p className="pf-dica">Clique num elemento do quadro para ele entrar depois do passo aberto.</p>}
      <footer>
        <button type="button" className="btn p" disabled={!vivos.length} onClick={contar}><Icon name="play" />Contar</button>
        {!readOnly && rascunho && <button type="button" className="btn" onClick={() => guardar(h)}><Icon name="ok" />Guardar</button>}
        {!readOnly && <button type="button" className="btn" onClick={pedirIA} title="A IA reescreve os textos, sem mudar o quadro"><Icon name="spark" />Escrever com a IA</button>}
        {!readOnly && !rascunho && <button type="button" className={`btn g${certeza ? ' pf-certeza' : ' i'}`} aria-label="Apagar a história" title="Apagar a história" onClick={() => (certeza ? apagar(h.id) : setCerteza(true))} onBlur={() => setCerteza(false)}><Icon name="trash" />{certeza && 'Apagar mesmo?'}</button>}
      </footer>
    </aside>
  );
}
