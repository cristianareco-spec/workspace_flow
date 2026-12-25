/** O resumo escrito pela IA conectada, com a logo de verdade dela se mexendo enquanto lê. Ela recebe só o resultado pronto. */
import { useEffect, useRef, useState } from 'react';
import { umaVez, type Resposta } from '../../ai/umaVez';
import { fraseDoErro } from '../../data/voz';
import { AgenteVivo } from '../AgenteVivo';
import { Markdown } from '../Markdown';
import { TextoAnimado } from '../MarcaMotion';
import { Titulo } from '../Titulo';
import { Icon } from '../ui';

type Estado = { quem?: Pick<Resposta, 'nome' | 'icone'>; texto?: string; erro?: string };
export function ResumoIA({ pedido, velho, onOutro, onFechar }: { pedido: string; /** O sistema foi olhado de novo depois deste texto. */ velho: boolean; onOutro: () => void; onFechar: () => void }) {
  const [e, setE] = useState<Estado>({}), vez = useRef(0), parar = useRef<() => void>(() => undefined);
  const pede = async () => {
    const esta = ++vez.current, vale = () => esta === vez.current; parar.current(); setE({});
    const r = await umaVez(pedido, 'dg').catch((x: unknown) => ({ erro: fraseDoErro(x, 'chamar a IA') })); if (!vale()) { if (!('erro' in r)) r.parar(); return; } if ('erro' in r) { setE({ erro: r.erro }); return; }
    const quem = { nome: r.nome, icone: r.icone }; parar.current = r.parar; setE({ quem });
    try { const texto = (await r.texto).trim(); if (vale()) setE(texto ? { quem, texto } : { quem, erro: 'A IA não respondeu nada. Tente de novo.' }); } catch (x) { if (vale()) setE({ quem, erro: fraseDoErro(x, 'ler a resposta da IA') }); } finally { if (vale()) parar.current = () => undefined; }
  };
  // pede uma vez, quando o cartão abre; fechar no meio interrompe a IA
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void pede(); return () => { vez.current++; parar.current(); }; }, []);
  const lendo = !e.texto && !e.erro;
  return (
    <section className={`dg-ia${lendo ? ' lendo' : ''}`} aria-label="Resumo da IA" aria-busy={lendo}>
      <Titulo tom={e.quem ? 'agente' : 'ia'} icone="spark" marca={e.quem && <AgenteVivo a={e.quem.icone} size={20} />} lado={<button className="btn g i sm" onClick={onFechar} aria-label="Fechar o resumo da IA"><Icon name="x" size={13} /></button>}>{e.quem?.nome ?? 'Resumo da IA'}</Titulo>
      {lendo && <p role="status"><TextoAnimado texto={e.quem ? 'Lendo o que o Debug achou.' : 'Chamando a IA conectada.'} /></p>}
      {e.erro && <p className="dg-erro" role="alert">{e.erro} <button className="btn sm" onClick={() => void pede()}><Icon name="reload" size={12} />Tentar de novo</button></p>}
      {e.texto && velho && <p className="dg-velho"><span>Escrito antes da última conferida.</span><button className="btn sm" onClick={onOutro}><Icon name="reload" size={12} />Atualizar</button></p>}
      {e.texto && <Markdown text={e.texto} />}
    </section>
  );
}
