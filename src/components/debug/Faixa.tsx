/** A faixa no alto do quadro: de que sistema é, em que pé está a caça e o botão do próximo passo. Um só, e sempre no mesmo lugar. */
import { haQuanto } from '../../data/central';
import { abertas, naFila, vistas } from '../../data/debug/passada';
import { dizVeredito } from '../../data/debug/conserto';
import { falta as faltam, type LinhaApi, type TelaPronta } from '../../data/debug/saude';
import { deVerdade } from '../../data/debug/sistema';
import type { Sistema } from '../../data/debug/tipos';
import type { IconName } from '../icons';
import { Icon } from '../ui';
import { Bicho } from './Bicho';
import { PUBLICADO, REINICIE } from './consertos';
import { EXEMPLO } from './motorExemplo';
import type { AvisoDebug, Corrida } from './corrida';
import { LogoIA, SeloAmbiente, vezes } from './partes';

type Props = {
  s: Sistema; c: Corrida; telas: TelaPronta[]; linhas: LinhaApi[]; agora: number; /** O que já tem o conserto no projeto e ninguém conferiu. `fora`: quantos destes ficam em outro endereço, num sistema que roda aqui. */ prontas: { telas: string[]; apis: string[]; fora: number };
  voltar: () => void; cacar: (o?: { mais?: number }) => void; parar: () => void; entrar?: () => void; /** Abre a folha da API. */ ligar: () => void; conferir: (telas: string[], apis: string[] | 'todas') => void;
  /** O que continua depois do conserto: mandar de novo. Ou só olhar outra vez: isso, o que espera a publicação e o que falta conferir. */ resta: { mandar: () => void; olhar: () => void }; /** Abre um problema no painel. */ verUm: (id: string) => void;
};
type Passo = { frase: string; /** A frase inteira, para quem para o mouse em cima e para o leitor de tela. */ dica?: string; tom?: 'erro' | 'atencao' | 'ok'; botao?: { t: string; i: IconName; f: () => void } | null; /** De 0 a 1: quanto já andou. */ foi?: number; /** Está tudo visto: caçar de novo é possível, e não o que falta fazer. */ fim?: boolean; /** O próximo passo é da API, ou espera a publicação: caçar as telas de novo fica num botão menor. */ mais?: boolean; /** Olhar de novo só o que continua, num botão menor. */ olhar?: () => void };

