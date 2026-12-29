/**
 * Agentes no código (0.20): o que as ferramentas de IA fazem num projeto de verdade.
 * Toda leitura, edição e execução passa primeiro pela janela de permissão do sistema (electron/agente.cjs).
 */
import { desktop } from '../platform';
import { mudancaInteira } from '../data/pedido';
import { aplicarTrocas, caminho, conferir, recusa, type Evidencia, type Troca } from '../data/agente';

/** Quem pede: a licença é dela, e não de todas as IAs. `deFora`: a conversa leu algo de fora, então editar e rodar perguntam toda vez. */
export type Quem = { via: 'app' | 'mcp'; id?: string; nome?: string; deFora?: boolean };
const limpa = (e: unknown) => String((e as Error)?.message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');

/** Pede a permissão à pessoa. Sem o "sim" dela, a ferramenta para aqui. */
export async function liberar(root: string, acao: 'ler' | 'editar' | 'rodar', quem: Quem, mudanca = '') {
  if (!desktop?.agente) throw new Error('Ler, editar e rodar código só funciona no app de desktop do trama.');
  if (await desktop.agente.permitir(root, acao, { ...quem, ...(mudanca ? { mudanca } : {}) }) !== true) throw new Error(`A pessoa não liberou ${acao === 'ler' ? 'a leitura' : acao === 'editar' ? 'a edição' : 'a execução'} deste projeto. Não tente de novo agora: diga o que você faria e peça para ela liberar.`);
}

/** O comando que vai rodar é lido do projeto pelo motor, na hora: a IA pode ter acabado de mudar o package.json. */
export const liberarRodar = (root: string, quem: Quem) => liberar(root, 'rodar', quem);

/**
 * Várias edições da mesma resposta, depois de a conversa ler algo de fora: uma pergunta só, com todas inteiras. O motor guarda o
 * que foi permitido letra por letra, e uma edição diferente do que a pessoa leu pergunta de novo.
 */
export async function liberarJuntas(root: string, edicoes: { arquivo: string; trocas?: Troca[]; conteudo?: string }[], quem: Quem) {
  const lote = edicoes.filter((e) => caminho(e.arquivo) && !recusa(e.arquivo, true)).map((e) => mudancaInteira(caminho(e.arquivo), e));
  if (lote.length > 1) await desktop?.agente?.permitir(root, 'editar', { ...quem, lote });
}

export async function listar(root: string, pasta: string, quem: Quem) {
  await liberar(root, 'ler', quem);
  const dir = pasta ? caminho(pasta) : '';
  if (pasta && !dir) throw new Error('Pasta inválida.');
  const itens = await desktop!.proj.list(root, dir);
  return itens.filter((e) => !recusa(e.caminho)).slice(0, 400).map((e) => (e.pasta ? { pasta: e.caminho, ...(e.pesada ? { pesada: true } : {}) } : { arquivo: e.caminho, linguagem: e.linguagem, bytes: e.tamanho }));
}

export async function ler(root: string, arquivo: string, de: number | undefined, ate: number | undefined, quem: Quem) {
  const f = caminho(arquivo), no = recusa(arquivo);
  if (no) throw new Error(no);
  await liberar(root, 'ler', quem);
  const r = await desktop!.proj.read(root, f);
  const linhas = r.texto.split('\n');
  const a = Math.max(1, Math.floor(de ?? 1)), b = Math.min(linhas.length, Math.floor(ate ?? a + 399));
  let texto = linhas.slice(a - 1, b).map((l, i) => `${a + i}\t${l}`).join('\n');
  const cortado = texto.length > 60000;
  if (cortado) texto = texto.slice(0, 60000);
  return { arquivo: f, linguagem: r.linguagem, linhas_no_arquivo: linhas.length, de_linha: a, ate_linha: b, ...(cortado || b < linhas.length ? { continua: true } : {}), texto };
}

export async function buscar(root: string, termo: string, quem: Quem) {
  const t = String(termo ?? '').trim();
  if (t.length < 2) throw new Error('Informe o termo da busca (2 letras ou mais).');
  await liberar(root, 'ler', quem);
  const hits = await desktop!.proj.search(root, t);
  return hits.filter((h) => !recusa(h.arquivo)).slice(0, 60).map((h) => ({ arquivo: h.arquivo, linha: h.linha, trecho: h.trecho.slice(0, 200) }));
}

const comPonto = new Set<string>();
export async function editar(root: string, arquivo: string, p: { trocas?: Troca[]; conteudo?: string }, quem: Quem) {
  const f = caminho(arquivo), no = recusa(arquivo, true);
  if (no) throw new Error(no);
  if (p.conteudo == null && !p.trocas?.length) throw new Error('Informe trocas (trechos a trocar) ou conteudo (arquivo novo inteiro).');
  await liberar(root, 'editar', quem, mudancaInteira(f, p));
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
