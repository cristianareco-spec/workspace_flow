import { useTrama } from '../../data/store';
/**
 * Espaço inteiro em HTML (0.34): monta a página a partir do quadro que está na tela.
 * Telas ao vivo (webview) não entram numa imagem: viram a foto do momento antes de copiar o quadro.
 */
import { KIND, type TramaEdge, type TramaNode } from '../../data/types';
import { itensDoQuadro, limparSvg, paginaQuadro, type QuadroPacote } from '../../data/quadroHtml';
import { historiasProntas, montarGrafo, type Historia } from '../../data/puxarFio';
import { historiaDoQuadro, nomeDe } from './fio/historias';
import { cifrar } from '../../data/cofreArquivo';
import { render, type Unselect } from './extras';

type Webview = HTMLElement & { capturePage?: () => Promise<{ toDataURL: () => string; isEmpty?: () => boolean }> };

const EXTRA: Record<string, string> = { phase: 'Fase', embed: 'Tela ou arquivo', dev: 'Desenvolvimento', build: 'Estrutura', casa: 'Projeto de casa', canteiro: 'Canteiro', cena: 'Cena 3D', crm: 'CRM', pipe: 'Fase do pipe', pipecard: 'Card do pipe', widget: 'Gráfico', app: 'Aplicativo', group: 'Grupo' };
const DEV: Record<string, string> = { terminal: 'Terminal', codigo: 'Código', arquivos: 'Arquivos', agentes: 'Sessões dos agentes', sessoes: 'Sessões na nuvem', tela: 'Tela do app', github: 'GitHub', pr: 'Pull request', notion: 'Notion', clickup: 'ClickUp', raiox: 'Raio-X', qa: 'Relatório de QA', aovivo: 'Projeto ao vivo', ambientes: 'Ambientes', banco: 'Base de dados', n8n: 'Automação n8n', passo: 'Passo de automação', agente: 'Agente de IA', dado: 'Dados', frota: 'Frota' };
export function rotuloDe(tipo: string, d: Record<string, unknown>) {
  if (tipo === 'dev' && typeof d.kind === 'string') return DEV[d.kind] ?? 'Desenvolvimento';
  return (KIND as Record<string, { label: string } | undefined>)[tipo]?.label ?? EXTRA[tipo] ?? 'Elemento';
}

/** Troca cada tela ao vivo pela foto dela; devolve como desfazer. */
async function fotografarTelas() {
  const desfazer: (() => void)[] = [];
  const telas = Array.from(document.querySelectorAll<Webview>('.react-flow__viewport webview'));
  for (const wv of telas) {
    try {
      const img = await wv.capturePage?.();
      if (!img || img.isEmpty?.()) continue;
      const foto = document.createElement('img');
      foto.src = img.toDataURL();
      foto.alt = '';
      foto.className = 'emb-view';
      foto.style.cssText = 'width:100%;height:100%;object-fit:cover;object-position:top;display:block';
      wv.style.display = 'none';
      wv.after(foto);
      await new Promise((r) => { if (foto.complete) r(0); else { foto.onload = foto.onerror = () => r(0); } });
      desfazer.push(() => { foto.remove(); wv.style.display = ''; });
    } catch { /* tela que não deixa fotografar: fica em branco */ }
  }
  return desfazer;
}

export async function montarQuadroHtml(nodes: TramaNode[], edges: TramaEdge[], nome: string, opts: { senha?: string; historias?: Historia[]; unselect?: Unselect; passo?: (t: string) => void } = {}) {
  opts.passo?.('Fotografando as telas ao vivo');
  const desfazer = await fotografarTelas();
  const escuro = document.documentElement.dataset.theme === 'dark';
  let m = { w: 0, h: 0, x: 0, y: 0, zoom: 1 };
  let svg = '';
  try {
    opts.passo?.('Copiando o quadro');
    const url = await render(nodes, edges, { scope: 'all', bg: true, scale: 1, dark: escuro, unselect: opts.unselect, medida: (x) => { m = x; } }, 'svg');
    if (typeof url !== 'string') throw new Error('Não foi possível copiar o quadro.');
    svg = decodeURIComponent(url.slice(url.indexOf(',') + 1));
  } finally { desfazer.forEach((f) => f()); }
  const { itens, ligacoes, roteiro } = itensDoQuadro(nodes, edges, rotuloDe, (id) => useTrama.getState().people[id]?.name ?? id);
  // As histórias guardadas vão junto; num quadro sem fases nem grupos, a sugerida, como no Apresentar. Só fala do que foi desenhado.
  const naFoto = new Set([...svg.matchAll(/data-id="([^"]+)"/g)].map((x) => x[1])), aVista = nodes.filter((n) => naFoto.has(n.id));
  const guardadas = opts.historias ?? [], sugerida = guardadas.length || itens.some((i) => i.grupo) ? null : historiaDoQuadro(aVista, edges);
  const porId = new Map(nodes.map((n) => [n.id, n])), historias = historiasProntas(montarGrafo(aVista, edges), sugerida && sugerida.passos.length > 2 ? [sugerida] : guardadas, (id) => nomeDe(porId.get(id)));
  const fundo = getComputedStyle(document.documentElement).getPropertyValue('--canvas').trim();
  const pacote: QuadroPacote = { nome, exportadoEm: new Date().toISOString(), largura: m.w, altura: m.h, zoom: m.zoom, dx: m.x, dy: m.y, fundo, escuro, svg: limparSvg(svg), itens, ligacoes, roteiro, ...(historias.length ? { historias } : {}) };
  if (opts.senha) { opts.passo?.('Protegendo com a senha'); return paginaQuadro(pacote, await cifrar(JSON.stringify(pacote), opts.senha)); }
  return paginaQuadro(pacote);
}
