/**
 * Ligar a API do sistema. O trama procura a descrição que ela publica, mostra o que vai conferir e o que fica de fora, e a
 * pessoa confirma onde ela atende e como entrar. A chave vai direto para o cofre: não fica nesta tela nem vai para a IA.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { basesDe, lerDescricao, ligar, porqueNao, soltar } from '../../data/debug/descricao';
import { vistosDe, type TelaPronta } from '../../data/debug/saude';
import { ambienteDe, enderecoDigitado, NOME_AMBIENTE, ondeRoda } from '../../data/debug/sistema';
import type { Ambiente, Descricao, Sistema } from '../../data/debug/tipos';
import { perguntar } from '../../data/pergunta';
import { fraseDoErro } from '../../data/voz';
import { TextoAnimado } from '../MarcaMotion';
import { Tecendo } from '../plano/desenhos';
import { Rotulo, Titulo } from '../Titulo';
import { Icon } from '../ui';
import { desligarApi, ligarApi, motorDe, useDebug, type Corrida } from './corrida';
import { origemDe } from './ir';
import { Janela } from './Janela';
import { Escolha, SeloAmbiente, semHttp } from './partes';

type Achada = { d: Descricao; /** O endereço de onde ela veio, ou o nome do arquivo. */ onde: string };
type Props = { s: Sistema; c: Corrida; telas: TelaPronta[]; onFechar: () => void; /** Ligou: falta conferir. */ onLigada: () => void };
export function LigarApi({ s, c, telas, onFechar, onLigada }: Props) {
  const [achada, setAchada] = useState<Achada | null>(() => (c.api ? { d: soltar(c.api), onde: c.api.onde } : null)), [trocando, setTrocando] = useState(false);
  return (
    <Janela nome="Ligar a API" titulo={<Titulo n={2} tom="codigo" icone="plug">{achada && c.api && !trocando ? 'A API do sistema' : 'Ligar a API'}</Titulo>} classe="dg-form" onFechar={onFechar}>
      {achada ? <Confirmar key={achada.onde} s={s} c={c} telas={telas} achada={achada} nova={trocando || !c.api} onTrocar={() => { setTrocando(true); setAchada(null); }} onFechar={onFechar} onLigada={onLigada} />
        : <Achar s={s} sabido={trocando ? '' : s.api?.onde ?? ''} sozinho={!trocando} onAchou={setAchada} onFechar={onFechar} />}
    </Janela>
  );
}

