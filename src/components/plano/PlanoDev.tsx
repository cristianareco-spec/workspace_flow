/**
 * A abertura do tramapify. dev: a logo se escreve, e embaixo vem tudo o que o plano inclui.
 * O que já funciona e o que ainda está em construção ficam separados (src/data/planoDev.ts).
 */
import type { CSSProperties } from 'react';
import { PLANOS, useAssinatura, valor } from '../../data/planos';
import { COBRANCA_LIGADA } from '../../data/pagamento';
import { DESTAQUES_DEV, EM_CONSTRUCAO, PRONTO_DEV, type ItemDev } from '../../data/planoDev';
import { LogoDev } from '../LogoDev';
import { Titulo } from '../Titulo';
import { IconePlano } from './desenhos';
import { ICONES_DEV, type NomeIconeDev } from './iconesDev';

export function IconeDev({ nome, tam = 20 }: { nome: NomeIconeDev; tam?: number }) {
  return <svg className="td-ic" viewBox="0 0 24 24" width={tam} height={tam} aria-hidden dangerouslySetInnerHTML={{ __html: ICONES_DEV[nome] }} />;
}
export function ListaDev({ itens }: { itens: ItemDev[] }) {
  return <ul className="td-lista">{itens.map((i) => <li key={i.texto}><IconeDev nome={i.icone} /><span><b>{i.texto}</b><small>{i.nota}</small></span></li>)}</ul>;
}
const PrecoDev = () => <p className="kp-preco"><span>R$</span><b>{valor(PLANOS.dev.centavos ?? 0)}</b><span>por mês</span></p>;
const vez = (i: number) => ({ '--i': i }) as CSSProperties;

/** `comecar`: leva para a preparação dos agentes, sem cobrar (a cobrança ainda não existe, ou a pessoa já assina). */
export function PlanoDev({ assinar, comecar }: { assinar: () => void; comecar: () => void }) {
  const tem = useAssinatura((s) => s.plano === 'dev'), usa = tem || !COBRANCA_LIGADA;
  return (
    <section className="td" aria-label="Plano tramapify. dev" data-theme="dark">
      <header className="td-capa"><LogoDev coral abre altura={74} /><p>{PLANOS.dev.frase}</p></header>
      <div className="td-corpo" tabIndex={0} role="group" aria-label="O que o plano inclui">
        <div className="td-grupos">{PRONTO_DEV.map((g, i) => <section key={g.id} style={vez(i)}><Titulo n={3} tom={g.tom} icone={g.icone}>{g.nome}</Titulo><ListaDev itens={g.itens} /></section>)}</div>
        <section className="td-obra" style={vez(3)}><Titulo n={3} icone="clock" dica="Ainda não funciona. É o que vem a seguir.">Em construção</Titulo><ListaDev itens={EM_CONSTRUCAO} /></section>
        <section style={vez(4)}><Titulo n={3} tom="ia" icone="plus">Vem junto: tudo do plano trama</Titulo><ul className="td-junto">{PLANOS.trama.contem.map((i) => <li key={i.texto}><IconePlano nome={i.icone} tam={18} />{i.texto}</li>)}</ul></section>
      </div>
      <footer className="td-pe">
        <PrecoDev />
        <small>{tem ? 'Este é o seu plano.' : usa ? 'A cobrança ainda não começou. Por enquanto, está tudo aberto.' : 'Renova todo mês. Você cancela em Ajustes.'}</small>
        <button className="btn p kp-cta" onClick={usa ? comecar : assinar}>{usa ? 'Preparar os agentes' : 'Assinar o tramapify. dev'}</button>
      </footer>
    </section>
  );
}

/** O mesmo plano, resumido, ao lado do plano trama. */
export function CardPlanoDev({ atual, ver }: { atual?: boolean; ver: () => void }) {
  return (
    <article className="kp-plano td-card" data-theme="dark" aria-label="Plano tramapify. dev">
      <div className="td-capa"><LogoDev coral altura={52} /><p>{PLANOS.dev.frase}</p></div>
      <div className="td-card-corpo">
        <PrecoDev />
        <Titulo n={4} tom="ok" icone="ok">O que contém</Titulo>
        <ul className="td-lista"><li><IconePlano nome="trama" /><span><b>Tudo do plano trama</b><small>Nada do que você já usa fica de fora.</small></span></li>{DESTAQUES_DEV.map((i) => <li key={i.texto}><IconeDev nome={i.icone} /><span><b>{i.texto}</b><small>{i.nota}</small></span></li>)}</ul>
        <button className="btn p kp-cta" onClick={ver}>{atual ? 'Seu plano: ver o que inclui' : 'Ver tudo o que inclui'}</button>
      </div>
    </article>
  );
}
