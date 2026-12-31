/** Exportar só esta jornada (0.48), no painel de estilo do card. O resultado aparece na própria linha. */
import { useState } from 'react';
import { Icon } from '../../components/ui';
import type { JornadaData } from '../../data/jornada';
import { exportarJornada, FORMATOS_JORNADA, type FormatoJornada } from './jornadaSaidas';

export function SaidasJornada({ d }: { d: JornadaData }) {
  const [indo, setIndo] = useState<FormatoJornada | null>(null), [dito, setDito] = useState('');
  const vai = async (f: FormatoJornada) => { setIndo(f); setDito(''); try { setDito((await exportarJornada(d, f)) ?? ''); } catch (e) { setDito(`Não deu para exportar. ${String((e as Error)?.message ?? '')}`.trim()); } finally { setIndo(null); } };
  return (
    <div className="sp-row"><div className="sp-lb">Exportar só esta jornada</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{FORMATOS_JORNADA.map((f) => <button key={f.id} className="btn sm" title={f.dica} disabled={!!indo} onClick={() => vai(f.id)}>{f.id.startsWith('copiar') && <Icon name="copy" />}{indo === f.id ? 'Gerando…' : f.nome}</button>)}</div>
      <div role="status" className="t3" style={{ fontSize: 12, overflowWrap: 'anywhere' }}>{dito}</div>
    </div>
  );
}