/* ---------- achar a descrição ---------- */
const MAX_ARQUIVO = 8_000_000;
const naoDeu = (r: { status?: number; erro?: string }) => (r.status === 401 || r.status === 403 ? 'Este endereço pede entrada. Entre no sistema e tente de novo, ou use o arquivo.' : r.status && r.status >= 400 ? `Não há nada neste endereço (${r.status}). Confira e tente de novo.` : r.erro ? 'Este endereço não respondeu. Confira e tente de novo.' : 'Abriu, mas não é a descrição de uma API. Ela costuma se chamar openapi.json ou swagger.json.');
/** `sozinho`: começa a procurar sem esperar o clique. Num endereço de verdade, só com o clique e com a palavra da pessoa. */
function Achar({ s, sabido, sozinho, onAchou, onFechar }: { s: Sistema; /** De onde a descrição veio da outra vez. */ sabido: string; sozinho: boolean; onAchou: (a: Achada) => void; onFechar: () => void }) {
  const [modo, setModo] = useState<'procurar' | 'endereco' | 'arquivo'>(sabido ? 'endereco' : 'procurar'), [texto, setTexto] = useState(sabido), [indo, setIndo] = useState(false), [erro, setErro] = useState(''), vez = useRef(0), arquivo = useRef<HTMLInputElement>(null);
  const le = async (traz: () => Promise<{ texto: string; onde: string } | string>) => {
    const esta = ++vez.current, vale = () => esta === vez.current; setErro(''); setIndo(true);
    try { const r = await traz(); if (!vale()) return; if (typeof r === 'string') { setErro(r); return; } const d = await lerDescricao(r.texto); if (vale()) onAchou({ d, onde: r.onde }); }
    catch (e) { if (vale()) setErro(fraseDoErro(e, 'ler a descrição da API')); } finally { if (vale()) setIndo(false); }
  };
  const deVerdade = (u: string) => ondeRoda(s, u) === 'producao';
  const procurar = async () => {
    const palavra = deVerdade(s.url); if (palavra && !await perguntar({ titulo: 'Procurar no sistema de verdade?', detalhe: `O trama pede a “${s.nome}” alguns endereços de costume, como openapi.json. Só lê, e não grava nada.`, botao: 'Pode procurar', icone: 'globe' })) return;
    await le(async () => { const r = await motorDe(s.id).apiLer(s.id, undefined, { palavra }); return r.texto ? { texto: r.texto, onde: r.url ?? '' } : `Não achei${r.olhei ? ` em ${r.olhei} lugares de costume` : ''}. Peça o endereço ou o arquivo a quem fez o sistema.`; });
  };
  const doEndereco = async () => { const e = enderecoDigitado(texto); if (!e.url) { setErro(e.porque || 'Escreva o endereço da descrição.'); return; }
    const palavra = deVerdade(e.url); if (palavra && !await perguntar({ titulo: 'Ler num endereço de verdade?', detalhe: `“${new URL(e.url).host}” não parece de teste. O trama lê a descrição da API, e não grava nada.`, botao: 'Pode ler', icone: 'globe' })) return;
    await le(async () => { const r = await motorDe(s.id).apiLer(s.id, e.url, { palavra }); return r.texto ? { texto: r.texto, onde: r.url ?? e.url } : naoDeu(r); }); };
  const doArquivo = (f?: File) => { if (!f) return; if (f.size > MAX_ARQUIVO) { setErro('Este arquivo é grande demais: o limite é 8 MB.'); return; } void le(async () => ({ texto: await f.text(), onde: f.name })); };
  /** Fechou a folha, ou escolheu outro jeito: ninguém mais espera a leitura, e o motor para de pedir. */
  const para = () => { vez.current++; void motorDe(s.id).apiParar(s.id).catch(() => undefined); };
  const troca = (m: typeof modo) => { para(); setIndo(false); setErro(''); setModo(m); };
  // procura uma vez, quando a folha abre
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (sozinho && !deVerdade(sabido || s.url)) void (sabido ? doEndereco() : procurar()); return para; }, []);
  return (<>
    <div className="fr-form">
      <p className="fr-dica">A API é de onde as telas tiram os dados. O trama lê a descrição dela e confere cada chamada, mesmo as que nenhuma tela usa. As telas continuam vindo do sistema: a API traz os dados, e não o desenho.</p>
      <div className="fr-campo"><Rotulo icone="doc">Onde está a descrição da API</Rotulo>
        <Escolha nome="Onde está a descrição da API" valor={modo} onTroca={troca} opcoes={[{ v: 'procurar', t: 'Procurar no sistema', dica: indo ? undefined : 'O trama olha nos lugares em que os sistemas costumam deixar.' }, { v: 'endereco', t: 'Tenho o endereço', dica: 'Serve o arquivo ou a página de documentação.' }, { v: 'arquivo', t: 'Tenho o arquivo', dica: 'OpenAPI, Swagger ou uma coleção do Postman. Chave que vier dentro dele não é guardada.' }]} />
      </div>
      {indo && <div className="dg-procura" role="status"><Tecendo tam={92} /><TextoAnimado as="b" texto={modo === 'procurar' ? 'Procurando a descrição' : 'Lendo a descrição'} /></div>}
      {!indo && modo === 'procurar' && <button type="button" className="btn dg-so" onClick={() => void procurar()}><Icon name={erro ? 'reload' : 'search'} size={14} />{erro ? 'Procurar de novo' : 'Procurar agora'}</button>}
      {!indo && modo === 'endereco' && <form className="fr-linha" onSubmit={(e) => { e.preventDefault(); void doEndereco(); }}><input className="field dg-url" aria-label="Endereço da descrição" value={texto} autoFocus placeholder="staging.empresa.com/api/openapi.json" autoComplete="off" spellCheck={false} aria-invalid={!!erro} onChange={(e) => setTexto(e.target.value)} /><button className="btn p">Ler</button></form>}
      {!indo && modo === 'arquivo' && <><button type="button" className="btn dg-so" onClick={() => arquivo.current?.click()}><Icon name="upload" size={14} />Escolher arquivo</button><input ref={arquivo} type="file" hidden accept=".json,.yaml,.yml,application/json" aria-label="Arquivo da descrição" onChange={(e) => { doArquivo(e.target.files?.[0]); e.target.value = ''; }} /></>}
      {erro && <p className="fr-erro" role="alert">{erro}</p>}
    </div>
    <footer className="nv-jan-pe fr-pe"><small>O trama só busca dados. Nada é gravado na API.</small><button type="button" className="btn" onClick={onFechar}>Cancelar</button></footer>
  </>);
}

