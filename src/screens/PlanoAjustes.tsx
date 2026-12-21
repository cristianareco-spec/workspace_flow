import { useState } from 'react';
import { Icon } from '../components/ui';
import type { IconName } from '../components/icons';
import { notify } from '../components/Notice';
import { LimitePlano } from '../components/LimitePlano';
import { useTrama } from '../data/store';
import { ativacaoDisponivel, CHAVE_LICENCA, usePlano } from '../data/plano';
import { lerLicenca } from '../data/licenca';
import { checar, NO_PRO, PLANOS } from '../data/planos';
import { LoginEmpresa } from './LoginEmpresa';
import { NoveloAvatar } from '../components/NoveloAvatar';
import { OFICIOS, oficio } from '../data/novelos';

/** Barra de uso: quanto do limite já foi. */
function Medidor({ icone, rotulo, usado, max }: { icone: IconName; rotulo: string; usado: number; max: number }) {
  const cheio = usado >= max;
  return (
    <div className={`pln-med${cheio ? ' cheio' : ''}`}>
      <span className="pln-med-hd"><Icon name={icone} size={14} /><b>{rotulo}</b><span className="t3">{usado} de {max}</span></span>
      <i aria-hidden><em style={{ width: `${Math.min(100, (usado / max) * 100)}%` }} /></i>
    </div>
  );
}

/** Ajustes → Plano (0.41): o plano de agora, o uso e o que o Pro acrescenta. A licença ativa o Pro sem servidor. */
export function PlanoAjustes() {
  const { id, uso, leitura, semLimite } = usePlano();
  const licenca = useTrama((s) => s.licenca);
  const setLicenca = useTrama((s) => s.setLicenca);
  const [texto, setTexto] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const g = PLANOS.gratis;
  const ativar = async () => {
    setOcupado(true);
    const r = await lerLicenca(texto, CHAVE_LICENCA);
    setOcupado(false);
    if (!r.ok) { notify(r.motivo, 'erro'); return; }
    setLicenca(texto);
    setTexto('');
    notify(`Pro ativado${r.dados.para ? ` para ${r.dados.para}` : ''}.`, 'ok');
  };
  return (
    <section className="cfg-sec">
      <div>
        <h2 className="h2" style={{ fontSize: 20, lineHeight: '28px', margin: 0 }}>Plano</h2>
        <p className="t2" style={{ margin: '4px 0 0', fontSize: 14 }}>{semLimite ? 'Na demonstração do navegador não há limite.' : 'O quadro é completo nos dois. O Pro é para a empresa crescer junto.'}</p>
      </div>
      <div className="pln-cards">
        <article className={`card pln-card${id === 'gratis' ? ' atual' : ''}`} aria-label="Plano Grátis">
          <header><b>Grátis</b>{id === 'gratis' && !semLimite && <span className="pln-seu">Seu plano</span>}</header>
          {id === 'gratis' ? <>
            <Medidor icone="grid" rotulo="Espaços ativos" usado={uso.espacos} max={g.espacos} />
            <Medidor icone="spark" rotulo="Novelos" usado={uso.novelos} max={g.novelos} />
          </> : <p className="t3 pln-uso">{g.espacos === 1 ? '1 espaço ativo' : `Até ${g.espacos} espaços ativos`} e {g.novelos} novelos. Você usa {uso.espacos} {uso.espacos === 1 ? 'espaço' : 'espaços'} e {uso.novelos} {uso.novelos === 1 ? 'novelo' : 'novelos'}.</p>}
          <ul className="pln-lista">
            <li><Icon name="user" size={14} />Só você entra no app</li>
            <li><Icon name="ok" size={14} />Quadro, pipes, cronograma e IA completos</li>
            <li><Icon name="ok" size={14} />Espaços arquivados não contam</li>
          </ul>
        </article>
        <article className={`card pln-card pro${id === 'pro' ? ' atual' : ''}`} aria-label="Plano Pro">
          <header><b>Pro</b>{id === 'pro' && <span className="pln-seu">Seu plano</span>}</header>
          <ul className="pln-lista pln-pro">
            {NO_PRO.map((x) => <li key={x.titulo}><span className="pln-ic"><Icon name={x.icone as IconName} size={15} /></span><span><b>{x.titulo}</b><small>{x.texto}</small></span></li>)}
          </ul>
          {id === 'pro' && leitura?.ok ? (
            <div className="pln-ativa">
              <NoveloAvatar a={(oficio('despachante') ?? OFICIOS[0]).avatar} tam={40} humor="feliz" titulo="Novelo feliz: Pro ativo" />
              <span><Icon name="ok" size={14} />Ativo{leitura.dados.para ? ` para ${leitura.dados.para}` : ''}{leitura.dados.ate ? ` · vale até ${new Date(leitura.dados.ate).toLocaleDateString('pt-BR')}` : ''}</span>
              <button className="btn sm" onClick={() => { setLicenca(undefined); notify('Licença tirada. O plano voltou para o Grátis; nada foi apagado.', 'info'); }}>Tirar a licença</button>
            </div>
          ) : ativacaoDisponivel && (
            <form className="pln-form" onSubmit={(e) => { e.preventDefault(); if (texto.trim() && !ocupado) void ativar(); }}>
              <label className="t3" htmlFor="pln-lic">Cole a licença que você recebeu</label>
              <div className="row" style={{ gap: 8 }}>
                <input id="pln-lic" className="field" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="trama1…" spellCheck={false} autoComplete="off" />
                <button className="btn p" disabled={!texto.trim() || ocupado}>Ativar</button>
              </div>
              {licenca && leitura && !leitura.ok && <small className="pln-erro" role="alert">{leitura.motivo}</small>}
            </form>
          )}
        </article>
      </div>
      <p className="t3 pln-nota">Passar de plano nunca apaga nada. No Grátis, o que já existe continua aberto; só criar coisa nova acima do limite pede o Pro.</p>
    </section>
  );
}

/** Login da empresa: é da equipe, então só no Pro. */
export function LoginEmpresaPlano() {
  const { id, semLimite } = usePlano();
  const motivo = checar('equipe', id, { espacos: 0, novelos: 0 }, semLimite);
  return motivo ? <section className="cfg-sec"><LimitePlano recurso="equipe" motivo="O login da empresa é para a equipe entrar com a conta da empresa. É do plano Pro." /></section> : <LoginEmpresa />;
}
