/**
 * Cards dos agentes (0.20).
 * Raio-X: uma pergunta sobre o código, a resposta e as provas (arquivo, linha, trecho), conferidas contra o arquivo real.
 * Relatório de QA: os achados de quem usou o app como uma pessoa (um agente ou você), por gravidade.
 */
import { useEffect, useMemo, useState } from 'react';
import { useReactFlow } from '@xyflow/react';
import { Icon } from '../../components/ui';
import { notify } from '../../components/Notice';
import { BotaoCarregando } from '../../components/plano';
import { desktop } from '../../platform';
import type { DevData } from '../../data/dev';
import { GRAV_LABEL, GRAVIDADES, TIPO_LABEL, ACHADO_TIPOS, achado, frases, ordenar, recusa, ruido, termos, type Achado, type AchadoTipo, type Evidencia } from '../../data/agente';
import { conferirNoProjeto } from '../../ai/codigo';
import { useCanvasActions } from './context';
import { ExpandBtn, useOpenFile } from './CodeCards';

const stop = (e: React.SyntheticEvent) => e.stopPropagation();
const errText = (e: unknown) => String((e as Error)?.message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
const GRAV_COR: Record<string, string> = { critico: '#FF6B6B', alto: '#FF9F43', medio: '#F7C948', baixo: '#7C8AA5' };

/* ---------- Raio-X ---------- */
const DEMO_RX: Pick<DevData, 'pergunta' | 'conclusao' | 'evid' | 'duvidas'> = {
  pergunta: 'Como o botão Rodar descobre o comando do projeto?',
  conclusao: 'O trama lê o package.json da pasta. Se existe o script "dev", ele usa o gerenciador certo (pnpm, yarn ou npm) e tira a porta do próprio script. Sem package.json, procura manage.py (Django) ou main.py (FastAPI).',
  evid: [
    { arquivo: 'electron/rodar.cjs', linha: 12, trecho: "const pm = fs.existsSync(path.join(base, 'pnpm-lock.yaml')) ? 'pnpm' : 'npm';", nota: 'Escolhe o gerenciador pelo arquivo de trava.', ok: true },
    { arquivo: 'electron/rodar.cjs', linha: 21, trecho: "if (scripts.dev) return { comando: `${pm} run dev`, porta };", nota: 'O script dev tem prioridade.', ok: true },
    { arquivo: 'electron/terminal.cjs', linha: 64, trecho: "rodar: (d) => linha(d, WIN),", nota: 'O terminal recebe a linha pronta.', ok: true },
    { arquivo: 'src/screens/canvas/CodeCards.tsx', linha: 230, trecho: 'verInterface(cmd.porta)', nota: 'Abre a interface na porta achada.', ok: false },
  ],
  duvidas: ['O que acontece quando a porta já está ocupada por outro programa.'],
};

export function RaioXBody({ id, d }: { id: string; d: DevData }) {
  const { update } = useCanvasActions();
  const real = !!desktop;
  const rf = useReactFlow();
  /** Pasta do projeto que já está aberta em outro card deste quadro (Arquivos, Editor, Ao vivo, Terminal). */
  const doQuadro = () => String((rf.getNodes().find((n) => n.id !== id && n.type === 'dev' && !!(n.data as DevData).root)?.data as DevData | undefined)?.root ?? '');
  const root = d.root ?? '';
  // herda a pasta do projeto do espaço, em vez de pedir de novo
  useEffect(() => { if (!d.root) { const r = doQuadro(); if (r) update(id, { root: r }); } }, [d.root]); // eslint-disable-line react-hooks/exhaustive-deps
  const vazio = !d.pergunta && !(d.evid?.length) && !d.conclusao;
  const v = !real && vazio ? { ...d, ...DEMO_RX } : d;
  const [q, setQ] = useState(v.pergunta ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const openFile = useOpenFile(id, root);
  useEffect(() => { setQ(v.pergunta ?? ''); }, [v.pergunta]);
  const evid = v.evid ?? [];
  const boas = evid.filter((e) => e.ok === true).length, ruins = evid.filter((e) => e.ok === false).length;

  const pasta = async () => { try { const p = await desktop!.proj.pick(); if (p) { update(id, { root: p }); setErr(''); } } catch (e) { setErr(errText(e)); } };
  /** Busca sem IA: as palavras da pergunta, procuradas no código. Cada resultado já vem do arquivo real. */
  const procurar = async () => {
    const pergunta = q.trim();
    if (!pergunta) return;
    if (!real) { notify('No app de desktop a busca roda no código da sua pasta.'); return; }
    const base = root || doQuadro();
    if (!base) { setErr('Escolha a pasta do projeto primeiro (botão de pasta no topo deste card).'); void pasta(); return; }
    if (!root) update(id, { root: base });
    setBusy(true); setErr('');
    try {
      const ts = [...frases(pergunta), ...termos(pergunta)];
      if (!ts.length) throw new Error('Escreva a pergunta com o nome do recurso, da tela ou da função.');
      const achou: Evidencia[] = [];
      for (const t of ts) {
        const hits = (await desktop!.proj.search(base, t)).filter((x) => !recusa(x.arquivo) && !ruido(x.arquivo));
        for (const h of hits.slice(0, 4)) if (!achou.some((a) => a.arquivo === h.arquivo && a.linha === h.linha)) achou.push({ arquivo: h.arquivo, linha: h.linha || 1, trecho: h.trecho.trim().slice(0, 300), nota: `Contém "${t}"`, ok: true, busca: true });
      }
      const manter = (d.evid ?? []).filter((e) => !e.busca);
      update(id, { pergunta, evid: [...manter, ...achou.slice(0, 14)].slice(0, 40) });
      if (!achou.length) setErr('Nada no código com essas palavras. Tente o texto que aparece na tela, entre aspas, ou peça para a IA investigar.');

    } catch (e) { setErr(errText(e)); }
    setBusy(false);
  };
  const reconferir = async () => {
    if (!real || !root || !evid.length) return;
    setBusy(true);
    try { update(id, { evid: await conferirNoProjeto(root, d.evid ?? []) }); } catch (e) { setErr(errText(e)); }
    setBusy(false);
  };
  const pedido = () => {
    const txt = `Investigue no projeto deste quadro: "${q.trim() || 'como este recurso funciona'}". Use buscar_codigo e ler_codigo, depois grave com registrar_investigacao (elemento_id ${id}): conclusão em linguagem simples, evidências com arquivo, linha e trecho exato, e o que ficou sem confirmar em duvidas.`;
    void navigator.clipboard?.writeText(txt).then(() => notify('Pedido copiado. Cole no chat da IA do trama (ou no Claude Desktop conectado).'), () => notify(txt));
  };
  return (
    <div className="ss ag rx" onKeyDown={stop}>
      <div className="cd-hd">
        <span className="cd-badge" style={{ background: '#C6F135', color: '#0B0F16' }}>RX</span>
        <span className="cd-name"><b className="ell">{d.title || 'Raio-X'}</b><small className="ell">{real ? (root ? root : 'Escolha a pasta do projeto') : 'Exemplo (no app de desktop usa o seu código)'}</small></span>
        {evid.length > 0 && <span className={`ag-score${ruins ? ' bad' : ''}`} title={`${boas} evidência(s) conferida(s)${ruins ? ` · ${ruins} não confere(m)` : ''}`}>{boas}/{evid.length}</span>}
        {real && <button className="cd-btn" title="Escolher a pasta do projeto" aria-label="Escolher a pasta do projeto" onClick={() => void pasta()}><Icon name="folder" size={14} /></button>}
        <ExpandBtn id={id} />
      </div>
      {err && <div className="cd-err">{err}</div>}
      <form className="ag-q nodrag" onSubmit={(e) => { e.preventDefault(); void procurar(); }}>
        <input className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Como isso funciona? Ex.: como o login guarda a sessão" aria-label="Pergunta" />
        <BotaoCarregando className="op-btn p" carregando={busy} disabled={!q.trim()}>Procurar</BotaoCarregando>
      </form>
      <div className="ag-body nodrag nowheel">
        {v.conclusao && <section><h5>Resposta</h5><p className="ag-concl">{v.conclusao}</p></section>}
        <section>
          <h5>Evidências{evid.length ? ` (${evid.length})` : ''}</h5>
          {evid.map((e, i) => (
            <button key={i} className={`ag-ev${e.ok === false ? ' bad' : ''}`} onClick={() => (real && root ? openFile(e.arquivo, e.linha) : notify('No app de desktop este clique abre o arquivo na linha.'))} title={e.ok === false ? 'Este trecho não está no arquivo: a afirmação não tem prova' : 'Abrir o arquivo nesta linha'}>
              <i className={`ag-dot ${e.ok === true ? 'ok' : e.ok === false ? 'no' : ''}`} />
              <span>
                <b className="ell">{e.arquivo}<em>:{e.linha}</em></b>
                <code className="ell">{e.trecho}</code>
                {e.nota && <small>{e.nota}</small>}
                {e.ok === false && <small className="ag-warn">Não confere com o arquivo</small>}
              </span>
            </button>
          ))}
          {!evid.length && <div className="fx-empty">Escreva a pergunta e toque em Procurar: o trama acha os trechos do código. Ou peça para a IA investigar e trazer a resposta com provas.</div>}
        </section>
        {(v.duvidas?.length ?? 0) > 0 && <section><h5>O que ainda não se sabe</h5><ul className="ag-unk">{v.duvidas!.map((x, i) => <li key={i}>{x}</li>)}</ul></section>}
      </div>
      <div className="ag-ft nodrag">
        <button className="op-btn" onClick={pedido}><Icon name="spark" size={12} />Pedir para a IA investigar</button>
        {real && evid.length > 0 && <button className="op-btn" onClick={() => void reconferir()} disabled={busy}>Conferir de novo</button>}
        <small>Verde: o trecho está mesmo naquela linha.</small>
      </div>
    </div>
  );
}

/* ---------- Relatório de QA ---------- */
const DEMO_QA: Achado[] = [
  { id: 'q1', at: 1, titulo: 'Fechar o editor com alterações não pede confirmação', tipo: 'bug', gravidade: 'alto', area: 'Editor de código', passos: ['Abrir um arquivo', 'Digitar uma linha', 'Excluir o card do editor'], esperado: 'Aviso de alterações não salvas', aconteceu: 'O card some e a alteração se perde', sugestao: 'Perguntar antes de excluir um editor com alterações.' },
  { id: 'q2', at: 2, titulo: 'Menu de criar não mostra atalho de busca', tipo: 'experiencia', gravidade: 'medio', area: 'Menu de criar', aconteceu: 'Precisei rolar a lista inteira para achar "Base de dados"', sugestao: 'Focar o campo de busca ao abrir o menu.' },
  { id: 'q3', at: 3, titulo: 'Botão Rodar poderia mostrar o comando antes de rodar', tipo: 'melhoria', gravidade: 'baixo', area: 'Editor de código', sugestao: 'Mostrar "npm run dev" na dica do botão.' },
  { id: 'q4', at: 4, titulo: 'Texto do minimapa some no tema claro', tipo: 'bug', gravidade: 'baixo', area: 'Minimapa', feito: true },
];

export function QaBody({ id, d }: { id: string; d: DevData }) {
  const { update } = useCanvasActions();
  const demo = !desktop && !(d.achados?.length);
  const todos = demo ? DEMO_QA : d.achados ?? [];
  const [filtro, setFiltro] = useState<AchadoTipo | 'todos'>('todos');
  const [aberto, setAberto] = useState<string | null>(null);
  const [novo, setNovo] = useState('');
  const lista = useMemo(() => ordenar(todos).filter((a) => filtro === 'todos' || a.tipo === filtro), [todos, filtro]);
  const abertos = todos.filter((a) => !a.feito);
  const grava = (f: (l: Achado[]) => Achado[]) => update(id, { achados: f(demo ? DEMO_QA : d.achados ?? []) });
  const add = () => { const t = novo.trim(); if (!t) return; grava((l) => [...l, achado({ titulo: t, tipo: 'bug', gravidade: 'medio' }, 'q-' + Math.random().toString(36).slice(2, 8), Date.now())]); setNovo(''); };
  const copiar = () => {
    const md = ordenar(todos).map((a) => `- [${a.feito ? 'x' : ' '}] **${GRAV_LABEL[a.gravidade]} · ${TIPO_LABEL[a.tipo]}** ${a.titulo}${a.area ? ` _(${a.area})_` : ''}${a.passos?.length ? `\n  Passos: ${a.passos.join(' → ')}` : ''}${a.esperado ? `\n  Esperado: ${a.esperado}` : ''}${a.aconteceu ? `\n  Aconteceu: ${a.aconteceu}` : ''}${a.sugestao ? `\n  Sugestão: ${a.sugestao}` : ''}`).join('\n');
    void navigator.clipboard?.writeText(`# ${d.title || 'Relatório de QA'}\n\n${md}\n`).then(() => notify('Relatório copiado.'), () => notify('Não consegui copiar.'));
  };
  return (
    <div className="ss ag qa" onKeyDown={stop}>
      <div className="cd-hd">
        <span className="cd-badge" style={{ background: '#7C5CFF' }}>QA</span>
        <span className="cd-name"><b className="ell">{d.title || 'Relatório de QA'}</b><small className="ell">{demo ? 'Exemplo de achados' : `${abertos.length} em aberto · ${todos.length - abertos.length} resolvido(s)`}</small></span>
        <span className="ag-sev">{GRAVIDADES.map((g) => { const n = abertos.filter((a) => a.gravidade === g).length; return n ? <i key={g} style={{ background: GRAV_COR[g] }} title={`${n} ${GRAV_LABEL[g].toLowerCase()}`}>{n}</i> : null; })}</span>
        <button className="cd-btn" title="Copiar o relatório" aria-label="Copiar o relatório" onClick={copiar}><Icon name="copy" size={14} /></button>
        <ExpandBtn id={id} />
      </div>
      <div className="ag-tabs nodrag">
        {(['todos', ...ACHADO_TIPOS] as const).map((t) => <button key={t} className={filtro === t ? 'on' : ''} onClick={() => setFiltro(t)}>{t === 'todos' ? 'Todos' : TIPO_LABEL[t]}<em>{t === 'todos' ? todos.length : todos.filter((a) => a.tipo === t).length}</em></button>)}
      </div>
      <div className="ag-body nodrag nowheel">
        {lista.map((a) => (
          <div key={a.id} className={`ag-item${a.feito ? ' done' : ''}${aberto === a.id ? ' open' : ''}`}>
            <div className="ag-row">
              <input type="checkbox" checked={!!a.feito} aria-label={`Resolvido: ${a.titulo}`} onChange={(e) => grava((l) => l.map((x) => (x.id === a.id ? { ...x, feito: e.target.checked } : x)))} />
              <button className="ag-tt" onClick={() => setAberto(aberto === a.id ? null : a.id)} aria-expanded={aberto === a.id}>
                <i className="ag-pill" style={{ background: GRAV_COR[a.gravidade] }}>{GRAV_LABEL[a.gravidade]}</i>
                <span><b>{a.titulo}</b><small>{TIPO_LABEL[a.tipo]}{a.area ? ` · ${a.area}` : ''}</small></span>
              </button>
            </div>
            {aberto === a.id && (
              <div className="ag-det">
                {a.passos?.length ? <div><h6>Passos</h6><ol>{a.passos.map((p, i) => <li key={i}>{p}</li>)}</ol></div> : null}
                {a.esperado && <div><h6>Esperado</h6><p>{a.esperado}</p></div>}
                {a.aconteceu && <div><h6>Aconteceu</h6><p>{a.aconteceu}</p></div>}
                {a.sugestao && <div><h6>Sugestão</h6><p>{a.sugestao}</p></div>}
                {!a.passos?.length && !a.esperado && !a.aconteceu && !a.sugestao && <p className="ag-mu">Sem detalhes.</p>}
                <div className="ag-acts">
                  <select value={a.gravidade} aria-label="Gravidade" onChange={(e) => grava((l) => l.map((x) => (x.id === a.id ? { ...x, gravidade: e.target.value as Achado['gravidade'] } : x)))}>{GRAVIDADES.map((g) => <option key={g} value={g}>{GRAV_LABEL[g]}</option>)}</select>
                  <select value={a.tipo} aria-label="Tipo" onChange={(e) => grava((l) => l.map((x) => (x.id === a.id ? { ...x, tipo: e.target.value as AchadoTipo } : x)))}>{ACHADO_TIPOS.map((t) => <option key={t} value={t}>{TIPO_LABEL[t]}</option>)}</select>
                  <button className="nv-link" onClick={() => grava((l) => l.filter((x) => x.id !== a.id))}>Excluir</button>
                </div>
              </div>
            )}
          </div>
        ))}
        {!lista.length && <div className="fx-empty">Nenhum achado ainda. Um agente de QA grava aqui o que encontrar usando o app (veja o Guia), ou escreva o seu embaixo.</div>}
      </div>
      <form className="ag-q nodrag" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input className="field" value={novo} onChange={(e) => setNovo(e.target.value)} placeholder="Anotar um achado…" aria-label="Novo achado" />
        <button className="op-btn p" disabled={!novo.trim()}>Anotar</button>
      </form>
    </div>
  );
}
