/**
 * O quadro do Debug: o sistema inteiro aberto, uma aba de navegador para cada tela. Elas nascem na ordem em que o trama as
 * acha, tramam enquanto abrem e ficam com a foto, os números dos problemas em cima dela e o estado escrito ao lado do nome.
 * O fio é o caminho de uma tela para a outra: arrebentado quando quem toca no link não chega. Com uma chamada da API aberta no
 * painel, ficam acesas só as telas que dependem dela.
 */
import { createContext, memo, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { NOME_FROTA } from '../../data/agentesFrota';
import { seg } from '../../data/debug/achados';
import { marcasDe, montarDebug } from '../../data/debug/quadro';
import { nomeSaude, rotaDe, type Saude, type TelaPronta } from '../../data/debug/saude';
import type { Sistema } from '../../data/debug/tipos';
import { LARG_TELA, type XY } from '../../data/telasProjeto';
import { Palco, type FioPalco, type NoPalco } from '../frota/Palco';
import { Pontas } from '../frota/Nos';
import { TextoAnimado } from '../MarcaMotion';
import { Tecendo } from '../plano/desenhos';
import { Titulo } from '../Titulo';
import { Icon } from '../ui';
import { PUBLICADO, REINICIE, useConserto, type EstadoConserto, type Tentado } from './consertos';
import { mover, useDebug, type Corrida } from './corrida';
import { hostDe, LogoIA, Marca } from './partes';
import { MARCA_SAUDE } from './saudes';

type Ficha = TelaPronta & { id: string };
type Ctx = { id: string; alvo: string; /** As telas que usam a chamada da API que está aberta. */ usam: string[]; andando: boolean; seguro: boolean; ver: (chave: string) => void; conferir: (chave: string) => void; consertar: (chave: string) => void; entrar?: () => void };
const DebugCtx = createContext<Ctx | null>(null);
const ALTO_MINI = 800;

type Props = Omit<Ctx, 'id' | 'andando' | 'seguro'> & { s: Sistema; c: Corrida; telas: TelaPronta[]; /** A chamada da API aberta. */ api: string; /** Sobe a cada pedido de ir até uma tela, ou de voltar ao mapa. */ vez: number; children?: ReactNode };
const TODAS = (nos: NoPalco[]) => [nos.map((n) => n.id)];
export function Quadro({ s, c, telas, alvo, api, usam, vez, ver, conferir, consertar, entrar, children }: Props) {
  const lugares = c.lugares, montar = useCallback((alturas: Map<string, number>) => montarDebug(telas, { alturas, movidos: lugares }) as unknown as { nos: NoPalco[]; fios: FioPalco[] }, [telas, lugares]);
  const arrastar = useCallback((chave: string, p: XY, fim: boolean) => mover(s.id, chave, p, fim), [s.id]), andando = !!c.andando, seguro = s.url.startsWith('https:');
  const ctx = useMemo<Ctx>(() => ({ id: s.id, alvo, usam, andando, seguro, ver, conferir, consertar, entrar }), [s.id, alvo, usam, andando, seguro, ver, conferir, consertar, entrar]);
  // aberta uma chamada que nenhuma tela usa, a câmera fica onde está
  const mapa = useMemo(() => (alvo || !vez ? null : usam.length ? { quais: () => [usam], vez } : api ? null : { quais: TODAS, vez }), [alvo, api, usam, vez]);
  return (
    <div className={`dg-quadro${usam.length ? ' da-api' : ''}`}>
      <DebugCtx.Provider value={ctx}>
        <Palco montar={montar} tipos={TIPOS as never} larguras={largura} doAlto menor={0.33} foco={alvo || undefined} mostrar={alvo ? { id: alvo, vez } : null} juntos={mapa} onArrastar={arrastar} movidos={Object.keys(lugares).length > 0} onArrumar={() => mover(s.id)} tocarFio={ver}>{children}</Palco>
      </DebugCtx.Provider>
    </div>
  );
}
const largura = () => LARG_TELA;

/* ---------- a aba de uma tela ---------- */
const Aba = memo(function Aba({ data: { t } }: { data: { t: Ficha } }) {
  const c = useContext(DebugCtx)!, k = t.prova?.foto ?? '', foto = useDebug((s) => s.corridas[c.id]?.fotos[k] ?? ''), refaz = useDebug((s) => !!s.corridas[c.id]?.refazendo.includes(t.chave)), quem = useDebug((s) => s.corridas[c.id]?.quem), conserto = useConserto(c.id, t.chave), falta = conserto?.estado === 'pronto' && !conserto.vai;
  const vendo = t.estado === 'vendo' || refaz, saude: Saude = vendo ? 'vendo' : t.saude, m = MARCA_SAUDE[saude], rota = rotaDe(t), graves = t.achados.filter((a) => a.peso !== 'dica'), p = t.prova;
  const frase = t.estado === 'fila' ? (c.andando ? 'Entra assim que uma janela ficar livre.' : 'Falta abrir esta tela.') : t.estado === 'vendo' ? 'Abrindo a tela e olhando por dentro.' : t.recusa ? t.recusa : saude === 'entrada' ? 'O sistema pede para entrar antes dela.' : t.achados[0]?.titulo ?? (saude === 'fora' ? `Leva para ${hostDe(p?.fora) || 'outro endereço'}.` : saude === 'pulada' ? 'O endereço baixa um arquivo.' : 'Abre, responde e aparece inteira.');
  return (
    <section className={`dg-aba s-${saude}${c.alvo === t.chave || c.usam.includes(t.chave) ? ' on' : ''}`} aria-label={`Tela ${t.nome}: ${nomeSaude({ saude, recusa: t.recusa })}`}>
      <Pontas />
      <header className="dg-aba-t">
        <Titulo tom={m.tom} icone={m.icone} title={t.nome}>{t.nome}</Titulo>
        <span className="dg-estado">{nomeSaude({ saude, recusa: t.recusa })}</span>
      </header>
      <div className="dg-janela">
        <div className="dg-barra"><Icon name={c.seguro ? 'lock' : 'globe'} size={11} /><code title={t.url}>{rota}</code>{p?.maior ? <span title="Tempo até o principal aparecer">{seg(p.maior)}</span> : null}</div>
        <button type="button" className={`dg-foto nodrag${vendo ? ' tramando' : ''}`} onClick={() => c.ver(t.chave)} disabled={t.estado !== 'vista'} aria-label={`Ver a tela ${t.nome}`}>
          {foto && <img src={foto} alt="" draggable={false} />}
          {foto && !vendo && marcasDe(t, ALTO_MINI).slice(0, 12).map((x, i) => <i key={i} className={`dg-ponto p-${x.peso}`} style={{ left: `${x.x}%`, top: `${x.y}%` }} />)}
          {vendo ? <span className="dg-tramando"><Tecendo tam={84} /><span className="dg-quem">{quem && <LogoIA q={quem} size={20} />}<TextoAnimado as="b" texto={refaz ? 'Conferindo de novo' : 'Tramando'} /></span></span>
            : !foto && <span className="dg-sem"><Icon name={t.estado === 'fila' ? 'clock' : m.icone} size={18} /><span>{t.estado === 'fila' ? 'Na fila' : 'Sem foto'}</span></span>}
        </button>
        {conserto && !vendo ? <Conserto c={conserto} /> : <p className="dg-frase" title={frase}>{graves.length > 1 && <b>{graves.length}</b>}<span>{frase}</span></p>}
        <div className="dg-acoes nodrag">
          {t.estado !== 'vista' ? <span className="dg-veio">{t.de ? <><Icon name="arrow" size={12} />Achada pelo caminho</> : 'A primeira tela'}</span> : <>
            {saude === 'entrada' && c.entrar ? <button className="btn sm p" onClick={c.entrar}><Icon name="lock" size={12} />Entrar</button> : <button className="btn sm" onClick={() => c.ver(t.chave)}><Icon name="eye" size={13} />Ver</button>}
            {graves.length > 0 && !conserto && <button className="btn sm" onClick={() => c.consertar(t.chave)}><Icon name="spark" size={13} />Consertar</button>}
            <button className={`btn sm${falta ? ' p' : ' i'}`} disabled={c.andando} onClick={() => c.conferir(t.chave)} aria-label={`Conferir de novo a tela ${t.nome}`} title="Abrir só esta tela de novo e ver o que mudou."><Icon name="reload" size={13} />{falta && 'Conferir de novo'}</button>
          </>}
        </div>
      </div>
    </section>
  );
});
const TIPOS = { tela: Aba };

/** Quem está consertando esta tela, com a logo de verdade se mexendo enquanto trabalha. */
export function Conserto({ c }: { c: EstadoConserto }) {
  const n = c.agente ? NOME_FROTA[c.agente] : 'O agente';
  return <p className={`dg-frase dg-conserto e-${c.estado}`}><Marca a={c.agente} size={17} /><span>{c.estado === 'consertando' ? `${n} está consertando.` : c.estado === 'espera' ? `${n} espera você na Frota.` : `Conserto no projeto. ${c.vai ? 'Confiro já' : c.fora ? 'Confira depois de publicar' : 'Falta conferir'}.`}</span></p>;
}
/** Por dentro da tela ou da chamada: alguém já tentou consertar isto. O erro que vem de fora não é culpa do conserto. */
export function Resiste({ s, t: { n, publicar } }: { s: Sistema; t: Tentado }) {
  const linha = (b: string, resto: string) => <p className="dg-resiste"><Icon name="alert" size={14} /><span><b>{b}</b> {resto}</span></p>;
  return <>{n > 0 && linha(n === 1 ? 'O conserto entrou, e o problema continua.' : `${n} consertos entraram, e o problema continua.`, s.ambiente === 'maquina' ? REINICIE : PUBLICADO)}{publicar > 0 && linha(publicar === 1 ? 'O conserto entrou.' : `${publicar} consertos entraram.`, publicar === 1 ? PUBLICADO : 'Aqui eles só chegam depois de publicados.')}</>;
}
