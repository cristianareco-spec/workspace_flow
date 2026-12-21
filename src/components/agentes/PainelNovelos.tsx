/**
 * Painel "Acompanhar" da página Novelos (0.37): reúne as vistas de agentes recriadas do affectUI em abas.
 * Sem nenhum trabalho ainda, mostra um exemplo marcado como tal (nada é gravado).
 */
import { useMemo, useState, type ReactNode } from 'react';
import { Icon } from '../ui';
import type { Novelo, Trabalho } from '../../data/novelos';
import { familia, raizDe, STATUS_TXT } from '../../data/painelNovelos';
import { exemploNovelos } from '../../demo/novelosExemplo';
import { ArvoreDecisao, EsperandoVoce, PilhaAprovacoes, type AcoesNovelo } from './Aprovacoes';
import { ArvoreTrabalho, Bancada, Frota, Organograma, QuadroAgentes, Repasses } from './Equipe';
import { LinhaDoTempo } from './LinhaDoTempo';
import { CadeiaPedido, Cascata, DivisaoTempo, FilaNovelo, MaquinaEstados, Ramos, TabelaDecisao, Voltas } from './Tempo';
import { Mini } from './comum';
import { AgenteNavegador, NavegadorDoTrabalho } from './AgenteNavegador';
import { passosDoTrabalho } from '../../data/navegadorAgente';
import '../../styles/agentes-painel.css';

const ABAS = [
  { id: 'tempo', nome: 'Linha do tempo', icone: 'history' },
  { id: 'equipe', nome: 'Equipe', icone: 'users' },
  { id: 'fluxo', nome: 'Fluxo', icone: 'route' },
  { id: 'relogio', nome: 'Tempo', icone: 'clock' },
  { id: 'decisoes', nome: 'Decisões', icone: 'dec' },
  { id: 'quadro', nome: 'Quadro', icone: 'grid' },
  { id: 'navegador', nome: 'Navegador', icone: 'search' },
] as const;
type Aba = (typeof ABAS)[number]['id'];

