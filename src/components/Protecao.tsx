/**
 * Rede de proteção das telas: se uma tela quebrar, o app mostra o que houve e um botão para tentar de novo,
 * em vez de ficar todo em branco. O resto do app (menu, conversas, dados) continua funcionando.
 * Com `calada`, a peça que quebrou só some: serve para o que fica por cima das telas (o aviso dos novelos).
 */
import { Component, type ReactNode } from 'react';
import { Estado } from './MarcaMotion';
import { VOZ } from '../data/voz';

type Props = { children: ReactNode; chave?: string; aoInicio?: () => void; calada?: boolean };
type EstadoP = { erro: Error | null; chave?: string };

export class Protecao extends Component<Props, EstadoP> {
  state: EstadoP = { erro: null, chave: this.props.chave };
  static getDerivedStateFromError(erro: Error) { return { erro }; }
  // Trocar de tela limpa o erro: a outra tela abre normalmente.
  static getDerivedStateFromProps(p: Props, s: EstadoP) { return p.chave !== s.chave ? { erro: null, chave: p.chave } : null; }
  componentDidCatch(erro: Error) { console.error('Tela quebrou:', erro); }
  render() {
    const e = this.state.erro;
    if (!e) return this.props.children;
    if (this.props.calada) return null;
    return (
      <div className="protecao">
        <Estado tipo="erro" titulo={VOZ.erro.titulo} texto="Seus dados estão salvos. Tente de novo. Se continuar, mande um print desta tela."
          acao={<>
            <button className="btn p s" onClick={() => this.setState({ erro: null })}>{VOZ.erro.acao}</button>
            <button className="btn s" onClick={() => { this.setState({ erro: null }); this.props.aoInicio?.(); }}>Ir para Espaços</button>
          </>} />
        <details className="protecao-tec"><summary>Detalhe técnico</summary><code>{String(e.message || e).slice(0, 300)}</code></details>
      </div>
    );
  }
}
