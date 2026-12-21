/**
 * Rede de proteção das telas: se uma tela quebrar, o app mostra o que houve e um botão para tentar de novo,
 * em vez de ficar todo em branco. O resto do app (menu, conversas, dados) continua funcionando.
 */
import { Component, type ReactNode } from 'react';

type Props = { children: ReactNode; chave?: string; aoInicio?: () => void };
type Estado = { erro: Error | null; chave?: string };

export class Protecao extends Component<Props, Estado> {
  state: Estado = { erro: null, chave: this.props.chave };
  static getDerivedStateFromError(erro: Error) { return { erro }; }
  // Trocar de tela limpa o erro: a outra tela abre normalmente.
  static getDerivedStateFromProps(p: Props, s: Estado) { return p.chave !== s.chave ? { erro: null, chave: p.chave } : null; }
  componentDidCatch(erro: Error) { console.error('Tela quebrou:', erro); }
  render() {
    const e = this.state.erro;
    if (!e) return this.props.children;
    return (
      <div className="protecao" role="alert">
        <b>Esta tela encontrou um problema.</b>
        <p className="t3">Seus dados estão salvos. Tente de novo; se continuar, mande um print desta mensagem.</p>
        <code>{String(e.message || e).slice(0, 300)}</code>
        <div className="row">
          <button className="btn p s" onClick={() => this.setState({ erro: null })}>Tentar de novo</button>
          <button className="btn s" onClick={() => { this.setState({ erro: null }); this.props.aoInicio?.(); }}>Ir para Espaços</button>
        </div>
      </div>
    );
  }
}
