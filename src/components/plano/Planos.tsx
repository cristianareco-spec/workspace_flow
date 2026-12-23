/** Escolha de plano: o card do plano à venda, o que ainda vem e (opcional) o grátis. Os textos vêm de src/data/planos.ts. */
import { OFERTA, PLANOS, abrirPlanoDev, valor, type ItemPlano, type PlanoId } from '../../data/planos';
import { TextoAnimado } from '../MarcaMotion';
import { Titulo } from '../Titulo';
import { Emblema, IconePlano } from './desenhos';
import { CardPlanoDev } from './PlanoDev';

function Lista({ itens, fora }: { itens: ItemPlano[]; fora?: boolean }) {
  return (
    <ul className={`kp-lista${fora ? ' fora' : ''}`}>
      {itens.map((i) => (
        <li key={i.texto}>
          <IconePlano nome={i.icone} />
          <span>{fora && <span className="sr">Não contém: </span>}{i.texto}{i.nota && <small>{i.nota}</small>}</span>
        </li>
      ))}
    </ul>
  );
}

function Preco({ centavos }: { centavos: number }) {
  if (!centavos) return <p className="kp-preco"><b>Grátis</b></p>;
  return <p className="kp-preco"><span>R$</span><b>{valor(centavos)}</b><span>por mês</span></p>;
}

export function CardsPlanos({ atual, assinar, avisar, ocupado }: {
  atual?: PlanoId | null;
  assinar: (p: PlanoId) => void;
  /** Se existir, o plano "em breve" ganha o botão para entrar na lista de aviso. */
  avisar?: (p: PlanoId) => void;
  ocupado?: boolean;
}) {
  const t = PLANOS.trama, teia = PLANOS.teia, s = PLANOS.semente;
  const dias = OFERTA.diasDeTeste;
  return (
    <div className={`kp-planos${OFERTA.mostrarGratis ? ' com-gratis' : ''}`}>
      {OFERTA.mostrarGratis && (
        <article className="kp-plano" aria-label="Plano semente">
          <header><Emblema plano="semente" tam={76} /><h3>{s.nome}</h3><p>{s.frase}</p></header>
          <Preco centavos={s.centavos ?? 0} />
          <Titulo n={4} tom="ok" icone="ok">O que contém</Titulo><Lista itens={s.contem} />
          <Titulo n={4} icone="minus">O que não contém</Titulo><Lista itens={s.naoContem} fora />
          <button className="btn kp-cta" disabled={ocupado || atual === 'semente'} onClick={() => assinar('semente')}>{atual === 'semente' ? 'Seu plano atual' : 'Começar grátis'}</button>
        </article>
      )}

      {/* data-theme fixo: o card principal é sempre tinta com coral, nos dois temas. */}
      <article className="kp-plano principal" data-theme="dark" aria-label="Plano trama">
        <span className="kp-plano-arte"><Emblema plano="trama" tam={230} /></span>
        <header><h3>{t.nome}<i>.</i></h3><p>{t.frase}</p></header>
        <Preco centavos={t.centavos ?? 0} />
        <div className="kp-plano-duas">
          <div><Titulo n={4} tom="ok" icone="ok">O que contém</Titulo><Lista itens={t.contem} /></div>
          <div><Titulo n={4} icone="minus">O que não contém</Titulo><Lista itens={t.naoContem} fora /><p className="kp-plano-obs">O que é de empresa fica para o plano teia.</p></div>
        </div>
        <footer>
          <button className="btn p kp-cta" disabled={ocupado || atual === 'trama'} onClick={() => assinar('trama')}>{atual === 'trama' ? 'Seu plano atual' : dias ? `Testar por ${dias} dias` : 'Assinar o plano trama'}</button>
          <small>{dias ? `Depois, R$\u00a0${valor(t.centavos ?? 0)} por mês. ` : 'Renova todo mês. '}Você cancela em Ajustes.</small>
        </footer>
      </article>

      <CardPlanoDev atual={atual === 'dev'} ver={abrirPlanoDev} />

      <article className="kp-plano breve" aria-label="Plano teia, em breve">
        <header><Emblema plano="teia" tam={64} /><div><h3>{teia.nome}</h3><p>{teia.frase}</p></div></header>
        <p className="kp-breve"><IconePlano nome="em-breve" tam={18} />Em breve</p>
        <div className="kp-breve-lista"><Titulo n={4} tom="ia" icone="spark">O que vai conter</Titulo><Lista itens={teia.contem} /></div>
        {avisar && <button className="btn kp-cta" onClick={() => avisar('teia')}>Avisar quando sair</button>}
      </article>
    </div>
  );
}

/** Página ou miolo da janela: título + cards. */
export function EscolherPlano(p: Parameters<typeof CardsPlanos>[0]) {
  return (
    <section className="kp-escolher">
      <TextoAnimado as="b" className="kp-titulo" texto={OFERTA.mostrarGratis ? 'Escolha como começar.' : 'Escolha o seu plano.'} />
      <CardsPlanos {...p} />
    </section>
  );
}

const L = ({ w, h = 12 }: { w: string; h?: number }) => <span className="esq-p esq-linha" style={{ width: w, height: h }} />;
/** Enquanto preço e plano atual ainda estão chegando. */
export function EsqueletoPlanos() {
  return (
    <div className="kp-planos esq kp-esq" role="status">
      <span className="esq-sr">Carregando os planos</span>
      <div className="kp-plano principal" data-theme="dark"><L w="34%" h={26} /><L w="58%" /><L w="46%" h={48} />{[70, 82, 64, 76, 58].map((w) => <L key={w} w={`${w}%`} />)}<L w="100%" h={44} /></div>
      <div className="kp-plano breve"><L w="40%" h={26} /><L w="70%" /><L w="50%" h={24} />{[72, 60, 66].map((w) => <L key={w} w={`${w}%`} />)}</div>
    </div>
  );
}
