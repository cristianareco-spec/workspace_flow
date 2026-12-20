/**
 * Agentes no código (0.20): o que as ferramentas de IA fazem num projeto de verdade.
 * Toda leitura, edição e execução passa primeiro pela janela de permissão do sistema (electron/agente.cjs).
 */
import { desktop } from '../platform';
import { aplicarTrocas, caminho, conferir, recusa, type Evidencia, type Troca } from '../data/agente';

type Via = 'app' | 'mcp';
const limpa = (e: unknown) => String((e as Error)?.message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');

/** Pede a permissão à pessoa. Sem o "sim" dela, a ferramenta para aqui. */
export async function liberar(root: string, acao: 'ler' | 'editar' | 'rodar', via: Via) {
  if (!desktop?.agente) throw new Error('Ler, editar e rodar código só funciona no app de desktop do trama.');
  const ok = await desktop.agente.permitir(root, acao, via);
  if (!ok) throw new Error(`A pessoa não liberou ${acao === 'ler' ? 'a leitura' : acao === 'editar' ? 'a edição' : 'a execução'} deste projeto. Não tente de novo agora: diga o que você faria e peça para ela liberar.`);
}

export async function listar(root: string, pasta: string, via: Via) {
  await liberar(root, 'ler', via);
  const dir = pasta ? caminho(pasta) : '';
  if (pasta && !dir) throw new Error('Pasta inválida.');
  const itens = await desktop!.proj.list(root, dir);
  return itens.filter((e) => !recusa(e.caminho)).slice(0, 400).map((e) => (e.pasta ? { pasta: e.caminho, ...(e.pesada ? { pesada: true } : {}) } : { arquivo: e.caminho, linguagem: e.linguagem, bytes: e.tamanho }));
}

export async function ler(root: string, arquivo: string, de: number | undefined, ate: number | undefined, via: Via) {
  const f = caminho(arquivo), no = recusa(arquivo);
  if (no) throw new Error(no);
  await liberar(root, 'ler', via);
  const r = await desktop!.proj.read(root, f);
  const linhas = r.texto.split('\n');
  const a = Math.max(1, Math.floor(de ?? 1)), b = Math.min(linhas.length, Math.floor(ate ?? a + 399));
  let texto = linhas.slice(a - 1, b).map((l, i) => `${a + i}\t${l}`).join('\n');
  const cortado = texto.length > 60000;
  if (cortado) texto = texto.slice(0, 60000);
  return { arquivo: f, linguagem: r.linguagem, linhas_no_arquivo: linhas.length, de_linha: a, ate_linha: b, ...(cortado || b < linhas.length ? { continua: true } : {}), texto };
}

export async function buscar(root: string, termo: string, via: Via) {
  const t = String(termo ?? '').trim();
  if (t.length < 2) throw new Error('Informe o termo da busca (2 letras ou mais).');
  await liberar(root, 'ler', via);
  const hits = await desktop!.proj.search(root, t);
  return hits.filter((h) => !recusa(h.arquivo)).slice(0, 60).map((h) => ({ arquivo: h.arquivo, linha: h.linha, trecho: h.trecho.slice(0, 200) }));
}

const comPonto = new Set<string>();
export async function editar(root: string, arquivo: string, p: { trocas?: Troca[]; conteudo?: string }, via: Via) {
  const f = caminho(arquivo), no = recusa(arquivo, true);
  if (no) throw new Error(no);
  if (p.conteudo == null && !p.trocas?.length) throw new Error('Informe trocas (trechos a trocar) ou conteudo (arquivo novo inteiro).');
  await liberar(root, 'editar', via);
  // Antes da primeira alteração do agente nesta sessão: ponto de restauração (só em pasta com Git).
  let ponto = comPonto.has(root);
  if (!ponto && !root.startsWith('github:')) {
    try { await desktop!.proj.point(root, 'Antes do agente'); ponto = true; } catch { ponto = false; }
    comPonto.add(root);
  }
  let atual: { texto: string; mtime: number } | null = null;
  try { atual = await desktop!.proj.read(root, f); } catch { atual = null; }
  let texto: string, linha = 1;
  if (p.trocas?.length) {
    if (!atual) throw new Error('O arquivo não existe. Para criar um arquivo novo, mande conteudo.');
    ({ texto, linha } = aplicarTrocas(atual.texto, p.trocas));
  } else {
    if (atual) throw new Error('O arquivo já existe. Para alterar, use trocas com o trecho exato (não reescreva o arquivo inteiro).');
    texto = String(p.conteudo);
  }
  if (texto.length > 400000) throw new Error('Arquivo grande demais para um agente gravar de uma vez.');
  try { await desktop!.proj.write(root, f, texto, atual?.mtime); } catch (e) { throw new Error(limpa(e)); }
  window.dispatchEvent(new CustomEvent('trama:arquivo-gravado', { detail: { root, file: f, line: linha } }));
  return { arquivo: f, linha, criado: !atual, ponto_de_restauracao: ponto, aviso: ponto ? 'Há um ponto de restauração "Antes do agente" no card do editor (Git → Pontos).' : 'Pasta sem Git: não há ponto de restauração. Diga isso à pessoa.' };
}

/** Confere cada evidência contra o arquivo real. Sem app de desktop ou sem pasta, ficam "não conferidas". */
export async function conferirNoProjeto(root: string | undefined, evid: Evidencia[]): Promise<Evidencia[]> {
  if (!desktop || !root) return evid.map((e) => ({ ...e, ok: undefined }));
  const textos = new Map<string, string | null>();
  for (const e of evid) {
    if (textos.has(e.arquivo)) continue;
    try { textos.set(e.arquivo, (await desktop.proj.read(root, e.arquivo)).texto); } catch { textos.set(e.arquivo, null); }
  }
  return evid.map((e) => { const t = textos.get(e.arquivo); return t == null ? { ...e, ok: false } : conferir(t, e); });
}
