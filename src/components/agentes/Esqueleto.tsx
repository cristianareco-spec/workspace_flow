/**
 * Esqueletos de carregamento com o formato do conteúdo que vai chegar (no lugar de "Carregando…").
 * Peças pequenas (linha, bloco, avatar, card) com brilho que passa; com "reduzir movimento" o brilho
 * para e fica só o cinza. Estilos em src/styles/carregando.css (prefixo .esq).
 * Inspirado no skeleton e no shimmer-loader do affectUI (MIT). Ver THIRD_PARTY_NOTICES.md.
 */
import { useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { Icon } from '../ui';
import { useTrama } from '../../data/store';
import type { IconName } from '../icons';

/** O store principal já leu os dados salvos? (no desktop a leitura é síncrona; a guarda fica para o navegador e para o futuro.) */
const ouvirHidratacao = (avisar: () => void) => useTrama.persist.onFinishHydration(avisar);
const hidratado = () => useTrama.persist.hasHydrated();
export function useDadosProntos() { return useSyncExternalStore(ouvirHidratacao, hidratado); }

type Tam = number | string;
const px = (v?: Tam) => (typeof v === 'number' ? `${v}px` : v);

/** Linha de texto. `w` em px ou % (padrão 100%). */
export function EsqLinha({ w, h = 10, style }: { w?: Tam; h?: Tam; style?: CSSProperties }) {
  return <span className="esq-p esq-linha" style={{ width: px(w) ?? '100%', height: px(h), ...style }} />;
}
/** Bloco (imagem, gráfico, botão). */
export function EsqBloco({ w, h = 40, r, style, children }: { w?: Tam; h?: Tam; r?: Tam; style?: CSSProperties; children?: ReactNode }) {
  return <span className="esq-p esq-bloco" style={{ width: px(w) ?? '100%', height: px(h), borderRadius: px(r), ...style }}>{children}</span>;
}
export function EsqAvatar({ size = 28 }: { size?: number }) {
  return <span className="esq-p esq-avatar" style={{ width: size, height: size }} />;
}
/** Moldura de card (borda e fundo do card, sem brilho próprio). */
export function EsqCard({ children, style, className = '' }: { children: ReactNode; style?: CSSProperties; className?: string }) {
  return <div className={`esq-card ${className}`} style={style}>{children}</div>;
}

/** Raiz: anuncia o carregamento para leitor de tela uma vez só. */
function Raiz({ rotulo, className = '', style, children }: { rotulo: string; className?: string; style?: CSSProperties; children: ReactNode }) {
  return (
    <div className={`esq ${className}`} role="status" aria-live="polite" aria-busy="true" style={style}>
      <span className="esq-sr">{rotulo}</span>
      <div aria-hidden="true" style={{ display: 'contents' }}>{children}</div>
    </div>
  );
}
const larg = (i: number, base = [92, 74, 86, 60, 80]) => `${base[i % base.length]}%`;

/* ---------- Variantes com o formato real ---------- */

/** Grade de espaços (tela inicial): miniatura do quadro + nome, tipo, barra e dono. */
export function EsqueletoEspacos({ n = 6 }: { n?: number }) {
  return (
    <Raiz rotulo="Abrindo os espaços" className="esq-espacos">
      {Array.from({ length: n }, (_, i) => (
        <EsqCard key={i} className="esq-espaco">
          <EsqBloco h={124} r={0} />
          <div className="esq-pad">
            <EsqLinha w={larg(i, [64, 52, 70])} h={13} />
            <div className="esq-row"><EsqBloco w={74} h={18} r={6} /><EsqLinha w="40%" /></div>
            <EsqBloco h={4} r={999} />
            <div className="esq-row esq-entre"><span className="esq-row"><EsqAvatar size={20} /><EsqLinha w={70} /></span><EsqLinha w={56} /></div>
          </div>
        </EsqCard>
      ))}
    </Raiz>
  );
}

/** Quadro carregando: barra de cima, ferramentas à esquerda e alguns cards em fases. */
export function EsqueletoQuadro() {
  return (
    <Raiz rotulo="Abrindo o quadro" className="esq-quadro">
      <div className="esq-quadro-topo"><EsqBloco w={32} h={32} r={8} /><EsqBloco w={180} h={26} r={8} /><span style={{ flex: 1 }} /><EsqBloco w={220} h={30} r={10} /><span style={{ flex: 1 }} /><EsqBloco w={96} h={30} r={8} /><EsqBloco w={110} h={30} r={8} /></div>
      <div className="esq-quadro-ferr">{Array.from({ length: 7 }, (_, i) => <EsqBloco key={i} w={28} h={28} r={8} />)}</div>
      <div className="esq-quadro-fases">
        {[0, 1, 2].map((f) => (
          <div key={f} className="esq-fase">
            <EsqLinha w="46%" h={12} />
            {Array.from({ length: f === 1 ? 3 : 2 }, (_, i) => (
              <EsqCard key={i} className="esq-etapa"><EsqLinha w="28%" h={8} /><EsqLinha w={larg(i + f)} h={12} /><EsqLinha w="60%" /></EsqCard>
            ))}
          </div>
        ))}
      </div>
    </Raiz>
  );
}

/** Lista de Novelos: avatar redondo, nome, ofício, selos e botão. */
export function EsqueletoNovelos({ n = 4 }: { n?: number }) {
  return (
    <Raiz rotulo="Abrindo os novelos" className="esq-novelos">
      {Array.from({ length: n }, (_, i) => (
        <EsqCard key={i} className="esq-novelo">
          <EsqAvatar size={48} />
          <div className="esq-col" style={{ flex: 1 }}>
            <EsqLinha w={larg(i, [48, 38, 56])} h={13} />
            <EsqLinha w="30%" />
            <div className="esq-row"><EsqBloco w={58} h={18} r={999} /><EsqBloco w={72} h={18} r={999} /><EsqBloco w={46} h={18} r={999} /></div>
          </div>
          <EsqBloco w={84} h={30} r={8} />
        </EsqCard>
      ))}
    </Raiz>
  );
}

/** Tabela (card de pipe, base de dados): cabeçalho e linhas. */
export function EsqueletoTabela({ linhas = 6, colunas = 4 }: { linhas?: number; colunas?: number }) {
  return (
    <Raiz rotulo="Buscando as linhas" className="esq-tabela">
      <div className="esq-tr esq-th" style={{ gridTemplateColumns: `repeat(${colunas}, 1fr)` }}>{Array.from({ length: colunas }, (_, c) => <EsqLinha key={c} w={larg(c, [60, 44, 52])} h={9} />)}</div>
      {Array.from({ length: linhas }, (_, l) => (
        <div key={l} className="esq-tr" style={{ gridTemplateColumns: `repeat(${colunas}, 1fr)` }}>{Array.from({ length: colunas }, (_, c) => <EsqLinha key={c} w={larg(l + c)} />)}</div>
      ))}
    </Raiz>
  );
}

/** Card de pipe: título, etiquetas, pessoa e prazo. */
export function EsqueletoPipeCard({ n = 3 }: { n?: number }) {
  return (
    <Raiz rotulo="Abrindo os cards" className="esq-col">
      {Array.from({ length: n }, (_, i) => (
        <EsqCard key={i} className="esq-pipe">
          <EsqLinha w={larg(i)} h={12} />
          <div className="esq-row"><EsqBloco w={52} h={16} r={999} /><EsqBloco w={64} h={16} r={999} /></div>
          <div className="esq-row esq-entre"><EsqAvatar size={20} /><EsqLinha w={60} /></div>
        </EsqCard>
      ))}
    </Raiz>
  );
}

/** Terminal: fundo escuro e linhas de saída. `sobre` cobre o lugar do terminal. */
export function EsqueletoTerminal({ linhas = 7, sobre }: { linhas?: number; sobre?: boolean }) {
  return (
    <Raiz rotulo="Abrindo o terminal" className={`esq-term${sobre ? ' esq-sobre' : ''}`}>
      {Array.from({ length: linhas }, (_, i) => (
        <div key={i} className="esq-row"><EsqLinha w={10} h={8} /><EsqLinha w={larg(i, [62, 38, 80, 24, 54, 70])} h={8} /></div>
      ))}
    </Raiz>
  );
}

/** Navegador / tela ao vivo: cabeçalho do site, menu lateral e blocos de conteúdo. */
export function EsqueletoNavegador({ sobre, style }: { sobre?: boolean; style?: CSSProperties }) {
  return (
    <Raiz rotulo="Abrindo a página" className={`esq-nav${sobre ? ' esq-sobre' : ''}`} style={style}>
      <div className="esq-row esq-entre esq-nav-topo"><span className="esq-row"><EsqBloco w={26} h={26} r={7} /><EsqLinha w={90} h={11} /></span><span className="esq-row"><EsqLinha w={50} /><EsqLinha w={50} /><EsqBloco w={72} h={26} r={8} /></span></div>
      <div className="esq-nav-corpo">
        <div className="esq-col esq-nav-lado">{[70, 55, 80, 60, 50].map((w, i) => <EsqLinha key={i} w={`${w}%`} />)}</div>
        <div className="esq-col" style={{ flex: 1 }}>
          <EsqLinha w="42%" h={16} />
          <EsqLinha w="68%" />
          <div className="esq-nav-grade">{[0, 1, 2].map((i) => <EsqBloco key={i} h={90} r={10} />)}</div>
          <EsqBloco h={140} r={10} />
        </div>
      </div>
    </Raiz>
  );
}

/** Gráfico: barras (ou linha) subindo, com eixo. `sobre` cobre o widget. */
export function EsqueletoGrafico({ tipo = 'barras', sobre }: { tipo?: 'barras' | 'linha'; sobre?: boolean }) {
  const alt = [42, 68, 54, 82, 60, 74, 48, 90];
  return (
    <Raiz rotulo="Buscando os números" className={`esq-graf${sobre ? ' esq-sobre' : ''}`}>
      <EsqLinha w="38%" h={11} />
      <EsqLinha w="22%" h={20} />
      {tipo === 'barras'
        ? <div className="esq-graf-barras">{alt.map((h, i) => <EsqBloco key={i} h={`${h}%`} r="4px 4px 0 0" />)}</div>
        : <div className="esq-graf-linha"><EsqBloco h="100%" r={8} /></div>}
    </Raiz>
  );
}

/** Conversa / chat: balões alternados. `ia`: só a resposta que está chegando. */
export function EsqueletoConversa({ n = 3, ia }: { n?: number; ia?: boolean }) {
  if (ia) return (
    <Raiz rotulo="A IA está pensando" className="esq-conversa esq-so-ia">
      <EsqLinha w="86%" /><EsqLinha w="72%" /><EsqLinha w="48%" />
    </Raiz>
  );
  return (
    <Raiz rotulo="Abrindo a conversa" className="esq-conversa">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className={`esq-balao${i % 2 ? ' meu' : ''}`}>
          {i % 2 ? null : <EsqAvatar size={24} />}
          <div className="esq-col" style={{ flex: 1 }}><EsqLinha w={larg(i)} /><EsqLinha w="54%" /></div>
        </div>
      ))}
    </Raiz>
  );
}

