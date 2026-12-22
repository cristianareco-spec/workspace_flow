/** Ajuda: guia visual de cada recurso (para que serve, passo a passo, dicas e possibilidades). */
import { asset } from '../config';
import { Fragment, useEffect, useState } from 'react';
import { PageHeader, Shell } from '../components/Shell';
import { Icon } from '../components/ui';
import { GUIA } from '../docs/guia';
import { abrirBoasvindas } from './boasvindasLoja';
import { abrirPreparo } from '../data/preparoStore';

/** Versões cujos tópicos aparecem como novidade no topo da lista. */
const NOVAS = ['0.37', '0.38', '0.39', '0.40', '0.41'];
/** Novidades no topo, da versão mais nova para a mais antiga; o resto na ordem do guia (0.29.1). */
const ORDEM = [
  ...GUIA.filter((x) => NOVAS.includes(x.version)).sort((a, b) => NOVAS.indexOf(b.version) - NOVAS.indexOf(a.version)),
  ...GUIA.filter((x) => !NOVAS.includes(x.version)),
];

export default function Ajuda() {
  const [id, setId] = useState(() => location.hash.slice(1) || ORDEM[0].id);
  useEffect(() => { history.replaceState(null, '', `#${id}`); document.getElementById('guia-main')?.scrollTo({ top: 0 }); }, [id]);
  const t = ORDEM.find((x) => x.id === id) ?? ORDEM[0];
  // 0.21: busca nos tópicos (título, resumo, passos e dicas), sem diferenciar acentos.
  const [q, setQ] = useState('');
  const norm = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const termo = norm(q.trim());
  const pos = ORDEM.indexOf(t), ant = ORDEM[pos - 1], prox = ORDEM[pos + 1];
  const lista = termo ? ORDEM.filter((x) => norm([x.title, x.what, ...x.steps, ...(x.tips ?? []), ...(x.ideas ?? [])].join(' ')).includes(termo)) : ORDEM;
  return (
    <Shell>
      <PageHeader title="Guia de uso" icon="book" />
      <div className="guia">
        <nav className="cfg-nav" aria-label="Tópicos">
          <button className="guia-bv" onClick={() => abrirBoasvindas()} title="Reabre o passo a passo da primeira abertura"><Icon name="spark" /><span className="guia-nav-t">Primeiros passos</span></button>
          <button className="guia-bv" onClick={() => abrirPreparo()} title="Acha, instala e abre a conta dos agentes deste computador"><Icon name="terminal" /><span className="guia-nav-t">Preparar os agentes</span></button>
          <label className="guia-busca"><Icon name="search" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar na ajuda" aria-label="Buscar na ajuda" onKeyDown={(e) => { if (e.key === 'Enter' && lista[0]) setId(lista[0].id); }} /></label>
          <span className="lbl mono t3">{termo ? `${lista.length} ${lista.length === 1 ? 'TÓPICO' : 'TÓPICOS'}` : NOVAS.includes(lista[0]?.version) ? 'NOVIDADES' : 'RECURSOS'}</span>
          {termo && !lista.length && <span className="t3" style={{ padding: '4px 10px', fontSize: 13 }}>Nada encontrado. Tente outra palavra.</span>}
          {lista.map((x, i) => (
            <Fragment key={x.id}>
              {!termo && i > 0 && NOVAS.includes(lista[i - 1].version) && !NOVAS.includes(x.version) && <span className="lbl mono t3 guia-sep">TODOS OS RECURSOS</span>}
              <button className={x.id === id ? 'on' : ''} aria-current={x.id === id ? 'page' : undefined} onClick={() => setId(x.id)}>
                <Icon name={x.icon} /><span className="guia-nav-t">{x.title}</span>{NOVAS.includes(x.version) && <span className="guia-new">novo</span>}
              </button>
            </Fragment>
          ))}
        </nav>
        <article id="guia-main" className="guia-main">
          <div className="guia-hero">
            <span className="guia-ic"><Icon name={t.icon} className="lg" /></span>
            <div>
              <span className="guia-ver mono">DESDE A VERSÃO {t.version}</span>
              <h2 className="guia-titulo">{t.title}</h2>
              <p className="guia-lead">{t.what}</p>
            </div>
          </div>
          {t.img && <figure className="guia-shot"><img src={asset(t.img)} alt={t.imgAlt ?? t.title} /></figure>}
          <div className="guia-cols">
            <section className="card guia-card">
              <h3><Icon name="list" />Passo a passo</h3>
              <ol className="guia-steps">{t.steps.map((s, i) => <li key={i}><b>{i + 1}</b><span>{s}</span></li>)}</ol>
            </section>
            <div className="guia-side">
              {t.keys && (
                <section className="card guia-card">
                  <h3><Icon name="keyboard" />Atalhos</h3>
                  <div className="guia-keys">{t.keys.map(([k, v]) => <span key={k}><span className="kbd">{k}</span>{v}</span>)}</div>
                </section>
              )}
              {t.tips && (
                <section className="card guia-card">
                  <h3><Icon name="spark" />Dicas</h3>
                  <ul className="guia-list">{t.tips.map((s, i) => <li key={i}>{s}</li>)}</ul>
                </section>
              )}
              {t.ideas && (
                <section className="card guia-card">
                  <h3><Icon name="target" />Possibilidades</h3>
                  <div className="guia-chips">{t.ideas.map((s, i) => <span key={i} className="tag">{s}</span>)}</div>
                </section>
              )}
            </div>
          </div>
          <nav className="guia-pe" aria-label="Outros tópicos">
            {ant ? <button onClick={() => setId(ant.id)}><small>Anterior</small><span>{ant.title}</span></button> : <span />}
            {prox ? <button className="prox" onClick={() => setId(prox.id)}><small>Próximo</small><span>{prox.title}</span></button> : <span />}
          </nav>
        </article>
      </div>
    </Shell>
  );
}
