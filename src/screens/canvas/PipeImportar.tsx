/**
 * Importar para um pipe (0.34): a planilha que o Pipefy, o Jira, o Notion ou o Excel exportam
 * (ou uma base do Notion conectado) vira fases e cards. O trama adivinha o papel de cada coluna,
 * mostra a prévia e a pessoa ajusta antes. Nada sai da máquina: o arquivo é lido aqui.
 */
import { useMemo, useState } from 'react';
import { FerramentaIcone } from '../../components/FerramentaIcone';
import type { IconName } from '../../components/icons';
import { Rotulo, Titulo } from '../../components/Titulo';
import { Icon } from '../../components/ui';
import { useTrama } from '../../data/store';
import type { TramaNode } from '../../data/types';
import { TIPOS_PROP, normPipe, type PropTipo } from '../../data/pipes';
import { LIMITE_CARDS, ORIGENS, PAPEIS, detectarMapa, lerCsv, montarPipe, tabelaDoNotion, type Mapa, type Papel } from '../../data/pipesImport';
import { desktop, importText } from '../../platform';
import { useCanvasActions } from './context';
import { PipeJanela } from './PipeJanela';

type Dados = { cab: string[]; linhas: string[][]; mapa: Mapa; nome: string };
const AJUDA: [string, IconName, string][] = [
  ['Pipefy', 'align-t', 'No pipe: Relatórios → escolha os campos → Exportar (Excel ou CSV). No Excel, salve como "CSV UTF-8".'],
  ['Jira', 'dec', 'Filtros → Pesquisar itens → Exportar → CSV (todos os campos ou os campos atuais).'],
  ['Notion', 'book', 'Na base de dados: ••• → Exportar → Markdown e CSV. Ou conecte o Notion e escolha a base aqui.'],
  ['Excel e Google Planilhas', 'grid', 'Arquivo → Salvar como / Fazer download → CSV. A primeira linha precisa ser o nome das colunas.'],
];

