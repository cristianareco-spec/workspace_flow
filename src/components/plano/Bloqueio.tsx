/**
 * Momentos de bloqueio por plano, do maior ao menor:
 * - TelaBloqueada (TelaBloqueada.tsx): a tela inteira é do plano (ex.: Novelos).
 * - VeuPlano: mostra o recurso de verdade, desfocado, com o cadeado na frente.
 * - CardBloqueado: um card dentro de uma grade.
 * - SeloPlano: etiqueta em menus e botões.
 * - AvisoLimite: quanto já foi usado de um limite.
 * Todos aceitam só o nome do recurso; título, texto e plano vêm de src/data/planos.ts.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PLANOS, RECURSOS, abrirBloqueio, abrirPlanos, precoPorMes, useTemAcesso, type Recurso } from '../../data/planos';
import { TextoAnimado } from '../MarcaMotion';
import { Cadeado, Guarda, IconePlano, type EstadoCadeado } from './desenhos';

/** Toque num cadeado fechado: ele balança e volta. */
function useNegar() {
  const [estado, setEstado] = useState<EstadoCadeado>('fechado');
  const t = useRef(0);
  useEffect(() => () => window.clearTimeout(t.current), []);
  const negar = () => { setEstado('negando'); window.clearTimeout(t.current); t.current = window.setTimeout(() => setEstado('fechado'), 620); };
  return { estado, negar };
}

/** Miolo do bloqueio: o guarda, a frase e o próximo passo. */
export function ConteudoBloqueio({ recurso, verPlanos = abrirPlanos, voltar }: { recurso: Recurso; verPlanos?: () => void; voltar?: () => void }) {
  const r = RECURSOS[recurso];
  const aVenda = PLANOS[r.exige].centavos != null;
  const { estado, negar } = useNegar();
  return (
    <div className="kp-bloqueio">
      <button type="button" className="kp-guarda-bt" onClick={negar} aria-label="Cadeado fechado" tabIndex={-1}><Guarda estado={estado} tam={208} /></button>
      <TextoAnimado as="b" className="kp-titulo" texto={r.titulo} />
      <p className="kp-texto">{r.texto}</p>
      <div className="kp-acoes">
        {aVenda && <button className="btn p kp-cta" onClick={verPlanos}>Ver o plano {PLANOS[r.exige].nome}</button>}
        {voltar && <button className="btn g kp-cta" onClick={voltar}>{aVenda ? 'Agora não' : 'Entendi'}</button>}
      </div>
      {aVenda && <p className="kp-linha-preco">{precoPorMes(r.exige)}</p>}
    </div>
  );
}

/** O recurso aparece por trás, desfocado e sem receber clique nem foco. */
export function VeuPlano({ recurso, children }: { recurso: Recurso; children: ReactNode }) {
  const pode = useTemAcesso(recurso);
  const { estado, negar } = useNegar();
  const r = RECURSOS[recurso];
  if (pode) return <>{children}</>;
  return (
    <div className="kp-veu" onClick={negar}>
      <div className="kp-veu-fundo" inert aria-hidden>{children}</div>
      <div className="kp-veu-frente">
        <Cadeado estado={estado} tam={72} />
        <b>{r.titulo}</b>
        <button className="btn p" onClick={(e) => { e.stopPropagation(); abrirBloqueio(recurso); }}><IconePlano nome="cadeado-aberto" tam={16} />Desbloquear</button>
      </div>
    </div>
  );
}

/** Card de recurso trancado, para grades (modelos, novelos, integrações). */
export function CardBloqueado({ recurso }: { recurso: Recurso }) {
  const r = RECURSOS[recurso];
  return (
    <button type="button" className="kp-card" onClick={() => abrirBloqueio(recurso)}>
      <span className="kp-card-topo"><IconePlano nome={r.icone} tam={28} /><Cadeado tam={36} /></span>
      <b>{r.nome}</b>
      <span className="kp-card-txt">{r.texto}</span>
      <span className="kp-card-pe">{PLANOS[r.exige].centavos == null ? 'Em breve' : `No plano ${PLANOS[r.exige].nome}`}</span>
    </button>
  );
}

/** Etiqueta pequena ao lado de um item de menu. Some sozinha quando o plano cobre. */
export function SeloPlano({ recurso }: { recurso: Recurso }) {
  const pode = useTemAcesso(recurso);
  if (pode) return null;
  const p = PLANOS[RECURSOS[recurso].exige];
  return <span className="kp-selo"><IconePlano nome={p.centavos == null ? 'em-breve' : 'cadeado'} tam={14} />{p.nome}</span>;
}

/** Medidor de limite. Vira aviso a partir de 80% e bloqueio em 100%. */
export function AvisoLimite({ nome, usado, limite, recurso }: { nome: string; usado: number; limite: number; recurso: Recurso }) {
  const k = limite > 0 ? Math.min(1, usado / limite) : 1;
  const cheio = usado >= limite;
  return (
    <div className={`kp-limite${cheio ? ' cheio' : k >= 0.8 ? ' perto' : ''}`}>
      <div className="kp-limite-topo"><b><IconePlano nome="limite" tam={16} /> {nome}</b><span>{usado} de {limite}</span></div>
      <div className="kp-limite-barra" role="meter" aria-label={nome} aria-valuemin={0} aria-valuemax={limite} aria-valuenow={Math.min(usado, limite)}><i style={{ width: `${k * 100}%` }} /></div>
      <div className="kp-limite-pe">
        <span>{cheio ? 'Você chegou ao limite. O que já existe continua aqui.' : k >= 0.8 ? 'Está quase no limite.' : 'Tem espaço de sobra.'}</span>
        {k >= 0.8 && <button className="btn" onClick={() => abrirBloqueio(recurso)}>Ampliar</button>}
      </div>
    </div>
  );
}
