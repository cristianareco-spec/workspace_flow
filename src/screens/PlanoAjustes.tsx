import { useState } from 'react';
import { BotaoCarregando, IconePlano, MeuPlano } from '../components/plano';
import { notify } from '../components/Notice';
import { useTrama } from '../data/store';
import { CHAVE_LICENCA, useLicenca } from '../data/plano';
import { lerLicenca } from '../data/licenca';

/**
 * Ajustes → Meu plano (0.41). Só aparece com a cobrança ligada. O cartão é do kit; embaixo, a licença
 * que confirma o plano neste computador, sem servidor.
 */
export function PlanoAjustes() {
  const leitura = useLicenca((s) => s.leitura);
  const licenca = useTrama((s) => s.licenca);
  const setLicenca = useTrama((s) => s.setLicenca);
  const [texto, setTexto] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const ativar = async () => {
    setOcupado(true);
    const r = await lerLicenca(texto, CHAVE_LICENCA);
    setOcupado(false);
    if (!r.ok) { notify(r.motivo, 'erro'); return; }
    setLicenca(texto);
    setTexto('');
    notify(`Plano ${r.dados.plano} ativo${r.dados.para ? ` para ${r.dados.para}` : ''}.`, 'ok');
  };
  return (
    <section className="cfg-sec">
      <div>
        <h2 className="h2" style={{ fontSize: 20, lineHeight: '28px', margin: 0 }}>Meu plano</h2>
        <p className="t2" style={{ margin: '4px 0 0', fontSize: 14 }}>O que você assina e até quando. Mudar de plano nunca apaga nada.</p>
      </div>
      <MeuPlano />
      {leitura?.ok ? (
        <div className="kp-licenca">
          <IconePlano nome="chave" tam={18} />
          <span>Licença{leitura.dados.para ? ` de ${leitura.dados.para}` : ''}, conferida neste computador.</span>
          <button className="btn sm" onClick={() => { setLicenca(undefined); notify('Licença tirada. Nada foi apagado.', 'info'); }}>Tirar a licença</button>
        </div>
      ) : !!CHAVE_LICENCA && (
        <form className="kp-licenca" onSubmit={(e) => { e.preventDefault(); if (texto.trim() && !ocupado) void ativar(); }}>
          <IconePlano nome="chave" tam={18} />
          <label htmlFor="kp-lic">Recebeu uma licença? Cole aqui.</label>
          <input id="kp-lic" className="field" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="trama1…" spellCheck={false} autoComplete="off" />
          <BotaoCarregando carregando={ocupado} disabled={!texto.trim()}>Ativar</BotaoCarregando>
          {licenca && leitura && <small role="alert">{leitura.motivo}</small>}
        </form>
      )}
    </section>
  );
}