export function PipeImportar({ faseId, nodes, onClose }: { faseId?: string; nodes: TramaNode[]; onClose: () => void }) {
  const { pipe } = useCanvasActions();
  const people = useTrama((s) => s.people);
  const base = faseId ? nodes.find((n) => n.id === faseId && n.type === 'pipe') : undefined;
  const fb = base ? normPipe(base.data as Record<string, unknown>) : undefined;
  const [d, setD] = useState<Dados | null>(null);
  const [erro, setErro] = useState('');
  const [lendo, setLendo] = useState(false);
  const [destino, setDestino] = useState<'aqui' | 'novo'>(fb ? 'aqui' : 'novo');
  const [nome, setNome] = useState('');
  const [bases, setBases] = useState<{ id: string; title: string }[] | null>(null);
  // nome de quem vira a conta do trama, se houver alguém com esse nome
  const pessoa = useMemo(() => { const m = new Map(Object.entries(people).map(([id, p]) => [p.name.trim().toLowerCase(), id])); return (n: string) => m.get(n.trim().toLowerCase()) ?? n.trim(); }, [people]);
  const prev = useMemo(() => (d ? montarPipe(d.cab, d.linhas, d.mapa, pessoa) : null), [d, pessoa]);

  const doArquivo = async () => {
    setErro('');
    try {
      const txt = await importText(['csv', 'tsv', 'txt']);
      if (txt == null) return;
      const [cab, ...linhas] = lerCsv(txt);
      if (!cab?.length || !linhas.length) { setErro('Não achei linhas nesse arquivo. A primeira linha precisa ser o nome das colunas.'); return; }
      if (txt.includes('\uFFFD')) setErro('Alguns acentos vieram trocados: salve a planilha como "CSV UTF-8" e importe de novo, se precisar.');
      const mapa = detectarMapa(cab, linhas);
      setD({ cab, linhas, mapa, nome: ORIGENS[mapa.origem] === 'Planilha' ? 'Processo importado' : `Processo do ${ORIGENS[mapa.origem]}` });
      setNome((v) => v || (mapa.origem === 'planilha' ? 'Processo importado' : `Processo do ${ORIGENS[mapa.origem]}`));
    } catch (e) { setErro((e as Error).message || 'Não foi possível ler o arquivo.'); }
  };
  const listarNotion = async () => {
    setErro(''); setLendo(true);
    try {
      const st = await desktop!.notion.status();
      if (!st.token) { setErro('Conecte o Notion primeiro (Ajustes → Conexões → Notion). A chave fica só no cofre do trama.'); return; }
      setBases(await desktop!.notion.databases());
    } catch (e) { setErro((e as Error).message || 'Não foi possível falar com o Notion.'); } finally { setLendo(false); }
  };
  const doNotion = async (id: string, titulo: string) => {
    setErro(''); setLendo(true);
    try {
      const t = await desktop!.notion.query(id);
      const r = tabelaDoNotion(t);
      if (!r.linhas.length) { setErro('Essa base do Notion está vazia.'); return; }
      setD({ ...r, nome: titulo });
      setNome(titulo);
    } catch (e) { setErro((e as Error).message || 'Não foi possível ler a base do Notion.'); } finally { setLendo(false); }
  };
  const mudaPapel = (i: number, p: Papel) => d && setD({ ...d, mapa: { ...d.mapa, papeis: d.mapa.papeis.map((x, j) => (j === i ? p : p === 'titulo' && x === 'titulo' ? 'prop' : p === 'fase' && x === 'fase' ? 'ignorar' : x)), tipos: d.mapa.tipos.map((t, j) => (j === i ? (p === 'prop' ? t ?? 'texto' : undefined) : t)) } });
  const mudaTipo = (i: number, t: PropTipo) => d && setD({ ...d, mapa: { ...d.mapa, tipos: d.mapa.tipos.map((x, j) => (j === i ? t : x)) } });
  const importar = () => {
    if (!prev) return;
    pipe({ k: 'importar', nome: nome.trim() || d!.nome, imp: prev, ...(destino === 'aqui' && faseId ? { em: faseId } : {}) });
    onClose();
  };

  return (
    <PipeJanela rotulo="Importar cards" cor={fb?.cor} largura={d ? 'larga' : 'media'} onClose={onClose}
      cabeca={<span className="ppm-crumb"><i />{fb ? fb.pipe : 'Pipes'}<Icon name="chev-r" size={12} />Importar</span>}>
      {!d ? (
        <div className="ppm-corpo"><div className="ppm-main ppi">
          <Titulo n={2} grande tom="codigo" icone="upload">Trazer cards de outro sistema</Titulo>
          <p className="ppr-intro">A planilha vira fases e cards. O arquivo é lido aqui no seu computador: nada vai para servidor.</p>
          <div className="ppr-acoes ppi-origens">
            <button onClick={doArquivo}><Icon name="doc" size={18} /><span><b>Arquivo CSV</b><small>Pipefy, Jira, Notion, Excel, Google Planilhas ou outro trama</small></span></button>
            {desktop?.notion && <button onClick={listarNotion} disabled={lendo}><Icon name="book" size={18} /><span><b>Base do Notion conectado</b><small>Escolha a base; o trama só lê</small></span></button>}
          </div>
          {bases && (
            <section className="ppm-sec">
              <Titulo marca={<FerramentaIcone f="notion" size={14} mudo />}>Bases do Notion <span className="tit-n">{bases.length}</span></Titulo>
              {bases.length ? <ul className="ppi-bases">{bases.map((b) => <li key={b.id}><button onClick={() => doNotion(b.id, b.title)} disabled={lendo}><Icon name="grid" size={14} />{b.title || 'Sem título'}</button></li>)}</ul>
                : <p className="ppm-vazio">Nenhuma base compartilhada com a integração do trama. No Notion: ••• da página → Conexões → trama.</p>}
            </section>
          )}
          {erro && <p className="ppi-erro" role="alert"><Icon name="alert" size={14} />{erro}</p>}
          <section className="ppm-sec">
            <Titulo icone="download">Como exportar de cada um</Titulo>
            <dl className="ppi-ajuda">{AJUDA.map(([k, ic, v]) => <div key={k}><Rotulo como="dt" icone={ic}>{k}</Rotulo><dd>{v}</dd></div>)}</dl>
          </section>
        </div></div>
      ) : (
        <div className="ppm-corpo ppi-mapa">
          <div className="ppm-main">
            <div className="ppi-topo">
              <span className="ppi-origem">{ORIGENS[d.mapa.origem]}</span>
              <span>{d.linhas.length} {d.linhas.length === 1 ? 'linha' : 'linhas'} · {d.cab.length} colunas</span>
              <button className="ppm-link" onClick={() => { setD(null); setBases(null); }}><Icon name="back" size={13} /> Outro arquivo</button>
            </div>
            {erro && <p className="ppi-erro" role="alert"><Icon name="alert" size={14} />{erro}</p>}
            <section className="ppm-sec">
              <Titulo icone="grid">O que é cada coluna</Titulo>
              <table className="ppi-cols">
                <thead><tr><th scope="col">Coluna</th><th scope="col">Exemplo</th><th scope="col">Vira</th><th scope="col">Tipo</th></tr></thead>
                <tbody>
                  {d.cab.map((c, i) => (
                    <tr key={i} className={d.mapa.papeis[i] === 'ignorar' ? 'fora' : ''}>
                      <th scope="row">{c || `Coluna ${i + 1}`}</th>
                      <td className="ppi-ex">{d.linhas.map((l) => l[i] ?? '').filter((v) => v.trim()).slice(0, 2).join(' · ').slice(0, 80) || <em>vazia</em>}</td>
                      <td><select aria-label={`Papel da coluna ${c}`} value={d.mapa.papeis[i]} onChange={(e) => mudaPapel(i, e.target.value as Papel)}>{PAPEIS.map((p) => <option key={p.k} value={p.k}>{p.t}</option>)}</select></td>
                      <td>{d.mapa.papeis[i] === 'prop' && <select aria-label={`Tipo da coluna ${c}`} value={d.mapa.tipos[i] ?? 'texto'} onChange={(e) => mudaTipo(i, e.target.value as PropTipo)}>{TIPOS_PROP.filter((t) => t.k !== 'formula' && t.k !== 'pessoa' && t.k !== 'tags').map((t) => <option key={t.k} value={t.k}>{t.nome}</option>)}</select>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>
          <aside className="ppm-lado ppi-lado">
            <section className="ppm-sec">
              <Titulo icone="target">Para onde</Titulo>
              {fb && <label className="ppi-dest"><input type="radio" name="destino" checked={destino === 'aqui'} onChange={() => setDestino('aqui')} /><span><b>No pipe {fb.pipe}</b><small>Fases de mesmo nome recebem os cards; as outras entram depois da última.</small></span></label>}
              <label className="ppi-dest"><input type="radio" name="destino" checked={destino === 'novo'} onChange={() => setDestino('novo')} /><span><b>Pipe novo no quadro</b><small>Fases lado a lado, ligadas por setas.</small></span></label>
              {destino === 'novo' && <label className="ppi-nome">Nome do pipe<input aria-label="Nome do pipe" value={nome} onChange={(e) => setNome(e.target.value)} /></label>}
            </section>
            {prev && (
              <section className="ppm-sec">
                <Titulo icone="step">Prévia <span className="tit-n">{prev.cards.length} cards</span></Titulo>
                {!d.mapa.papeis.includes('titulo') && <p className="ppi-erro"><Icon name="alert" size={14} />Escolha a coluna do título.</p>}
                <ol className="ppi-fases">
                  {prev.fases.map((f, i) => {
                    const cs = prev.cards.filter((k) => k.fase === i);
                    return (
                      <li key={i}>
                        <div><b>{destino === 'aqui' && fb && prev.semFase ? fb.fase : f.nome}</b>{f.final && <span className="ppi-final"><Icon name="check" size={11} /> conclusão</span>}<span className="ppi-n">{cs.length}</span></div>
                        <ul>{cs.slice(0, 3).map((k, j) => <li key={j}>{k.card.title}</li>)}{cs.length > 3 && <li className="mais">e mais {cs.length - 3}</li>}</ul>
                      </li>
                    );
                  })}
                </ol>
                <p className="ppm-vazio">{prev.props.length - 3 > 0 ? `${prev.props.length - 3} ${prev.props.length - 3 === 1 ? 'propriedade nova' : 'propriedades novas'} além de Responsáveis, Prazo e Tags. ` : ''}As regras das fases não rodam na importação.{prev.cortados ? ` ${prev.cortados} linhas ficam de fora (até ${LIMITE_CARDS} por vez).` : ''}</p>
              </section>
            )}
            <div className="ppr-pe">
              <button className="btn s g" onClick={onClose}>Cancelar</button>
              <button className="btn s p" disabled={!prev?.cards.length || !d.mapa.papeis.includes('titulo')} onClick={importar}><Icon name="upload" size={14} /> Importar {prev?.cards.length ?? 0} cards</button>
            </div>
          </aside>
        </div>
      )}
    </PipeJanela>
  );
}