/** Card de sessões (agentes, ramos): ícone do agente, nome, estado e tempo. */
export function EsqueletoSessoes({ n = 3, rotulo = 'Procurando as sessões' }: { n?: number; rotulo?: string }) {
  return (
    <Raiz rotulo={rotulo} className="esq-sessoes">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="esq-sessao">
          <EsqBloco w={26} h={26} r={7} />
          <div className="esq-col" style={{ flex: 1 }}><EsqLinha w={larg(i, [70, 54, 62])} h={11} /><EsqLinha w="40%" h={8} /></div>
          <EsqBloco w={54} h={18} r={999} />
        </div>
      ))}
    </Raiz>
  );
}

/** Lista simples (cópias, automações, pull requests, IAs instaladas). */
export function EsqueletoLista({ n = 4, avatar, rotulo = 'Carregando a lista', compacto }: { n?: number; avatar?: boolean; rotulo?: string; compacto?: boolean }) {
  return (
    <Raiz rotulo={rotulo} className={`esq-lista${compacto ? ' compacto' : ''}`}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="esq-item">
          {avatar ? <EsqAvatar size={compacto ? 18 : 26} /> : <EsqBloco w={compacto ? 14 : 18} h={compacto ? 14 : 18} r={5} />}
          <div className="esq-col" style={{ flex: 1 }}><EsqLinha w={larg(i)} h={compacto ? 9 : 11} />{!compacto && <EsqLinha w="38%" h={8} />}</div>
          {!compacto && <EsqLinha w={48} h={8} />}
        </div>
      ))}
    </Raiz>
  );
}

/** Cena 3D montando: um palco com o ícone parado no meio (o brilho passa por cima). */
export function Esqueleto3D({ rotulo = 'Montando a cena 3D', icone = 'cube', texto }: { rotulo?: string; icone?: IconName; texto?: string }) {
  return (
    <Raiz rotulo={rotulo} className="esq-3d esq-sobre">
      <EsqBloco h="100%" r={0}><span className="esq-3d-ic"><Icon name={icone} size={22} />{texto && <small>{texto}</small>}</span></EsqBloco>
    </Raiz>
  );
}
