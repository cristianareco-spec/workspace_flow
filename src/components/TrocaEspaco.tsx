/**
 * Levar e trazer um espaço (0.23): monta o pacote para o manual em HTML ou para o .trama.json,
 * e importa um arquivo recebido (com senha, quando o arquivo é protegido).
 *
 * Tudo acontece neste computador: nada é enviado para servidor. A senha nunca é guardada.
 */
import { limparCores } from '../data/cores';
import { useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { Icon } from './ui';
import { useProjLoad } from './ProjetoLoader';
import { gravarAbertos } from '../ai/live';
import { useTrama } from '../data/store';
import { decifrar, ehEnvelope, type Envelope } from '../data/cofreArquivo';
import { ARQ, CAMPOS_IMG, higienizar, lerArquivo, validarPacote, type Pacote, type Quadro } from '../data/manualHtml';
import type { Board, Space, SpaceKind } from '../data/types';
import { importText, storeFile } from '../platform';

/** Elementos que este trama sabe desenhar. O que vier fora desta lista não entra na importação. */
export const TIPOS = new Set(['phase', 'pipe', 'pipecard', 'step', 'decision', 'milestone', 'note', 'text', 'doc', 'image', 'media', 'link', 'checklist', 'shape', 'draw', 'line', 'web', 'table', 'lanes', 'jornada', 'room', 'opening', 'card', 'hub', 'app', 'group', 'pin', 'widget', 'build', 'casa', 'embed', 'canteiro', 'cena', 'dev', 'crm']);
/** O que volta ao mesmo trama (colar, cópia de segurança). Estes dois só apontam para um novelo ou trabalho daqui: num espaço de outra pessoa ficariam vazios. */
export const TIPOS_DAQUI = new Set([...TIPOS, 'novelo', 'mutirao']);

const IMG_MAX = 6_000_000, TOTAL_MAX = 60_000_000;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const lerData = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsDataURL(b); });

/** Busca uma imagem guardada neste computador e devolve como data URL (ou vazio se não der). */
async function embutir(url: string): Promise<string> {
  try {
    if (/^data:image\/(png|jpe?g|gif|webp|avif);base64,/i.test(url)) return url.length < IMG_MAX * 1.4 ? url : '';
    const b = await (await fetch(url)).blob();
    if (!/^image\/(png|jpe?g|gif|webp|avif)$/i.test(b.type) || b.size > IMG_MAX) return '';
    return await lerData(b);
  } catch { return ''; }
}

/**
 * Junta o espaço inteiro num pacote pronto para sair: quadro principal, subtelas de cada etapa,
 * nomes dos responsáveis e as imagens embutidas. Pastas do computador e comandos não viajam (ver `higienizar`).
 */