/** Do mais urgente para o menos: o que anda agora, o que travou, o que espera a pessoa conferir, o que sobrou, e o descanso. */
function passoDe({ s, c, telas, linhas, agora, prontas, cacar, parar, entrar, ligar, conferir, resta, verUm }: Props): Passo {
  const q = c.quem?.nome, p = c.passada, v = p ? vistas(p) : 0, fila = p ? naFila(p) : 0, a = c.aviso, para = { t: 'Parar', i: 'stop' as const, f: parar }, junta = (t: number, api: number) => [t && vezes(t, 'tela', 'telas'), api && vezes(api, 'chamada da API', 'chamadas da API')].filter(Boolean).join(' e ');
  if (c.andando === 'passada') return { frase: telas.length ? `${q ? `${q} abriu` : 'Tramando: abri'} ${v} de ${vezes(telas.length, 'tela', 'telas')}` : q ? `${q} abre o sistema` : 'Abrindo o sistema', botao: para, ...(telas.length ? { foi: v / telas.length } : {}) };
  if (c.andando === 'conferindo') return { frase: `${q ? `${q} confere` : 'Conferindo'} de novo ${vezes(c.refazendo.length || 1, 'tela', 'telas')}`, botao: para };
  const naApi = `${q ? `${q} confere` : 'Conferindo'} a API`;
  if (c.andando === 'api') return c.daApi ? { frase: `${naApi}: ${c.daApi.foram} de ${q ? c.daApi.de : vezes(c.daApi.de, 'chamada', 'chamadas')}`, botao: para, foi: c.daApi.foram / Math.max(1, c.daApi.de) } : { frase: naApi, botao: para };
  if (c.esperando) return { frase: c.esperando === 1 ? 'O conserto entrou. Confiro já.' : 'Olho mais uma vez para ter certeza.', dica: 'O trama espera o projeto recarregar e confere de novo onde o problema estava.', botao: para };
  if (a?.tipo === 'entrar') return { frase: a.diz, tom: 'atencao', botao: entrar && { t: 'Entrar', i: 'lock', f: entrar } };
  // tentar de novo é pedir a mesma coisa: a conferência que não deu, o que faltou da passada, ou tudo quando nada tinha sido visto
  if (a && a.tipo !== 'api') return { frase: a.diz, tom: 'erro', botao: { t: 'Tentar de novo', i: 'reload', f: () => (a.outra ? conferir(a.outra.telas, a.outra.apis) : cacar(a.tipo === 'caiu' && p?.fim === 'caiu' && fila && abertas(p) ? { mais: 0 } : undefined)) } };
  const olha = { t: 'Conferir de novo', i: 'reload' as const, f: () => conferir(prontas.telas, prontas.apis) }, aConferir = prontas.telas.length + prontas.apis.length, esperam = junta(prontas.telas.length, prontas.apis.length), k = c.veredito && !(c.veredito.semVer && a) ? c.veredito : null;
  if (k) {
    const { tom, texto: frase } = dizVeredito(k), daqui = s.ambiente === 'maquina';
    if (k.ficou) return { frase, tom, dica: `${frase} ${daqui ? REINICIE : PUBLICADO}`, botao: { t: 'Mandar de novo', i: 'spark', f: resta.mandar }, olhar: resta.olhar };
    // publicar pode levar dias: enquanto isso, caçar o resto continua à mão
    if (k.fora || (k.semVer && aConferir)) return { frase, tom, mais: !!k.fora, botao: { ...olha, f: resta.olhar } };
    if (k.novos.length) return { frase, tom, botao: { t: 'Ver', i: 'eye', f: () => verUm(k.novos[0]) } };
    // o que foi olhado deu certo, e outro conserto ainda espera: a faixa diz os dois
    if (aConferir) return { frase: prontas.fora === aConferir ? `${frase} ${esperam} ${aConferir === 1 ? 'espera' : 'esperam'} a publicação.` : `${frase} Falta conferir ${esperam}.`, tom: 'atencao', botao: olha };
    return { frase, tom, fim: true, botao: { t: 'Caçar de novo', i: 'reload', f: () => cacar() } };
  }
  /** O que a API precisa, com o botão que resolve. `continua`: o que fazer quando é só tentar outra vez. */
  const daApi = (x: Extract<AvisoDebug, { tipo: 'api' }>, continua: Passo['botao']): Passo => ({ frase: x.curto, dica: x.diz, tom: 'atencao', mais: true, botao: x.faz === 'ligar' ? { t: 'Ver a entrada', i: 'key', f: ligar } : x.faz === 'entrar' ? entrar && { t: 'Entrar', i: 'lock', f: entrar } : continua });
  // conferir de novo sem a chave não diria nada: o que falta vem antes do que espera por isso
  if (a?.tipo === 'api' && prontas.apis.length) return daApi(a, olha);
  if (aConferir) {
    const longe = prontas.fora === aConferir, dica = s.id === EXEMPLO ? '' : longe || s.ambiente !== 'maquina' ? `O conserto está no projeto deste computador. ${PUBLICADO}` : prontas.fora ? 'Uma parte fica em outro endereço, e ali o conserto só chega depois de publicado.' : deVerdade(s) ? 'A API deste sistema é a de verdade: o trama só confere com a sua palavra.' : '';
    return { frase: `${esperam} ${longe ? `${aConferir === 1 ? 'espera' : 'esperam'} a publicação` : 'para conferir'}`, tom: 'atencao', ...(dica ? { dica } : {}), mais: longe, botao: olha };
  }
  if (!p) return { frase: 'Pronto para caçar', botao: { t: 'Caçar problemas', i: 'debug', f: () => cacar() } };
  if (p.fim === 'limite' && fila) return { frase: `Parei em ${vezes(v, 'tela', 'telas')}. Faltam ${fila}.`, botao: { t: `Ver mais ${Math.min(fila, s.limite)}`, i: 'plus', f: () => cacar({ mais: s.limite }) } };
  if (p.fim !== 'completa' && fila) return { frase: `Parei antes do fim. ${faltam(fila)}.`, botao: { t: 'Continuar', i: 'play', f: () => cacar({ mais: 0 }) } };
  const falta = linhas.flatMap((l) => (l.resta ? [l.nome] : [])), feitas = Object.values(c.api?.respostas ?? {}).filter((r) => !r.recusa).length;
  if (a) return daApi(a, { t: 'Continuar', i: 'play', f: () => conferir([], a.outra ? a.outra.apis : falta.length ? falta : 'todas') });
  if (feitas && falta.length) return { frase: `${falta.length === 1 ? 'Falta 1 chamada' : `Faltam ${falta.length} chamadas`} da API.`, mais: true, botao: { t: 'Continuar', i: 'play', f: () => conferir([], falta) } };
  return { frase: `${[vezes(v, 'tela', 'telas'), feitas && vezes(feitas, 'chamada', 'chamadas')].filter(Boolean).join(' e ')} ${v + feitas === 1 ? 'vista' : 'vistas'} ${haQuanto(p.acabou ?? p.comecou, agora)}`, fim: true, botao: { t: 'Caçar de novo', i: 'reload', f: () => cacar() } };
}
export function Faixa(props: Props) {
  const { s, c, voltar, cacar, entrar } = props, { frase, dica, tom, botao, foi, fim, mais, olhar } = passoDe(props), andando = !!c.andando, vivo = andando || !!c.esperando, p = c.passada;
  return (
    <div className="float dg-faixa" data-faixa-do-alto="28" role="group" aria-label="A caça">
      {/* dois grupos: quando não cabem numa linha, o segundo desce inteiro, e nenhum botão fica sozinho */}
      <div className="dg-faixa-de"><button className="btn g i sm" onClick={voltar} aria-label="Voltar para a lista de sistemas" title="Todos os sistemas"><Icon name="back" size={14} /></button>
      <b className="dg-faixa-n ell" title={s.url}>{s.nome}</b>{s.id === EXEMPLO ? <span className="tag">Exemplo</span> : <SeloAmbiente a={s.ambiente} />}</div>
      <div className="dg-faixa-pe">
      <span className={`dg-faixa-t ${tom ?? ''}`}>{andando && c.quem ? <LogoIA q={c.quem} size={19} /> : tom === 'ok' ? <Icon name="ok" size={16} /> : <Bicho size={19} vivo={vivo} />}<span role="status" title={dica}>{frase}</span></span>
      {botao && <button className={`btn sm${vivo || fim ? '' : ' p'}${fim ? ' dg-faixa-i' : ''}`} onClick={botao.f} title={fim ? botao.t : undefined}><Icon name={botao.i} size={13} /><span>{botao.t}</span></button>}
      {olhar && <button className="btn g i sm dg-faixa-i" onClick={olhar} aria-label="Conferir de novo" title={`Conferir de novo. ${s.ambiente === 'maquina' ? REINICIE : ''}`.trim()}><Icon name="reload" size={14} /></button>}
      {mais && <button className="btn g i sm dg-faixa-i" onClick={() => cacar()} aria-label="Caçar de novo" title="Caçar de novo: abre todas as telas outra vez."><Icon name="reload" size={14} /></button>}
      {entrar && !vivo && !tom && (p ? <button className="btn g i sm dg-faixa-i" onClick={entrar} aria-label="Entrar de novo" title="Entrar de novo: abre a página de entrada do sistema."><Icon name="lock" size={14} /></button> : <button className="btn g sm" onClick={entrar} title="Abre a página de entrada do sistema."><Icon name="lock" size={13} />Entrar</button>)}
      </div>
      {foi !== undefined && <i className="dg-anda" aria-hidden><i style={{ width: `${Math.round(foi * 100)}%` }} /></i>}
    </div>
  );
}
