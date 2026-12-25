/** Os sistemas que a pessoa acompanha, com a saúde de cada um. Sem nenhum, a tela mostra o que o Debug faz com fotos de verdade do exemplo. */
import { useEffect, useMemo, useState } from 'react';
import { haQuanto } from '../../data/central';
import { abertas } from '../../data/debug/passada';
import { contas } from '../../data/debug/saude';
import { enderecoDigitado } from '../../data/debug/sistema';
import type { Sistema } from '../../data/debug/tipos';
import { LINK_DOWNLOAD } from '../Compartilhar';
import { Carregando, Estado } from '../MarcaMotion';
import { Titulo } from '../Titulo';
import { Icon } from '../ui';
import { Bicho } from './Bicho';
import { abrirDebug, debugReal, lerCorrida, useCorrida, useDebug, useTelas } from './corrida';
import { EXEMPLO, arquivoDoExemplo } from './motorExemplo';
import { BarraSaude, hostDe, SeloAmbiente, vezes } from './partes';
import { MARCA_SAUDE } from './saudes';

type Props = { abrir: (id: string) => void; cacar: (s: Sistema) => void; novo: (endereco?: string) => void; editar: (s: Sistema) => void };
export function Sistemas({ abrir, cacar, novo, editar }: Props) {
  const { lida, erro, sistemas } = useDebug(), lista = sistemas.filter((s) => s.id !== EXEMPLO);
  if (!lida) return <Carregando texto="Abrindo o Debug" />;
  if (erro) return <div className="fr-vazio"><Estado tipo="erro" titulo="O Debug não abriu." texto={erro} acao={<button className="btn" onClick={() => void abrirDebug()}><Icon name="reload" size={14} />Tentar de novo</button>} /></div>;
  if (!lista.length) return <Comeco exemplo={() => abrir(EXEMPLO)} novo={novo} />;
  return (
    <div className="dg-lista">
      {lista.map((s) => <Cartao key={s.id} s={s} abrir={() => abrir(s.id)} cacar={() => cacar(s)} editar={() => editar(s)} />)}
      <button className="dg-mais" onClick={() => novo()}><Icon name="plus" size={18} /><b>Novo sistema</b><span>Pelo endereço, neste computador ou de teste.</span></button>
    </div>
  );
}

function Cartao({ s, abrir, cacar, editar }: { s: Sistema; abrir: () => void; cacar: () => void; editar: () => void }) {
  const c = useCorrida(s.id), telas = useTelas(s, c), andando = !!c.andando; useEffect(() => { void lerCorrida(s.id); }, [s.id]);
  const pior = telas.some((t) => t.saude === 'quebrada') ? 'quebrada' : telas.some((t) => t.saude === 'atencao') ? 'atencao' : telas.some((t) => t.saude === 'boa') ? 'boa' : 'fila', m = MARCA_SAUDE[pior];
  // as piores primeiro: é o que a pessoa quer reconhecer de longe
  const fotos = useMemo(() => [...telas].filter((t) => t.prova?.foto && c.fotos[t.prova.foto]).sort((a, b) => ORDEM[a.saude] - ORDEM[b.saude]).slice(0, 3).map((t) => c.fotos[t.prova!.foto!]), [telas, c.fotos]);
  return (
    <article className="dg-sis">
      <Titulo n={2} tom={m.tom} icone={andando ? undefined : m.icone} marca={andando ? <Bicho size={18} vivo /> : undefined} title={s.nome} lado={<SeloAmbiente a={s.ambiente} />}>{s.nome}</Titulo>
      <button className="dg-sis-b" onClick={abrir} aria-label={`Abrir ${s.nome}`}>
        <code>{hostDe(s.url)}</code>
        <span className="dg-fotos" aria-hidden>{fotos.length ? fotos.map((u) => <img key={u} src={u} alt="" />) : <span className="dg-sem"><Icon name="grid" size={18} /></span>}</span>
      </button>
      {(andando || (c.passada && abertas(c.passada) > 0)) && telas.length ? <BarraSaude c={contas(telas)} /> : <p className="fr-dica">{c.aviso?.diz ?? (c.lida ? 'Nenhuma tela aberta ainda.' : 'Lendo o que ficou da última vez.')}</p>}
      <footer>
        <small>{andando ? 'Caçando agora' : s.visto ? `Visto ${haQuanto(s.visto, Date.now())}` : 'Ainda não visto'}</small>
        <button className="btn sm i" onClick={editar} aria-label={`Configurar ${s.nome}`} title="Endereço, entrada e o que ele pode"><Icon name="cog" size={14} /></button>
        {andando ? <button className="btn sm" onClick={abrir}><Icon name="eye" size={13} />Acompanhar</button> : <button className="btn sm p" onClick={cacar}><Icon name="debug" size={14} />Caçar problemas</button>}
      </footer>
    </article>
  );
}
const ORDEM = { quebrada: 0, atencao: 1, boa: 2, entrada: 3, fora: 4, pulada: 5, vendo: 6, fila: 7 };