export async function montarPacote(space: Space, mapa?: Blob | null): Promise<{ pacote: Pacote; fora: number }> {
  gravarAbertos();
  const st = useTrama.getState();
  const board = higienizar(st.boards[space.id], undefined, true);
  const sub: Record<string, Quadro> = {};
  for (const [k, q] of Object.entries(st.boards)) if (k.startsWith(space.id + '~')) { const h = higienizar(q, undefined, true); if (h.nodes.length) sub[k.slice(space.id.length + 1)] = h; }
  const arquivos: Record<string, string> = {};
  const visto = new Map<string, string>();
  let total = 0, fora = 0, seq = 0;
  const trocar = async (v: unknown): Promise<void> => {
    if (Array.isArray(v)) { for (const x of v) await trocar(x); return; }
    if (!v || typeof v !== 'object') return;
    const o = v as Record<string, unknown>;
    for (const [k, x] of Object.entries(o)) {
      if (typeof x !== 'string' || !CAMPOS_IMG.includes(k)) { await trocar(x); continue; }
      if (!x || /^https?:\/\//i.test(x)) continue; // endereço da internet segue como link
      if (/^trama:/i.test(x) && !/\.(png|jpe?g|gif|webp|avif)$/i.test(x)) { delete o[k]; continue; } // vídeo e documento guardados aqui não viajam: nem abre
      let chave = visto.get(x);
      if (chave === undefined) {
        const data = total < TOTAL_MAX ? await embutir(x) : '';
        chave = data ? 'a' + (++seq) : '';
        if (data) { arquivos[chave] = data; total += data.length; }
        visto.set(x, chave);
      }
      if (chave) o[k] = ARQ + chave; else { delete o[k]; fora++; }
    }
  };
  for (const q of [board, ...Object.values(sub)]) for (const n of q.nodes) await trocar(n.data);
  if (mapa && mapa.size < IMG_MAX) { try { arquivos.mapa = await lerData(mapa); } catch { /* sem mapa */ } }
  const pessoas: Record<string, string> = {};
  for (const [id, p] of Object.entries(st.people)) pessoas[id] = p.name;
  const { id, name, kind, tipo, meta, sub: linha, thumb, cores } = space;
  return { pacote: { formato: 'trama-espaco', versao: 2, exportadoEm: new Date().toISOString(), space: { id, name, kind, tipo, meta, sub: linha, thumb, ...(limparCores(cores) ? { cores: limparCores(cores) } : {}) }, board, sub, pessoas, arquivos }, fora };
}

/* ---------- Pedido de senha ao importar ---------- */
type Pedido = { nome: string; erro: string; ocupado: boolean; responder: (senha: string | null) => void } | null;
const usePedido = create<{ p: Pedido; set: (p: Pedido) => void }>((set) => ({ p: null, set: (p) => set({ p }) }));

async function abrirCofre(env: Envelope): Promise<string | null> {
  const { set } = usePedido.getState();
  let erro = '';
  for (;;) {
    const senha = await new Promise<string | null>((responder) => set({ nome: 'Arquivo protegido', erro, ocupado: false, responder }));
    if (senha == null) { set(null); return null; }
    set({ nome: 'Arquivo protegido', erro: '', ocupado: true, responder: () => {} });
    try { const texto = await decifrar(env, senha); set(null); return texto; } catch { erro = 'Senha incorreta. Confira com quem enviou o arquivo.'; }
  }
}

const b64Blob = (data: string) => { const [cab, corpo] = data.split(','); const bin = atob(corpo); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: /^data:([^;]+)/.exec(cab)?.[1] ?? 'image/png' }); };

/**
 * Importa um espaço de um arquivo recebido (.html exportado como manual, ou .trama.json).
 * Devolve a id do espaço novo, ou null se a pessoa cancelou. O arquivo é conferido e limpo antes de entrar.
 */
