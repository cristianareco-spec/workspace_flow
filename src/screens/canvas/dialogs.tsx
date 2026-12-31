import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../../components/ui';
import { useTrama } from '../../data/store';
import { exportText } from '../../platform';
import { cifrar, senhaFraca } from '../../data/cofreArquivo';
import { corpoHtml, paginaHtml } from '../../data/manualHtml';
import { perguntar } from '../../data/pergunta';
import { importarEspaco, montarPacote } from '../../components/TrocaEspaco';
import { mapaPng, type Unselect } from './extras';
import { montarQuadroHtml } from './quadroExport';
import type { Historia } from '../../data/puxarFio';
import { textosDaJornada } from '../../data/jornadaIA';
import { acompanhar, tamanho } from '../../components/Transferencias';
import { KIND, type ChecklistData, type PhaseData, type Space, type StepData, type TramaEdge, type TramaNode } from '../../data/types';
import { orderedPhases } from './views';

/* ---------- Busca (⌘K) ---------- */
export function SearchPalette({ nodes, onPick, onClose }: { nodes: TramaNode[]; onPick: (id: string) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const list = useMemo(() => nodes.filter((n) => {
    const d = n.data as Record<string, unknown>;
    const t = (n.type === 'jornada' ? `${d.titulo ?? ''} ${textosDaJornada(d).join(' ')}` : `${d.title ?? ''} ${d.text ?? ''} ${d.body ?? ''}`).toLowerCase();
    return !q || t.includes(q.toLowerCase());
  }).slice(0, 40), [nodes, q]);
  const go = (n?: TramaNode) => { if (n) { onPick(n.id); onClose(); } };
  return (
    <div className="dialog-back" onMouseDown={onClose}>
      <div className="dialog float pop" role="dialog" aria-label="Buscar no espaço" onMouseDown={(e) => e.stopPropagation()}>
        <label className="row" style={{ padding: '12px 14px', gap: 10, borderBottom: '1px solid var(--border)' }}>
          <Icon name="search" />
          <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} placeholder="Buscar fases, etapas, materiais e conteúdos" aria-label="Buscar"
            style={{ flex: 1, border: 0, outline: 0, font: '400 15px var(--font)', background: 'transparent', color: 'var(--text)' }}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Escape') onClose();
              if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(x + 1, list.length - 1)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(x - 1, 0)); }
              if (e.key === 'Enter') go(list[i]);
            }} />
          <span className="mono t3">ESC</span>
        </label>
        <div style={{ maxHeight: 380, overflow: 'auto', padding: 4 }}>
          {list.length === 0 && <div className="t3" style={{ padding: 14 }}>Nada encontrado.</div>}
          {list.map((n, k) => {
            const d = n.data as Record<string, unknown>;
            const kind = n.type === 'phase' ? { icon: 'frame' as const, color: 'var(--text-2)', label: 'Fase' } : KIND[n.type as keyof typeof KIND];
            const parent = n.parentId ? (nodes.find((x) => x.id === n.parentId)?.data as PhaseData | undefined)?.title : '';
            return (
              <button key={n.id} className={`palette-row ${k === i ? 'on' : ''}`} onMouseEnter={() => setI(k)} onClick={() => go(n)}>
                <Icon name={kind.icon} style={{ color: kind.color }} />
                <span className="ell" style={{ flex: 1 }}>{String(d.title ?? d.titulo ?? d.text ?? kind.label)}</span>
                <span className="mono t3">{kind.label.toUpperCase()}{parent ? ` · ${parent.toUpperCase()}` : ''}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ---------- Compartilhar ---------- */
export function ShareDialog({ space, nodes, vivos, unselect, edges, historias, raiz, onClose, say }: { historias?: Historia[]; space: Space; nodes: TramaNode[]; /** com as medidas da tela, para a página do espaço */ vivos?: TramaNode[]; unselect?: Unselect; edges: TramaEdge[]; /** o quadro na tela é o principal (não uma subtela) */ raiz: boolean; onClose: () => void; say: (t: string) => void }) {
  const [manual, setManual] = useState(false);
  const [senha, setSenha] = useState('');
  const [comMapa, setComMapa] = useState(true);
  const [fazendo, setFazendo] = useState('');
  /** Enquanto gera, o diálogo não fecha: a captura do quadro está no meio. */
  const fechar = () => { if (!fazendo) onClose(); };
  const fraca = senha ? senhaFraca(senha) : '';
  // 0.34: o espaço inteiro como página interativa
  const [pagina, setPagina] = useState(false);
  const [senhaP, setSenhaP] = useState('');
  const fracaP = senhaP ? senhaFraca(senhaP) : '';
  const gerarPagina = async () => {
    if (fracaP || fazendo) return;
    const arq = senhaP ? 'espaco-protegido.html' : `${slug}.html`;
    const tr = acompanhar(arq, 'saida', 3, 'passos');
    try {
      setFazendo('Copiando o quadro…'); tr.passo(0, 'Copiando o quadro e as telas');
      const html = await montarQuadroHtml(vivos ?? nodes, edges, space.name, { senha: senhaP || undefined, historias, unselect, passo: (t) => setFazendo(t + '…') });
      tr.passo(1, 'Montando a página'); tr.passo(2, 'Salvando o arquivo');
      const r = await exportText(arq, html, 'text/html');
      if (r) { tr.fim(`${tamanho(new Blob([html]).size)} · ${senhaP ? 'protegido por senha' : 'sem senha'}`); setMsg(`Página salva: ${r}. Abre em qualquer navegador, sem internet${senhaP ? '. Envie a senha por outro canal, separado do arquivo' : ''}.`); }
      else tr.cancelar();
      setSenhaP('');
    } catch (e) { const m = String((e as Error)?.message ?? e); tr.erro(m); setMsg(`Não foi possível gerar a página: ${m}`); } finally { setFazendo(''); }
  };
  const gerarManual = async () => {
    if (fraca || fazendo) return;
    // Quatro passos reais: juntar, montar (ou proteger), salvar, pronto.
    const tr = acompanhar(`${slug}.html`, 'saida', 3, 'passos');
    try {
      setFazendo('Juntando o conteúdo…'); tr.passo(0, 'Juntando o conteúdo e as imagens');
      const { pacote, fora } = await montarPacote(space, raiz && comMapa ? await mapaPng(nodes, edges) : null);
      let html: string;
      if (senha) {
        setFazendo('Protegendo com a senha…'); tr.passo(1, 'Protegendo com a senha');
        html = paginaHtml(pacote, await cifrar(JSON.stringify({ corpo: corpoHtml(pacote), pacote }), senha));
      } else { tr.passo(1, 'Montando as páginas'); html = paginaHtml(pacote); }
      tr.passo(2, 'Salvando o arquivo');
      const r = await exportText(`${slug}.html`, html, 'text/html');
      if (r) { tr.fim(`${tamanho(new Blob([html]).size)} · ${senha ? 'protegido por senha' : 'sem senha'}`); setMsg(`Manual salvo: ${r}${senha ? '. Envie a senha por outro canal, separado do arquivo.' : ''}${fora ? ` ${fora} ${fora === 1 ? 'imagem ficou' : 'imagens ficaram'} de fora por tamanho ou formato.` : ''}`); }
      else tr.cancelar();
      setSenha('');
    } catch (e) { const m = String((e as Error)?.message ?? e); tr.erro(m); setMsg(`Não foi possível gerar o manual: ${m}`); } finally { setFazendo(''); }
  };
  const deleteSpace = useTrama((s) => s.deleteSpace);
  const archiveSpace = useTrama((s) => s.archiveSpace);
  const navigate = useNavigate();
  const [msg, setMsg] = useState('');
  const slug = space.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'espaco';

  const outline = () => {
    const lines = [`# ${space.name}`, ''];
    for (const p of orderedPhases(nodes)) {
      const pd = p.data as PhaseData;
      lines.push(`## ${pd.title} (${pd.label})`, '');
      nodes.filter((n) => n.parentId === p.id && n.type !== 'phase').sort((a, b) => (Number((a.data as StepData).n) || 99) - (Number((b.data as StepData).n) || 99) || a.position.y - b.position.y)
        .forEach((n) => {
          const d = n.data as Record<string, unknown>;
          if (n.type === 'step') {
            lines.push(`### Etapa ${d.n} · ${d.title} (${d.minutes} min)`);
            if (d.body) lines.push('', String(d.body));
            lines.push('');
          } else if (n.type === 'checklist') {
            lines.push(`**${(d as ChecklistData).title}**`, ...(d as ChecklistData).items.map((i) => `- [${i.done ? 'x' : ' '}] ${i.t}`), '');
          } else if (n.type === 'jornada') lines.push(`**${String(d.titulo ?? 'Jornada')}**`, ...textosDaJornada(d).map((t) => `- ${t}`), '');
          else lines.push(`- ${KIND[n.type as keyof typeof KIND]?.label ?? n.type}: ${String(d.title ?? d.text ?? '')}`, '');
        });
    }
    return lines.join('\n');
  };

  return (
    <div className="dialog-back" onMouseDown={fechar}>
      <div className="dialog float pop" role="dialog" aria-label="Compartilhar" onMouseDown={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === 'Escape') fechar(); }}>
        <div className="row" style={{ justifyContent: 'space-between', padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
          <span style={{ fontWeight: 600 }}>Compartilhar “{space.name}”</span>
          <button className="btn g i" aria-label="Fechar" disabled={!!fazendo} onClick={fechar}><Icon name="x" /></button>
        </div>
        <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <p className="t2" style={{ margin: 0, fontSize: 13 }}>Os dados ficam neste computador. Para levar o espaço a outra pessoa, exporte o arquivo e ela importa no trama dela.</p>
          <button className="share-opt" onClick={async () => {
            const tr = acompanhar(`${slug}.trama.json`, 'saida', 2, 'passos');
            try {
              tr.passo(0, 'Juntando o conteúdo e as imagens');
              const { pacote } = await montarPacote(space);
              const texto = JSON.stringify(pacote, null, 2);
              tr.passo(1, 'Salvando o arquivo');
              const r = await exportText(`${slug}.trama.json`, texto);
              if (r) { tr.fim(tamanho(new Blob([texto]).size)); setMsg(`Arquivo salvo: ${r}`); } else tr.cancelar();
            } catch (e) { tr.erro(String((e as Error)?.message ?? e)); }
          }}><Icon name="upload" /><span><b>Exportar espaço</b><span className="t2">Arquivo .trama.json com fases, etapas, subtelas, conteúdos e ligações.</span></span></button>
          <button className={`share-opt${pagina ? ' on' : ''}`} aria-expanded={pagina} onClick={() => setPagina((v) => !v)}><Icon name="globe" /><span><b>Exportar espaço como página</b><span className="t2">O quadro inteiro num arquivo .html: quem recebe arrasta, aproxima, clica nos elementos, vê as ligações e apresenta. Abre sem internet, por e-mail ou pendrive.</span></span></button>
          {pagina && (
            <div className="share-manual">
              <label className="col" style={{ gap: 4 }}>
                <span className="t2" style={{ fontSize: 12.5 }}>Senha (opcional)</span>
                <input type="password" value={senhaP} onChange={(e) => setSenhaP(e.target.value)} placeholder="Deixe em branco para um arquivo aberto" aria-label="Senha da página" autoComplete="new-password"
                  onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') void gerarPagina(); if (e.key === 'Escape') fechar(); }} />
                <span className={fracaP ? 'senha-erro' : 't3'} style={{ fontSize: 12.5 }}>{fracaP || 'Vai o que se vê no quadro (caminhos de arquivo, prompts e dados ocultos de conexões ficam de fora). Telas ao vivo vão como foto deste momento. ' + (senhaP ? 'Com senha, o conteúdo e o nome do espaço vão cifrados (AES-256).' : 'Sem senha, qualquer pessoa com o arquivo vê o conteúdo.')}</span>
              </label>
              <button className="btn p" style={{ alignSelf: 'flex-start' }} disabled={!!fracaP || !!fazendo} onClick={() => void gerarPagina()}>{fazendo || (senhaP ? 'Gerar página protegida' : 'Gerar página')}</button>
            </div>
          )}
          <button className={`share-opt${manual ? ' on' : ''}`} aria-expanded={manual} onClick={() => setManual((v) => !v)}><Icon name="doc" /><span><b>Exportar manual em HTML</b><span className="t2">Um arquivo que abre em qualquer navegador, com menu, busca e as subtelas de cada etapa. Quem tem o trama importa o mesmo arquivo.</span></span></button>
          {manual && (
            <div className="share-manual">
              <label className="col" style={{ gap: 4 }}>
                <span className="t2" style={{ fontSize: 12.5 }}>Senha (opcional)</span>
                <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} placeholder="Deixe em branco para um arquivo aberto" aria-label="Senha do manual" autoComplete="new-password"
                  onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') void gerarManual(); if (e.key === 'Escape') fechar(); }} />
                <span className={fraca ? 'senha-erro' : 't3'} style={{ fontSize: 12.5 }}>{fraca || (senha ? 'Com senha, o conteúdo vai cifrado (AES-256). Sem a senha ninguém abre, nem o trama recupera.' : 'Sem senha, qualquer pessoa com o arquivo lê o conteúdo.')}</span>
              </label>
              {raiz && <label className="row" style={{ gap: 8, fontSize: 13 }}><input type="checkbox" checked={comMapa} onChange={(e) => setComMapa(e.target.checked)} />Incluir a imagem do mapa na capa</label>}
              <button className="btn p" style={{ alignSelf: 'flex-start' }} disabled={!!fraca || !!fazendo} onClick={() => void gerarManual()}>{fazendo || (senha ? 'Gerar manual protegido' : 'Gerar manual')}</button>
            </div>
          )}
          <button className="share-opt" onClick={async () => {
            await navigator.clipboard.writeText(outline());
            say('Roteiro copiado em Markdown');
            onClose();
          }}><Icon name="doc" /><span><b>Copiar roteiro em texto</b><span className="t2">Fases e etapas com o conteúdo, para colar em e-mail, documento ou chat.</span></span></button>
          <button className="share-opt" onClick={async () => {
            const id = await importarEspaco(setMsg);
            if (id) { onClose(); navigate(`/espacos/${id}`); }
          }}><Icon name="folder" /><span><b>Importar espaço</b><span className="t2">Abre um manual .html ou um .trama.json recebido de outra pessoa como um espaço novo.</span></span></button>
          {msg && <div className="t2" style={{ fontSize: 13 }}>{msg}</div>}
          <div className="divider-h" />
          <div className="row" style={{ gap: 8 }}>
          <button className="btn g" onClick={() => { archiveSpace(space.id, true); navigate('/'); }} title="Tira da tela inicial sem apagar. Volta em Arquivados."><Icon name="folder" />Arquivar espaço</button>
          <button className="btn g" style={{ color: 'var(--crit)' }} onClick={async () => {
            if (!(await perguntar({ titulo: `Excluir o espaço “${space.name}”?`, detalhe: 'Ele sai deste computador, e não dá para desfazer. Para só tirar da frente, use Arquivar.', botao: 'Excluir', perigo: true, icone: 'trash' }))) return;
            deleteSpace(space.id);
            navigate('/');
          }}><Icon name="trash" />Excluir espaço</button>
          </div>
        </div>
      </div>
    </div>
  );
}