/* ---------- confirmar e ligar ---------- */
function Confirmar({ s, c, telas, achada: { d, onde }, nova, onTrocar, onFechar, onLigada }: Props & { achada: Achada; /** Outra descrição, ou a primeira. */ nova: boolean; onTrocar: () => void }) {
  const antes = s.api, casa = origemDe(s.url), vistos = useMemo(() => vistosDe(telas), [telas]), { protegido, config } = useDebug(), noDisco = protegido && config.guardar === 'cifrado';
  const bases = useMemo(() => [...new Set([...(antes ? [antes.base] : []), ...basesDe(d, { onde, casa: s.url, vistos })])].slice(0, 3), [antes, d, onde, s.url, vistos]);
  const dela = d.entradas.find((e) => e.tipo !== 'basico'), [base, setBase] = useState(bases[0] ?? ''), [texto, setTexto] = useState(''), lido = enderecoDigitado(texto), url = base || lido.url, origem = origemDe(url), falam = origem === casa || vistos.some((v) => origemDe(v) === origem);
  const [disse, setDisse] = useState<Record<string, Ambiente>>(() => (antes ? { [antes.base]: antes.ambiente } : {})), roda = (u: string): Ambiente => (origemDe(u) === casa ? s.ambiente : ambienteDe(u) === 'maquina' ? 'maquina' : disse[u] ?? (ambienteDe(u) || 'producao'));
  // as telas já falam com esta API: a entrada delas serve. Outra casa que pede chave: a pessoa coloca a dela
  const [quer, setQuer] = useState<'telas' | 'chave' | ''>(antes?.entrada ?? ''), entrada = quer || (falam || !dela ? 'telas' : 'chave'), [tipo, setTipo] = useState<'bearer' | 'chave'>(antes?.entrada === 'chave' ? (antes.cabecalho ? 'chave' : 'bearer') : dela?.tipo === 'chave' ? 'chave' : 'bearer'), [cabecalho, setCabecalho] = useState(antes?.cabecalho ?? (dela?.tipo === 'chave' ? dela.cabecalho : '')), [valor, setValor] = useState('');
  const [erro, setErro] = useState(''), [indo, setIndo] = useState(false), temChave = antes?.entrada === 'chave' && origemDe(antes.base) === origem && c.aviso?.faz !== 'ligar'; // recusada, ou sumiu: a pessoa coloca outra
  const le = d.chamadas.filter((x) => !porqueNao(x)).length, grava = d.chamadas.filter((x) => porqueNao(x) === 'grava').length, acao = d.chamadas.length - le - grava;
  const pronto = async () => {
    if (indo) return; const nao = !url ? lido.porque || 'Escreva o endereço da API.' : entrada === 'chave' && !valor.trim() && !temChave ? 'Cole a chave da API.' : entrada === 'chave' && tipo === 'chave' && !cabecalho.trim() ? 'Escreva o nome do cabeçalho em que a chave vai.' : ''; if (nao) { setErro(nao); return; }
    setErro(''); setIndo(true); const api = ligar(d, url, onde, Date.now()), nome = cabecalho.trim();
    const x = await ligarApi(s.id, api, { base: api.base, ambiente: roda(url), entrada, ...(entrada === 'chave' && tipo === 'chave' ? { cabecalho: nome } : {}), ...(/^https?:/i.test(onde) ? { onde } : {}) }, entrada === 'chave' && valor.trim() ? { tipo, ...(tipo === 'chave' ? { cabecalho: nome } : {}), valor: valor.trim() } : undefined);
    setIndo(false); if (x) setErro(x); else { setValor(''); onLigada(); }
  };
  const desligar = async () => { if (await perguntar({ titulo: 'Desligar a API?', detalhe: 'O trama esquece a descrição, a chave e o que viu dela. A API e as telas continuam como estão.', botao: 'Desligar', icone: 'plug', perigo: true })) { await desligarApi(s.id); onFechar(); } };
  return (<>
    <form className="fr-form" id="dg-api" noValidate onSubmit={(e) => { e.preventDefault(); void pronto(); }}>
      <section className="dg-achada">
        <Titulo tom="ok" icone="ok" title={d.titulo} dica={<>{d.tipo}{onde && <> · <code title={onde}>{semHttp(onde)}</code></>}</>} lado={<button type="button" className="btn sm" onClick={onTrocar} aria-label="Trocar a descrição da API">Trocar</button>}>{nova ? `Achei “${d.titulo}”` : d.titulo}</Titulo>
        <ul>
          <li className="on"><Icon name="eye" size={15} /><b>{le}</b><span>{le === 1 ? 'busca dados. O trama confere.' : 'buscam dados. O trama confere uma por uma.'}</span></li>
          {grava > 0 && <li><Icon name="hand" size={15} /><b>{grava}</b><span>{grava === 1 ? 'grava ou apaga. Fica na lista, sem ser chamada.' : 'gravam ou apagam. Ficam na lista, sem ser chamadas.'}</span></li>}
          {acao > 0 && <li><Icon name="download" size={15} /><b>{acao}</b><span>{acao === 1 ? 'parece apagar, enviar, baixar ou sair. Também fica de fora.' : 'parecem apagar, enviar, baixar ou sair. Também ficam de fora.'}</span></li>}
          {!!d.sobrou && <li><Icon name="list" size={15} /><b>{d.sobrou}</b><span>passam do limite do trama e não entram.</span></li>}
        </ul>
      </section>
      <div className="fr-campo"><Rotulo icone="link">Onde a API atende</Rotulo>
        <div className="dg-bases" role="radiogroup" aria-label="Onde a API atende">
          {bases.map((b) => <button key={b} type="button" role="radio" aria-checked={base === b} onClick={() => { setBase(b); setErro(''); }}><i aria-hidden /><code className="ell" title={b}>{semHttp(b)}</code><SeloAmbiente a={roda(b)} /></button>)}
          <button type="button" role="radio" aria-checked={!base} onClick={() => setBase('')}><i aria-hidden /><span>Outro endereço</span></button>
        </div>
        {!base && <input className="field dg-url" aria-label="Endereço da API" value={texto} autoFocus placeholder="api-staging.empresa.com/v1" autoComplete="off" spellCheck={false} onChange={(e) => { setTexto(e.target.value); setErro(''); }} />}
      </div>
      {url && origem !== casa && ambienteDe(url) !== 'maquina' && <div className="fr-campo"><Rotulo icone="globe">Que API é esta</Rotulo><Escolha nome="Que API é esta" valor={roda(url)} onTroca={(v) => setDisse((x) => ({ ...x, [url]: v }))} opcoes={[{ v: 'teste' as Ambiente, t: NOME_AMBIENTE.teste, dica: 'Uma cópia para testar: staging, homologação, prévia.' }, { v: 'producao' as Ambiente, t: NOME_AMBIENTE.producao, dica: 'A que os clientes usam. O trama faz um pedido por vez, e pede a sua palavra antes.' }]} /></div>}
      <div className="fr-campo"><Rotulo icone="key">Como ela reconhece você</Rotulo>
        <Escolha nome="Como ela reconhece você" valor={entrada} onTroca={(v) => { setQuer(v); setErro(''); }} opcoes={[{ v: 'telas' as const, t: 'Pela entrada das telas', dica: 'O trama manda o mesmo que as telas mandam depois que você entra.' }, { v: 'chave' as const, t: 'Por uma chave', dica: noDisco ? 'Ela fica no cofre deste computador, só vale para este endereço e não vai para a IA.' : 'Ela fica só na memória, some quando o trama fecha e não vai para a IA.' }]} />
        {entrada === 'chave' && <div className="dg-chave-api">
          <Escolha nome="Tipo da chave" valor={tipo} onTroca={setTipo} opcoes={[{ v: 'bearer' as const, t: 'Token (Bearer)' }, { v: 'chave' as const, t: 'Num cabeçalho' }]} />
          {tipo === 'chave' && <input className="field dg-url" aria-label="Nome do cabeçalho" value={cabecalho} placeholder="x-api-key" autoComplete="off" spellCheck={false} maxLength={60} onChange={(e) => setCabecalho(e.target.value)} />}
          <input className="field dg-url" type="password" aria-label="Chave da API" value={valor} placeholder={temChave ? 'Guardada. Escreva só para trocar.' : 'Cole a chave de teste'} autoComplete="off" spellCheck={false} onChange={(e) => { setValor(e.target.value); setErro(''); }} />
        </div>}
      </div>
      {erro && <p className="fr-erro" role="alert">{erro}</p>}
    </form>
    <footer className="nv-jan-pe fr-pe">
      {antes && !nova ? <span className="dg-form-a"><button type="button" className="btn g perigo" onClick={() => void desligar()}><Icon name="trash" size={13} />Desligar a API</button></span> : <small>O trama só busca dados. Nada é gravado na API.</small>}
      <button type="button" className="btn" onClick={onFechar}>Cancelar</button><button form="dg-api" className="btn p" disabled={indo}><Icon name="plug" size={14} />Ligar e conferir</button>
    </footer>
  </>);
}
