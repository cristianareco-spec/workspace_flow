/** Antes de editar ao vivo: em que pasta deste computador está o código do app. É nela que o trama grava. */
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { desktop } from '../../platform';
import { nomeDaRaiz } from '../../data/comecar';
import { nomesDeProjeto } from '../../data/frota';
import { lembrarProjetos, useProjetosFrota } from '../../data/frotaStore';
import type { OndeRemoto } from '../../data/telas/espelho';
import { fraseDoErro } from '../../data/voz';
import { useTecladoPreso, voltaDoTab } from '../teclado';
import { Titulo } from '../Titulo';
import { Icon } from '../ui';
import { abrirNaFrota, largarAoVivo, pastaDaVez, telaAoVivo, useAoVivo } from './aoVivo';

export function EscolherPasta() {
  const onde = useAoVivo((s) => s.onde), navigate = useNavigate(), ja = onde && telaAoVivo(onde);
  // a janela desta tela já está aberta: é só ir até ela
  useEffect(() => { if (onde && ja) navigate(abrirNaFrota(onde, ja.root, '')); }, [onde, ja, navigate]);
  useEffect(() => largarAoVivo, []);
  return onde && !ja ? <Janela onde={onde} /> : null;
}
function Janela({ onde }: { onde: OndeRemoto }) {
  const caixa = useRef<HTMLDivElement>(null), navigate = useNavigate(), antes = pastaDaVez(onde), l = nomesDeProjeto(useProjetosFrota()), [erro, setErro] = useState(''), lista = [...l].sort((a, b) => Number(b[0] === antes) - Number(a[0] === antes));
  useTecladoPreso(caixa, largarAoVivo); useEffect(() => { caixa.current?.querySelector<HTMLElement>('.as-pasta-c button, .nv-jan-pe .btn.p')?.focus(); }, []);
  const vai = (root: string, nome: string) => navigate(abrirNaFrota(onde, root, nome));
  const outra = async () => { setErro(''); try { const r = await desktop?.proj.pick(); if (!r) return; lembrarProjetos([r]); vai(r, nomeDaRaiz(r)); } catch (e) { setErro(fraseDoErro(e, 'abrir a pasta')); } };
  return (
    <div className="nv-fundo" onMouseDown={(e) => { if (e.target === e.currentTarget) largarAoVivo(); }}>
      <div ref={caixa} tabIndex={-1} className="nv-jan as-pasta nokey" role="dialog" aria-modal="true" aria-label="Onde está o código" onKeyDown={(e) => { e.stopPropagation(); voltaDoTab(e, e.currentTarget); if (e.key === 'Escape') largarAoVivo(); }}>
        <header className="nv-jan-hd"><Titulo tom="codigo" icone="folder">Onde está o código?</Titulo><button className="btn g i" onClick={largarAoVivo} aria-label="Fechar"><Icon name="x" size={14} /></button></header>
        <div className="as-pasta-c">
          <p>Escolha a pasta do projeto que aparece nessa tela. É nela que o trama grava o que você mudar.</p>
          {lista.length > 0 && <ul>{lista.map(([r, n]) => <li key={r}><button onClick={() => vai(r, n)} title={r}><Icon name="folder" size={16} /><span><b>{n}</b><small>{r === antes ? 'Usada da última vez' : r}</small></span></button></li>)}</ul>}
          <p>{'porta' in onde ? 'O Chrome precisa estar no endereço em que o projeto roda, como localhost:5173.' : 'O app precisa estar aberto no endereço em que o projeto roda, com o número deste computador na rede, como 192.168.0.10:5173. Um app já empacotado só mostra a tela.'}</p>
          {erro && <p className="as-erro" role="alert">{erro}</p>}
        </div>
        <footer className="nv-jan-pe"><button className="btn" onClick={largarAoVivo}>Cancelar</button><button className={`btn${lista.length ? '' : ' p'}`} onClick={() => void outra()}><Icon name="open" size={14} />Escolher uma pasta</button></footer>
      </div>
    </div>
  );
}