export async function importarEspaco(say: (t: string, importante: boolean) => void): Promise<string | null> {
  const texto = await importText(['html', 'htm', 'json']);
  if (!texto) return null;
  const carga = useProjLoad.getState().set;
  try {
    let lido = lerArquivo(texto);
    if ('cofre' in lido) {
      if (!ehEnvelope(lido.cofre)) throw new Error('Este arquivo protegido está danificado ou foi alterado.');
      const aberto = await abrirCofre(lido.cofre);
      if (aberto == null) return null;
      lido = { pacote: (JSON.parse(aberto) as { pacote?: unknown }).pacote };
    }
    const p = validarPacote(lido.pacote, TIPOS);
    const nome = p.space.name;
    carga({ nome, p: { fase: 'Conferindo o arquivo', feito: 0, total: 0, atual: '' } });
    await wait(350);
    // As imagens voltam a ser arquivos deste computador.
    const chaves = Object.keys(p.arquivos).filter((k) => k !== 'mapa');
    const novo: Record<string, string> = {};
    for (let i = 0; i < chaves.length; i++) {
      carga({ nome, p: { fase: 'Guardando as imagens', feito: i + 1, total: chaves.length, atual: `imagem ${i + 1}` } });
      try { const b = b64Blob(p.arquivos[chaves[i]]); novo[chaves[i]] = await storeFile(b, `importado-${i + 1}.${b.type.split('/')[1] ?? 'png'}`); } catch { /* imagem que não deu para guardar fica de fora */ }
    }
    const voltar = (v: unknown): void => {
      if (Array.isArray(v)) { v.forEach(voltar); return; }
      if (!v || typeof v !== 'object') return;
      const o = v as Record<string, unknown>;
      for (const [k, x] of Object.entries(o)) {
        if (typeof x === 'string' && x.startsWith(ARQ)) { const u = novo[x.slice(ARQ.length)]; if (u) o[k] = u; else delete o[k]; } else voltar(x);
      }
    };
    const quadros = [p.board, ...Object.values(p.sub)];
    quadros.forEach((q) => q.nodes.forEach((n) => voltar(n.data)));
    const total = quadros.reduce((t, q) => t + q.nodes.length, 0);
    carga({ nome, p: { fase: 'Montando o quadro', feito: total, total, atual: Object.keys(p.sub).length ? `${Object.keys(p.sub).length} subtelas` : '' } });
    await wait(450);
    const st = useTrama.getState();
    const sp = p.space as Record<string, unknown>;
    const texto2 = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
    const kind: SpaceKind = sp.kind === 'Trilha' ? 'Trilha' : 'Implantação';
    const space: Space = { id: p.space.id, name: nome, kind, owner: st.me, meta: texto2(sp.meta, 80) || 'IMPORTADO', sub: texto2(sp.sub, 160), thumb: Array.isArray(sp.thumb) ? sp.thumb.filter((x): x is number => typeof x === 'number' && x >= 0 && x < 1e6).slice(0, 12) : [], ...(texto2(sp.tipo, 40) ? { tipo: texto2(sp.tipo, 40) } : {}), ...(limparCores(sp.cores) ? { cores: limparCores(sp.cores) } : {}) };
    const id = st.importSpace(space, p.board as unknown as Board, p.sub as unknown as Record<string, Board>);
    const temCodigo = quadros.some((q) => q.nodes.some((n) => n.type === 'dev'));
    say(temCodigo ? `“${nome}” importado. Os cards de código vieram sem pasta: escolha a pasta do projeto neste computador.` : `“${nome}” importado.`, temCodigo);
    return id;
  } catch (e) {
    say(e instanceof SyntaxError ? 'Este arquivo não é um espaço exportado do trama.' : String((e as Error)?.message ?? e), true);
    return null;
  } finally { carga(null); }
}

/** Janela que pede a senha de um arquivo protegido. Fica montada uma vez no app. */
export function SenhaImportar() {
  const p = usePedido((s) => s.p);
  const [senha, setSenha] = useState('');
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => { if (p && !p.ocupado) { setSenha(''); campo.current?.focus(); } }, [p]);
  if (!p) return null;
  return (
    <div className="dialog-back" style={{ zIndex: 410 }} onMouseDown={() => !p.ocupado && p.responder(null)}>
      <form className="dialog float pop senha-dlg" role="dialog" aria-label="Senha do arquivo" onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape' && !p.ocupado) p.responder(null); }}
        onSubmit={(e) => { e.preventDefault(); if (senha && !p.ocupado) p.responder(senha); }}>
        <span className="row" style={{ gap: 8, fontWeight: 650 }}><Icon name="lock" />Arquivo protegido por senha</span>
        <p className="t2" style={{ margin: 0, fontSize: 13 }}>Digite a senha que veio com o arquivo. Ela é usada só para abrir e não fica guardada.</p>
        <input ref={campo} type="password" value={senha} onChange={(e) => setSenha(e.target.value)} placeholder="Senha" aria-label="Senha do arquivo" autoComplete="off" disabled={p.ocupado} />
        <span className="senha-erro" role="alert">{p.erro}</span>
        <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" className="btn g" disabled={p.ocupado} onClick={() => p.responder(null)}>Cancelar</button>
          <button type="submit" className="btn p" disabled={!senha || p.ocupado}>{p.ocupado ? 'Abrindo…' : 'Abrir'}</button>
        </div>
      </form>
    </div>
  );
}