export function PainelNovelos({ novelos: n0, trabalhos: t0, espacos: e0, acoes, pessoa, onReordenar, onAbrirEspaco }: {
  novelos: Novelo[]; trabalhos: Trabalho[]; espacos: { id: string; name: string }[]; acoes: AcoesNovelo; pessoa: string;
  onReordenar?: (trabalho: string, de: number, para: number | null) => void;
  onAbrirEspaco?: (espaco: string) => void;
}) {
  const exemplo = t0.length === 0;
  const ex = useMemo(() => (exemplo ? exemploNovelos() : null), [exemplo]);
  const novelos = ex?.novelos ?? n0, trabalhos = ex?.trabalhos ?? t0, espacos = ex?.espacos ?? e0;
  // Em exemplo, os botões só avisam: nada é gravado.
  const nada = () => {};
  const ac: AcoesNovelo = ex ? { responder: nada, aprovar: nada, desfazer: nada } : acoes;
  const raizes = useMemo(() => trabalhos.filter((t) => !t.pai).sort((a, b) => (a.status === 'rodando' ? -1 : 0) - (b.status === 'rodando' ? -1 : 0) || b.inicio - a.inicio).slice(0, 20), [trabalhos]);
  const [aba, setAba] = useState<Aba>('tempo');
  const [sel, setSel] = useState<string | null>(null);
  const raiz = (sel && trabalhos.some((t) => t.id === sel) ? sel : raizes[0]?.id) ?? null;
  const t = raiz ? trabalhos.find((x) => x.id === raiz) : undefined;
  const dono = t ? novelos.find((n) => n.id === t.novelo) : novelos[0];
  const abrirNo = (id: string) => { const r = raizDe(trabalhos, id); if (r) setSel(r.id); setAba('tempo'); };
  const espacoAtual = t?.espaco ?? espacos[0]?.id ?? '';
  // Navegador: o trabalho da família que de fato abriu páginas (às vezes é o ajudante, não o chefe).
  const navT = aba === 'navegador' && raiz ? familia(trabalhos, raiz).find((x) => passosDoTrabalho(x).length > 0) ?? t : t;
  const navN = navT ? novelos.find((n) => n.id === navT.novelo) : undefined;

  return (
    <section className="ag-painel" aria-label="Acompanhar os novelos">
      {ex && <p className="ag-exemplo"><Icon name="spark" size={13} />Exemplo: assim fica o acompanhamento quando seus novelos trabalharem. Nada aqui é de verdade.</p>}
      <PilhaAprovacoes trabalhos={trabalhos} novelos={novelos} acoes={ac} />
      <div className="ag-painel-cab">
        <div className="ag-abas" role="tablist" aria-label="Vistas">
          {ABAS.map((a) => <button key={a.id} role="tab" aria-selected={aba === a.id} className={aba === a.id ? 'on' : ''} onClick={() => setAba(a.id)}><Icon name={a.icone} size={13} />{a.nome}</button>)}
        </div>
        {raizes.length > 0 && (
          <label className="ag-sel">
            <span className="t3">Trabalho</span>
            <select value={raiz ?? ''} onChange={(e) => setSel(e.target.value)}>
              {raizes.map((r) => <option key={r.id} value={r.id}>{novelos.find((n) => n.id === r.novelo)?.nome ?? 'Novelo'} · {r.pedido.slice(0, 50)} ({STATUS_TXT[r.status]})</option>)}
            </select>
          </label>
        )}
      </div>

      <div className="ag-painel-corpo" role="tabpanel">
        {aba === 'tempo' && raiz && <div className="ag-grade">
          <LinhaDoTempo trabalhos={trabalhos} novelos={novelos} raiz={raiz} onResponder={ac.responder} />
          <div className="ag-col">
            <Bloco titulo="Caminho do pedido"><CadeiaPedido trabalhos={trabalhos} raiz={raiz} /></Bloco>
            {dono && <Bloco titulo="Fila"><FilaNovelo n={dono} trabalhos={trabalhos} onReordenar={ex ? undefined : onReordenar} /></Bloco>}
          </div>
        </div>}
        {aba === 'equipe' && <div className="ag-col">
          <Bloco titulo="Frota" dica="Cada chefe com a equipe dele; clique para abrir."><Frota novelos={novelos} trabalhos={trabalhos} /></Bloco>
          {raiz && <Bloco titulo="Quem passou para quem"><ArvoreTrabalho trabalhos={trabalhos} novelos={novelos} raiz={raiz} onAbrir={abrirNo} /></Bloco>}
          {raiz && <Bloco titulo="Repasses" dica="O que foi junto em cada passagem e o que ficou pelo caminho."><Repasses trabalhos={trabalhos} novelos={novelos} raiz={raiz} /></Bloco>}
          <Bloco titulo="Organograma"><Organograma novelos={novelos} trabalhos={trabalhos} eu={pessoa} /></Bloco>
        </div>}
        {aba === 'fluxo' && <div className="ag-col">
          {raiz && <Bloco titulo="Voltas" dica="Plano, trabalho, Fiscal e você; cada volta do Fiscal vira um arco."><Voltas trabalhos={trabalhos} raiz={raiz} /></Bloco>}
          {raiz && <Bloco titulo="Ramos"><Ramos trabalhos={trabalhos} novelos={novelos} raiz={raiz} /></Bloco>}
          <Bloco titulo="Estados" dica="Todos os trabalhos somados; o estado do trabalho escolhido fica aceso."><MaquinaEstados trabalhos={trabalhos.filter((x) => !dono || x.novelo === dono.id)} atual={t} /></Bloco>
          {dono && <Bloco titulo={`Bancada de ${dono.nome}`}><Bancada n={dono} trabalhos={trabalhos} espacos={espacos} pessoa={pessoa} /></Bloco>}
        </div>}
        {aba === 'relogio' && <div className="ag-col">
          {raiz && <Bloco titulo="Cascata do trabalho" dica="Cada passo e cada ajudante numa barra; o mais lento fica marcado."><Cascata trabalhos={trabalhos} novelos={novelos} raiz={raiz} /></Bloco>}
          <div className="ag-grade dois">
            <DivisaoTempo trabalhos={trabalhos} novelo={null} horas={2} titulo="Toda a equipe" />
            {dono && <DivisaoTempo trabalhos={trabalhos} novelo={dono.id} horas={2} titulo={dono.nome} />}
          </div>
          <EsperandoVoce trabalhos={trabalhos} novelos={novelos} />
        </div>}
        {aba === 'decisoes' && <div className="ag-col">
          {t && <Bloco titulo="Decisão aberta"><ArvoreDecisao t={trabalhos.find((x) => x.status === 'esperando' && x.pergunta) ?? t} n={novelos.find((n) => n.id === (trabalhos.find((x) => x.status === 'esperando' && x.pergunta) ?? t).novelo)} acoes={ac} /></Bloco>}
          {dono && <Bloco titulo="Tabela da trava" dica="Por que o novelo pode, precisa perguntar ou não pode fazer algo."><TabelaDecisao n={dono} espaco={espacoAtual} /></Bloco>}
        </div>}
        {aba === 'quadro' && <Bloco titulo="Quem trabalhou onde"><QuadroAgentes novelos={novelos} trabalhos={trabalhos} espacos={espacos} onRevisar={ex ? undefined : onAbrirEspaco} /></Bloco>}
        {aba === 'navegador' && navT && <Bloco titulo={`O que ${navN?.nome ?? 'o novelo'} vê na web`}>{ex ? <AgenteNavegador passos={passosDoTrabalho(navT)} agente={navN?.nome ?? 'Novelo'} rodando={navT.status === 'rodando'} /> : <NavegadorDoTrabalho trabalhoId={navT.id} />}</Bloco>}
        {!raiz && aba !== 'quadro' && aba !== 'equipe' && <p className="t3 ag-vazio-txt">Chame um novelo num espaço para ver o trabalho aqui.</p>}
      </div>
      {ex && <p className="ag-exemplo-pe t3">Novelos do exemplo: {ex.novelos.map((n) => <span key={n.id} className="ag-ex-n"><Mini n={n} tam={16} />{n.nome}</span>)}</p>}
    </section>
  );
}

function Bloco({ titulo, dica, children }: { titulo: string; dica?: string; children: ReactNode }) {
  return (
    <section className="ag-bloco">
      <header><b>{titulo}</b>{dica && <span className="t3">{dica}</span>}</header>
      {children}
    </section>
  );
}
