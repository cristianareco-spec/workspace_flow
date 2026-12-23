/**
 * Boletim de atualização: o que mudou no sistema entre o levantamento de antes e o de agora.
 * A tela responde a uma pergunta só: "o que eu preciso avisar à equipe?". Por isso mostra apenas as telas
 * que mudaram, com o antes e o agora lado a lado, e deixa o instrutor reescrever ou dispensar cada ponto.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Rotulo, Titulo } from '../../components/Titulo';
import { Icon } from '../../components/ui';
import { Estado } from '../../components/MarcaMotion';
import { desktop, exportText } from '../../platform';
import { NOME_MUD, compararSistema, perguntas, vazio, type AjustesBol, type BolTela, type Mudanca, type Referencia } from '../../data/boletim';
import { COR_MUD, htmlBoletim } from '../../data/boletimHtml';
import type { Fotos } from '../../data/manualSistema';
import type { MapaItem, TelaSis } from '../../data/types';

const stop = (e: React.KeyboardEvent) => e.stopPropagation();
const slug = (s: string) => (s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'sistema');
const dia = (em: number) => new Date(em).toLocaleDateString('pt-BR');
const ESTADO: Record<BolTela['estado'], [string, string]> = { nova: ['Tela nova', 'novo'], mudou: ['Mudou', 'mudou'], saiu: ['Saiu do sistema', 'saiu'] };
const caixa = (i: MapaItem) => ({ left: `${i.x * 100}%`, top: `${i.y * 100}%`, width: `${i.w * 100}%`, height: `${i.h * 100}%` });

function Foto({ lado, t, quando, foco, onFoco }: { lado: 'antes' | 'agora'; t: BolTela; quando: number; foco: string | null; onFoco: (k: string) => void }) {
  const m = lado === 'antes' ? t.antes : t.depois;
  if (!m) return null;
  return (
    <figure className={`bo-fig ${lado}`}>
      <figcaption><b>{lado === 'antes' ? 'Antes' : 'Agora'}</b>{dia(quando)}</figcaption>
      <div className="bo-foto">
        <img src={m.foto} alt={`${lado === 'antes' ? 'Tela antes' : 'Tela agora'}: ${t.title}`} draggable={false} />
        {t.mudancas.map((x, k) => { const i = lado === 'antes' ? x.antes : x.item; if (!i || (lado === 'antes' && x.tipo === 'regra')) return null;
          return <button key={x.k} data-mk={x.k} className={`bo-mk ${COR_MUD(x.tipo)}${foco === x.k ? ' on' : ''}${i.w > 0.45 ? ' larga' : ''}`} style={caixa(i)} title={`${NOME_MUD[x.tipo]}: ${x.nome}`} aria-label={`Ponto ${k + 1}, ${NOME_MUD[x.tipo]}: ${x.nome}`} onClick={() => onFoco(x.k)}><b>{k + 1}</b></button>; })}
      </div>
    </figure>
  );
}

export function Boletim({ nome, base, telas, ajustes, autor, onAjustes, onConcluir, onClose }: { nome: string; base: Referencia; telas: TelaSis[]; ajustes: AjustesBol; autor?: string; onAjustes: (a: AjustesBol) => void; onConcluir: () => void; onClose: () => void }) {
  const bol = useMemo(() => compararSistema(base, telas, ajustes), [base, telas, ajustes]);
  const [sel, setSel] = useState('');
  const [foco, setFoco] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [fazendo, setFazendo] = useState('');
  const [concluindo, setConcluindo] = useState(false);
  const tela = bol.telas.find((t) => t.k === sel) ?? bol.telas[0];
  const nProva = useMemo(() => perguntas(bol).length, [bol]);
  const fora = ajustes.fora ?? [];
  const raiz = useRef<HTMLDivElement>(null); const btConcluir = useRef<HTMLButtonElement>(null);
  useEffect(() => { raiz.current?.focus(); }, []);
  useEffect(() => { if (concluindo) btConcluir.current?.focus(); }, [concluindo]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true); }, [onClose]);
  // ao escolher um ponto, as duas fotos rolam até ele
  useEffect(() => { if (!foco) return; document.querySelectorAll<HTMLElement>(`.bo-foto [data-mk="${CSS.escape(foco)}"]`).forEach((mk) => { const c = mk.closest<HTMLElement>('.bo-fig'); if (c) c.scrollTop = Math.max(0, mk.offsetTop - c.clientHeight / 2); }); }, [foco]);
  const nota = (m: Mudanca, texto: string) => onAjustes({ ...ajustes, notas: { ...(ajustes.notas ?? {}), [m.k]: texto } });
  const dispensar = (k: string) => { onAjustes({ ...ajustes, fora: [...fora, k] }); setFoco(null); };

  const fotos = async (): Promise<Fotos> => {
    const out: Fotos = {};
    for (const t of bol.telas) for (const m of [t.antes, t.depois]) {
      if (!m || out[m.foto] || !desktop?.live.arquivo) continue;
      try { out[m.foto] = await desktop.live.arquivo(m.foto); } catch { /* a foto foi apagada do computador: o boletim sai sem ela */ }
    }
    return out;
  };
  const exportar = async (tipo: 'html' | 'pdf') => {
    if (fazendo) return;
    setMsg(''); setFazendo(tipo === 'html' ? 'Montando o boletim…' : 'Gerando o PDF…');
    try {
      const arq = `boletim-${slug(nome)}`;
      const html = htmlBoletim(bol, { nome: nome || 'Sistema', autor, recado: ajustes.recado }, await fotos());
      let salvo: string | null = null;
      if (tipo === 'html') salvo = await exportText(`${arq}.html`, html, 'text/html');
      else if (desktop?.live.pdf) salvo = await desktop.app.exportFile(`${arq}.pdf`, await desktop.live.pdf(html));
      else { setMsg('PDF só no aplicativo de computador. Exporte em HTML e use Imprimir → Salvar como PDF.'); return; }
      if (salvo) setMsg(`Boletim salvo: ${salvo}`);
    } catch (e) { setMsg(`Não foi possível exportar: ${String((e as Error)?.message ?? e)}`); } finally { setFazendo(''); }
  };
  const t = bol.total;
  const nums: [number, string, string][] = [[t.telasMudaram, t.telasMudaram === 1 ? 'tela mudou' : 'telas mudaram', 'mudou'], [t.telasNovas, t.telasNovas === 1 ? 'tela nova' : 'telas novas', 'novo'], [t.novo, t.novo === 1 ? 'elemento novo' : 'elementos novos', 'novo'], [t.renomeado + t.movido + t.regra, 'nome, lugar ou regra', 'mudou'], [t.saiu + t.telasSairam, t.saiu + t.telasSairam === 1 ? 'saiu' : 'saíram', 'saiu']];
  return (
    <div className="ms bo" role="dialog" aria-modal="true" aria-label="Boletim de atualização" tabIndex={-1} ref={raiz}>
      <div className="ms-top">
        <Icon name="flag" size={18} />
        <div className="ms-nome"><b>O que mudou no {nome || 'sistema'}</b><span>De {dia(bol.de)} para {dia(bol.para)} · {bol.iguais} {bol.iguais === 1 ? 'tela igual ficou' : 'telas iguais ficaram'} de fora</span></div>
        <span className="ms-grow" />
        {msg && <span className="ms-msg" role="status">{msg}</span>}
        <button className="btn p" disabled={!!fazendo || vazio(bol)} onClick={() => void exportar('html')} title="Um arquivo só, com antes e depois e a prova rápida. Abre em qualquer navegador, sem internet."><Icon name="download" />{fazendo && /boletim/.test(fazendo) ? fazendo : 'Exportar HTML'}</button>
        <button className="btn g" disabled={!!fazendo || vazio(bol)} onClick={() => void exportar('pdf')}><Icon name="doc" />{fazendo && /PDF/.test(fazendo) ? fazendo : 'PDF'}</button>
        <button className="btn g" onClick={() => setConcluindo(true)} title="Quando a equipe já foi avisada: o mapa de agora vira a referência para a próxima atualização"><Icon name="check" />Concluir</button>
        <button className="btn g" onClick={onClose} aria-label="Fechar o boletim"><Icon name="x" />Fechar</button>
      </div>
      {concluindo && (
        <div className="bo-confirma" role="alertdialog" aria-label="Concluir o boletim">
          <span><b>Concluir o boletim?</b> A comparação com {dia(bol.de)} é descartada{t.telasSairam ? `, ${t.telasSairam === 1 ? 'a tela que saiu deixa' : 'as telas que saíram deixam'} o manual` : ''} e o mapa de agora vira a referência. Exporte antes, se ainda não exportou.</span>
          <button className="btn p" ref={btConcluir} onClick={onConcluir}>Concluir boletim</button><button className="btn g" onClick={() => setConcluindo(false)}>Voltar</button>
        </div>
      )}
      <div className="bo-body">
        <aside className="bo-lado">
          <div className="bo-nums">{nums.map(([n, l, c]) => <div key={l} className={`bo-num ${n ? c : 'z'}`}><b>{n}</b><span>{l}</span></div>)}</div>
          <label className="bo-recado"><Rotulo icone="chat">Recado para a equipe</Rotulo><textarea rows={4} value={ajustes.recado ?? ''} placeholder="Ex.: O sistema atualiza na segunda. Leiam e façam a prova até sexta." aria-label="Recado para a equipe" onChange={(e) => onAjustes({ ...ajustes, recado: e.target.value || undefined })} onKeyDown={stop} /></label>
          <Titulo n={4} icone="monitor">Telas no boletim <span className="tit-n">{bol.telas.length}</span></Titulo>
          <nav className="bo-telas" aria-label="Telas que mudaram">
            {bol.telas.map((x) => (
              <button key={x.k} className={x.k === tela?.k ? 'on' : ''} onClick={() => { setSel(x.k); setFoco(null); }}>
                <span>{x.title}</span><em className={`bo-tg ${ESTADO[x.estado][1]}`}>{x.estado === 'mudou' ? `${x.mudancas.length} ${x.mudancas.length === 1 ? 'ponto' : 'pontos'}` : ESTADO[x.estado][0]}</em>
              </button>
            ))}
          </nav>
          <p className="bo-prova"><Icon name="target" size={14} />{nProva ? `O arquivo exportado leva uma prova de ${nProva} ${nProva === 1 ? 'pergunta' : 'perguntas'}: a pessoa vê a tela nova e clica no lugar certo.` : 'Sem prova: não há ponto novo em que dê para clicar.'}</p>
          {fora.length > 0 && <button className="bo-volta" onClick={() => onAjustes({ ...ajustes, fora: [] })}>Trazer de volta {fora.length === 1 ? 'o ponto dispensado' : `os ${fora.length} pontos dispensados`}</button>}
        </aside>
        {!tela ? (
          <Estado tipo={fora.length ? 'vazio' : 'feito'} titulo={fora.length ? 'Nada no boletim.' : 'Nenhuma mudança.'} texto={fora.length ? 'Você tirou todos os pontos. Use “Trazer de volta”, à esquerda, se foi sem querer.' : `As telas levantadas estão iguais às de ${dia(bol.de)}. Quando o sistema atualizar, use “Mapear sistema” de novo: o que mudar aparece aqui.`} />
        ) : (<>
          <div className="bo-meio">
            <header className="bo-hd"><em className={`bo-tg ${ESTADO[tela.estado][1]}`}>{ESTADO[tela.estado][0]}</em><h3>{tela.title}</h3>
              <button className="bo-fora" onClick={() => dispensar(tela.k)} title="Tira esta tela inteira do boletim">Tirar do boletim</button></header>
            <div className={`bo-figs${tela.antes && tela.depois ? '' : ' uma'}`}>
              <Foto lado="antes" t={tela} quando={bol.de} foco={foco} onFoco={setFoco} />
              <Foto lado="agora" t={tela} quando={tela.depois?.em ?? bol.para} foco={foco} onFoco={setFoco} />
            </div>
          </div>
          <div className="bo-pontos">
            {tela.estado === 'nova' && <p className="bo-lead">Esta tela não existia no levantamento anterior. Ela tem {tela.depois?.itens.length ?? 0} elementos e já está no Manual, com tudo explicado.</p>}
            {tela.estado === 'saiu' && <p className="bo-lead">O sistema não abre mais esta tela. No recado, diga à equipe onde passou a ser feito o que se fazia aqui.</p>}
            {tela.estado === 'mudou' && <Titulo n={4} icone="flag">O que mudou nesta tela <span className="tit-n">{tela.mudancas.length}</span></Titulo>}
            {tela.mudancas.map((m, k) => (
              <div key={m.k} className={`bo-ponto ${COR_MUD(m.tipo)}${foco === m.k ? ' on' : ''}`} onFocusCapture={() => setFoco(m.k)}>
                <button className="bo-n" title="Mostrar nas fotos" onClick={() => setFoco(m.k)}>{k + 1}</button>
                <div>
                  <div className="bo-ponto-h"><em className={`bo-tg ${COR_MUD(m.tipo)}`}>{NOME_MUD[m.tipo]}</em>{m.geral && <em className="bo-tg geral" title="A mesma mudança aparece nestas telas; entra no boletim uma vez só">em {m.geral} telas</em>}<b>{m.de && <><s>{m.de}</s> → </>}{m.nome}</b>
                    <button className="ms-x" aria-label={`Não é mudança: ${m.nome}`} title="Não é mudança: tirar do boletim" onClick={() => dispensar(m.k)}><Icon name="x" size={12} /></button></div>
                  <textarea rows={2} value={m.texto} aria-label={`O que dizer sobre ${m.nome}`} onChange={(e) => nota(m, e.target.value)} onKeyDown={stop} />
                </div>
              </div>
            ))}
            {tela.dados && <p className="bo-obs">A lista desta tela mostrava outros registros nos dois dias. Isso é normal e ficou de fora.</p>}
          </div>
        </>)}
      </div>
    </div>
  );
}
