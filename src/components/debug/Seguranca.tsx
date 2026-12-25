/** A segurança do Debug, para a pessoa ver e mudar: o que nunca acontece, onde fica o que foi visto e como apagar tudo. */
import { perguntar } from '../../data/pergunta';
import { notify } from '../Notice';
import { entradaDoEditor } from '../../data/debug/sistema';
import { Rotulo, Titulo } from '../Titulo';
import type { IconName } from '../icons';
import { Icon } from '../ui';
import { configurar, debugReal, esvaziarDebug, useDebug } from './corrida';
import { Janela } from './Janela';
import { Chave, Escolha } from './partes';

const NUNCA: [IconName, string, string][] = [
  ['eye', 'Só olha', 'Não aperta botão, não preenche campo e não apaga nada.'],
  ['key', 'Não vê a sua senha', 'Você digita na página do sistema. O trama não lê nem guarda.'],
  ['hand', 'Segura o que grava', 'Pedido que parece gravar, apagar ou sair não chega ao sistema.'],
  ['plug', 'Da API, só busca', 'Faz só pedidos que leem, e só no endereço dela. A resposta é conferida e jogada fora.'],
  ['globe', 'Pede a sua palavra', 'O sistema de verdade só é olhado quando você confirma, a cada passada.'],
  ['spark', 'Protege o que a IA lê', 'Senha, chave, e-mail, telefone e documento saem antes. Foto não vai. Um nome escrito na tela pode ir.'],
];
export function Seguranca({ onFechar }: { onFechar: () => void }) {
  const { config, protegido, sistemas } = useDebug(), disco = config.guardar === 'cifrado' && protegido, doEditor = sistemas.some((s) => entradaDoEditor(s, { config, protegido }));
  const apagar = async () => { if (!await perguntar({ titulo: 'Apagar tudo o que o Debug guardou?', detalhe: `Vão embora os sistemas da lista, as entradas, as fotos e os resultados. Os seus sistemas não mudam.${doEditor ? ' Nos projetos deste computador, você sai também no Editor de telas.' : ''}`, botao: 'Apagar tudo', icone: 'trash', perigo: true })) return; await esvaziarDebug(); notify('O Debug está vazio.', 'ok'); onFechar(); };
  return (
    <Janela nome="Segurança do Debug" titulo={<Titulo n={2} tom="ok" icone="lock">Segurança do Debug</Titulo>} classe="dg-form" fundoFecha onFechar={onFechar}>
      <div className="fr-form">
        <ul className="dg-nunca">{NUNCA.map(([i, t, d]) => <li key={t}><span aria-hidden><Icon name={i} size={16} /></span><b>{t}</b><p>{d}</p></li>)}</ul>
        <div className="fr-campo"><Rotulo icone="lock">Onde fica o que foi visto</Rotulo>
          {!protegido ? <p className="fr-aviso"><Icon name="alert" size={16} /><span>Este computador não tem um lugar seguro para a chave. Por isso o Debug não grava nada: tudo some quando o trama fecha.</span></p>
            : <Escolha nome="Onde fica o que foi visto" valor={config.guardar} onTroca={(guardar) => void configurar({ ...config, guardar })} opcoes={[{ v: 'cifrado', t: 'Cifrado neste computador', dica: 'Criptografia AES-256. A chave fica no cofre do computador, e não sai dele.' }, { v: 'memoria', t: 'Só até fechar', dica: 'Fechou o trama, some: entradas, fotos e resultados. Só a lista de sistemas fica, cifrada.' }]} />}
          {doEditor && <p className="fr-dica">Projeto deste computador usa a entrada do Editor de telas. O cookie dela é cifrado. O que o projeto guarda fora dele, não.</p>}
          <p className="fr-dica">A resposta da IA fica na conversa, e o pedido de conserto, na tarefa da Frota.</p>
        </div>
        <Chave ligada={config.fotos} rotulo="Tirar foto das telas" dica={config.fotos ? `As fotos podem mostrar dados do sistema. Elas ficam só aqui${disco ? ', cifradas' : ', na memória'}, e não vão para a IA.` : 'Sem foto, você vê os problemas pelo nome, e não em cima da tela.'} onTroca={(fotos) => void configurar({ ...config, fotos })} />
      </div>
      <footer className="nv-jan-pe fr-pe">{debugReal && sistemas.length > 0 && <span className="dg-form-a"><button type="button" className="btn g perigo" onClick={() => void apagar()}><Icon name="trash" size={13} />Apagar tudo o que o Debug guardou</button></span>}<button type="button" className="btn p" onClick={onFechar}>Pronto</button></footer>
    </Janela>
  );
}