/** A primeira vez. As três abas são fotos que o próprio Debug tirou da loja de exemplo, e o besouro anda por cima delas até a quebrada. */
function Comeco({ exemplo, novo }: { exemplo: () => void; novo: (endereco?: string) => void }) {
  const [texto, setTexto] = useState(''), [erro, setErro] = useState('');
  const vai = () => { const r = enderecoDigitado(texto); if (!r.url) { setErro(r.porque || 'Escreva o endereço do sistema.'); return; } novo(texto); };
  return (
    <div className="dg-comeco">
      <section>
        <Titulo n={2} tom="ia" icone="debug" grande>Ache o que está quebrado no seu sistema</Titulo>
        <p>Você entra com a sua conta de teste. O trama abre cada tela, uma aba para cada, e mostra o que está com problema.</p>
        {debugReal ? <form onSubmit={(e) => { e.preventDefault(); vai(); }} noValidate>
          <label htmlFor="dg-endereco">Endereço do sistema</label>
          <div className="fr-linha"><input id="dg-endereco" className="field dg-url" value={texto} placeholder="localhost:3000 ou staging.empresa.com" autoComplete="off" spellCheck={false} aria-invalid={!!erro} aria-describedby={erro ? 'dg-endereco-erro' : undefined} onChange={(e) => { setTexto(e.target.value); setErro(''); }} /><button className="btn p">Continuar</button></div>
          {erro && <p id="dg-endereco-erro" className="dg-erro" role="alert">{erro}</p>}
          <button type="button" className="btn g" onClick={exemplo}><Icon name="play" size={13} />Ver um exemplo</button>
        </form> : <div className="fr-linha"><button className="btn p" onClick={exemplo}><Icon name="play" size={14} />Ver o exemplo</button>{LINK_DOWNLOAD && <a className="btn" href={LINK_DOWNLOAD} target="_blank" rel="noreferrer"><Icon name="download" size={14} />Baixar o app</a>}</div>}
        <p className="dg-seguro"><Icon name="lock" size={14} />O trama só olha. Não aperta botão, não grava e não vê a sua senha.</p>
      </section>
      <Previa />
    </div>
  );
}
const PREVIA: { foto: string; nome: string; diz: string; k: 'quebrada' | 'atencao' | 'boa' }[] = [
  { foto: 'a-pedidos-p.jpg', nome: 'Pedidos', diz: 'Abre, responde e aparece inteira.', k: 'boa' }, { foto: 'a-produtos-p.jpg', nome: 'Produtos', diz: '2 imagens quebradas', k: 'atencao' }, { foto: 'a-clientes-3-p.jpg', nome: 'Ficha do cliente', diz: 'Erro no programa da tela', k: 'quebrada' },
];
function Previa() {
  return (
    <div className="dg-previa">
      <ol aria-label={`O que você vê: ${vezes(PREVIA.length, 'tela', 'telas')} do exemplo`}>
        {PREVIA.map((p) => <li key={p.foto} className={`dg-aba s-${p.k}`}><header className="dg-aba-t"><Titulo tom={MARCA_SAUDE[p.k].tom} icone={MARCA_SAUDE[p.k].icone}>{p.nome}</Titulo></header><div className="dg-janela"><span className="dg-foto"><img src={arquivoDoExemplo(p.foto)} alt="" /></span><p className="dg-frase"><span>{p.diz}</span></p></div></li>)}
      </ol>
      <span className="dg-passeio" aria-hidden><Bicho size={40} vivo /></span>
    </div>
  );
}
