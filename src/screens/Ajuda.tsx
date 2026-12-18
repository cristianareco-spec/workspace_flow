/** Ajuda: guia visual de cada recurso (para que serve, passo a passo, dicas e possibilidades). */
import { asset } from '../config';
import { useEffect, useState } from 'react';
import { PageHeader, Shell } from '../components/Shell';
import { Icon } from '../components/ui';
import { GUIA } from '../docs/guia';

export default function Ajuda() {
  const [id, setId] = useState(() => location.hash.slice(1) || GUIA[0].id);
  useEffect(() => { history.replaceState(null, '', `#${id}`); document.getElementById('guia-main')?.scrollTo({ top: 0 }); }, [id]);
  const t = GUIA.find((x) => x.id === id) ?? GUIA[0];
  return (
    <Shell>
      <PageHeader title="Guia de uso" />
      <div className="guia">
        <nav className="cfg-nav" aria-label="Tópicos">
          <span className="lbl mono t3">RECURSOS</span>
          {GUIA.map((x) => (
            <button key={x.id} className={x.id === id ? 'on' : ''} onClick={() => setId(x.id)}>
              <Icon name={x.icon} />{x.title}{x.version === '0.11' && <span className="guia-new">novo</span>}
            </button>
          ))}
        </nav>
        <article id="guia-main" className="guia-main">
          <div className="guia-hero">
            <span className="guia-ic"><Icon name={t.icon} className="lg" /></span>
            <div>
              <h2 className="h2" style={{ margin: 0, fontSize: 24 }}>{t.title}</h2>
              <p className="t2" style={{ margin: '6px 0 0', fontSize: 15, maxWidth: 640 }}>{t.what}</p>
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
          <p className="t3 mono" style={{ fontSize: 11 }}>DESDE A VERSÃO {t.version}</p>
        </article>
      </div>
    </Shell>
  );
}
