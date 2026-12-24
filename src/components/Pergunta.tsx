/**
 * A pergunta do trama na tela (0.42.1): título com marca, texto curto e dois botões. Fica por cima de tudo, uma por vez.
 * A marca é a de "espera você" (âmbar); quando a resposta apaga ou perde algo, é a de erro (vermelha) e o botão também.
 *
 * - Quem apaga ou perde algo abre com o foco em "Cancelar": Enter sem ler não destrói nada.
 * - Esc e clique fora cancelam. Num aviso (um botão só), fecham. Tab anda só entre os botões da pergunta.
 * - O clique que abriu a pergunta não responde por ela: nos primeiros 200 ms nenhum clique conta (o segundo clique de
 *   um clique duplo cairia no fundo e fecharia a pergunta antes de alguém ler). Esc vale na hora: cancelar nunca perde nada.
 * - Se o navegador fechar a janela por conta própria (Esc repetido), vale como cancelar: a pergunta nunca fica presa.
 * - Respondida, o foco volta para o botão que perguntou: quem usa o teclado continua de onde estava.
 * - Esc numa janela com texto por salvar abre a pergunta e ela fica: a mesma tecla não a cancela (ver `abriuAgora`).
 */
import { useEffect, useRef } from 'react';
import { desktop } from '../platform';
import { perguntar, responder, retirar, usePerguntas } from '../data/pergunta';
import { Titulo } from './Titulo';
import type { IconName } from './icons';
import '../styles/pergunta.css';

const FOLGA = 200;
/**
 * O Esc que abriu a pergunta não responde por ela. O navegador trata o Esc como "fechar a janela de cima" logo depois de
 * entregar a tecla à página: se a pergunta abriu durante essa entrega, a tecla para aqui e a pergunta fica para ser lida.
 */
let abriuAgora = false;
if (typeof window !== 'undefined') window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && abriuAgora) e.preventDefault(); });

export function Perguntas() {
  const p = usePerguntas((s) => s.fila[0]);
  const ref = useRef<HTMLDialogElement>(null), desde = useRef(0);
  // as perguntas do processo principal (Frota) entram na mesma fila; registrar aqui é o que acusa o recebimento
  useEffect(() => {
    const ponte = desktop?.pergunta; if (!ponte) return;
    const a = ponte.onAbrir((fora, q) => { void perguntar({ ...q, icone: q.icone as IconName | undefined }, fora).then((sim) => ponte.responder(fora, sim)); });
    const f = ponte.onFechar(retirar);
    return () => { a(); f(); };
  }, []);
  const id = p?.id, cuidado = !!p?.perigo && !p?.aviso;
  useEffect(() => {
    const d = ref.current; if (id === undefined || !d) return;
    const antes = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!d.open) d.showModal();
    desde.current = performance.now(); abriuAgora = true; setTimeout(() => { abriuAgora = false; }, 0);
    d.querySelector<HTMLElement>(cuidado ? '.pg-nao' : '.pg-sim')?.focus();
    // a pergunta sai e o teclado volta para onde estava (Esc de novo pergunta de novo). Se a resposta já levou o foco a outro lugar, fica lá.
    return () => { const a = document.activeElement; if (antes?.isConnected && (!a || a === document.body || d.contains(a))) antes.focus({ preventScroll: true }); };
  }, [id, cuidado]);
  if (!p) return null;
  const clique = (sim: boolean) => { if (performance.now() - desde.current >= FOLGA) responder(p.id, sim); };
  const tab = (e: React.KeyboardEvent<HTMLDialogElement>) => {
    if (e.key !== 'Tab') return;
    const l = [...e.currentTarget.querySelectorAll<HTMLElement>('button')], i = l.indexOf(document.activeElement as HTMLElement);
    e.preventDefault(); l[(i + (e.shiftKey ? l.length - 1 : 1)) % l.length]?.focus();
  };
  return (
    <dialog key={p.id} ref={ref} className={`pg${cuidado ? ' perigo' : ''}`} aria-labelledby="pg-titulo" aria-describedby={p.detalhe ? 'pg-detalhe' : undefined}
      onCancel={(e) => { e.preventDefault(); responder(p.id, !!p.aviso); }} onClose={() => responder(p.id, !!p.aviso)} onKeyDown={tab} onClick={(e) => { if (e.target === e.currentTarget) clique(!!p.aviso); }}>
      <div className="pg-corpo">
        <Titulo n={2} grande tom={cuidado ? 'erro' : 'atencao'} icone={p.icone ?? (p.perigo ? 'alert' : p.aviso ? 'bell' : 'chat')}><span id="pg-titulo">{p.titulo}</span></Titulo>
        {p.detalhe && <p id="pg-detalhe" className="pg-det">{p.detalhe}</p>}
        <div className="pg-pe">
          {!p.aviso && <button type="button" className="btn pg-nao" onClick={() => clique(false)}>Cancelar</button>}
          <button type="button" className="btn p pg-sim" onClick={() => clique(true)}>{p.botao ?? (p.aviso ? 'Entendi' : 'Confirmar')}</button>
        </div>
      </div>
    </dialog>
  );
}
