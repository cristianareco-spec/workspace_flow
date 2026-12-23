/**
 * A primeira abertura na tela (0.41): o que o motor achou neste computador, o passo em que a pessoa está e o que ela
 * escolheu. Quem trabalha é electron/preparo.cjs e electron/comecar.cjs. No navegador nada é instalado nem baixado:
 * a mesma tela anda com exemplos, sempre identificados.
 */
import { abrirBloqueio, temAcesso } from './planos';
import { create } from 'zustand';
import { desktop } from '../platform';
import { notify } from '../components/Notice';
import { nomeDaRaiz, mesmaPasta, nomeDoEndereco, type Clone, type FaseClone } from './comecar';
import { lembrarProjetos } from './frotaStore';
import { CHAVE_PREPARO, IDS, lerPreparo, type EstadoPreparo, type PassoPreparo, type Programa, type ProgramaId } from './preparo';

export const preparoReal = !!desktop?.preparo && !!desktop?.comecar;
/** Projeto escolhido nesta visita. `pronto`: já tem histórico, e a Frota pode fazer cópias. */
export type Escolhido = { root: string; nome: string; pronto?: boolean; /** Veio das conversas antigas: a pasta só abre depois da licença da pessoa. */ pedir?: boolean };
type Loja = {
  aberto: boolean; /** A pessoa foi a outra tela no meio do caminho: um atalho traz de volta. */ pausado: boolean;
  /** Aberta só no passo dos agentes: por quem quer mais um para a tarefa, ou por quem veio ver as versões novas. */ soAgentes: '' | 'tarefa' | 'versoes';
  passo: PassoPreparo; lista: Programa[]; clone: Clone | null; escolhidos: Escolhido[];
};

const EXEMPLO: Partial<Record<ProgramaId, Partial<Programa>>> = { git: { estado: 'pronto', versao: '2.47.1' }, gh: { estado: 'pronto', versao: '2.63.2' }, claude: { estado: 'pronto', versao: '2.1.340', nova: '2.1.357' }, codex: { estado: 'pronto' }, cursor: { estado: 'pronto' }, antigravity: { estado: 'pronto' }, copilot: { estado: 'entrar' } };
export const usePreparo = create<Loja>(() => ({
  aberto: false, pausado: false, soAgentes: '', passo: 'preparar', clone: null, escolhidos: [],
  lista: IDS.map((id) => ({ id, ...(preparoReal ? { estado: 'procurando' as const } : { estado: 'falta' as const, ...EXEMPLO[id] }) })),
}));
const { setState: por, getState: ver } = usePreparo;

const mudou = (p: Programa) => por((s) => ({ lista: s.lista.map((x) => (x.id === p.id ? p : x)) }));
desktop?.preparo?.onMudou(mudou);
desktop?.comecar?.onClone((clone) => por({ clone }));

export const lerMarca = (): EstadoPreparo => { try { return lerPreparo(localStorage.getItem(CHAVE_PREPARO)); } catch { return lerPreparo(null); } };
const marcar = (x: Partial<EstadoPreparo>) => { try { localStorage.setItem(CHAVE_PREPARO, JSON.stringify({ ...lerMarca(), ...x })); } catch { /* sem armazenamento */ } };

/** `forcar`: procura de novo em tudo, como se fosse a primeira vez. */
export async function conferirProgramas(forcar = false) { conferidos = Date.now(); const l = await desktop?.preparo?.lista(forcar).catch(() => null); if (l) por({ lista: l }); }
let conferidos = 0;
/** Perguntar a todos os programas custa um instante do computador: quem só vai mostrar a lista aceita uma resposta de até um minuto. */
export const conferirSePreciso = () => { if (Date.now() - conferidos > 60_000) void conferirProgramas(); };

/** Abre no passo pedido. Usada na primeira vez, por "Novo projeto", pela Ajuda e por quem assinar o plano de desenvolvimento. */
export function abrirPreparo(passo?: PassoPreparo, soAgentes: Loja['soAgentes'] = '') {
  // preparar agentes e trazer projetos é do tramapify. dev: sem ele, o que abre é o plano
  if (!temAcesso('dev')) return abrirBloqueio('dev');
  const s = ver(); marcar({ visto: true });
  por({ aberto: true, pausado: false, soAgentes, passo: passo ?? (s.pausado ? s.passo : 'preparar'), ...(s.pausado || s.aberto ? {} : { escolhidos: [], ...(s.clone?.estado === 'indo' ? {} : { clone: null }) }) });
  void conferirProgramas();
}
/** Mais um agente, sem sair do que a pessoa estava fazendo. */
export const prepararAgente = () => abrirPreparo('preparar', 'tarefa');
/** A mesma lista, a partir do aviso de versão nova. */
export const verAgentes = () => abrirPreparo('preparar', 'versoes');
export const irPasso = (passo: PassoPreparo) => por({ passo });
export const pausarPreparo = () => por({ aberto: false, pausado: true });
/** Fechar no meio não perde o que já foi trazido: os projetos ficam na Frota, e o repositório continua baixando. */
export function fecharPreparo() {
  const { escolhidos, clone } = ver(), meus = escolhidos.filter((x) => !x.pedir).map((x) => x.root);
  if (preparoReal && meus.length) lembrarProjetos(meus);
  if (clone?.estado === 'indo') notify(`${clone.nome} continua baixando. Eu aviso quando chegar.`, 'info');
  por({ aberto: false, pausado: false });
}
export const terminarPreparo = () => { marcar({ feito: true }); fecharPreparo(); };
/** O repositório chegou (ou não) com a janela já fechada: quem conta é um aviso. */
function chegou(c: Clone) {
  if (ver().aberto || ver().pausado) return;
  if (c.estado === 'pronto' && c.root) { if (preparoReal) lembrarProjetos([c.root]); notify(`${c.nome} chegou. Está na Frota.`); }
  else if (c.estado === 'erro') notify(c.erro || `Não deu para clonar ${c.nome}.`, 'erro');
}

/* ---------- agentes ---------- */
export async function rodarPrograma(id: ProgramaId, acao: 'instalar' | 'entrar') {
  if (desktop?.preparo) { mudou(await desktop.preparo.rodar(id, acao)); return; }
  mudou({ ...ver().lista.find((x) => x.id === id)!, rodando: { acao, terminal: '' } });
  window.setTimeout(() => { const p = ver().lista.find((x) => x.id === id)!; if (p.rodando) mudou({ id, estado: acao === 'instalar' && id !== 'aider' ? 'entrar' : 'pronto' }); }, 2600);
}
/** Atualiza um de cada vez. Quem está em uso fica, e volta dizendo onde. No navegador, a mesma fila em poucos segundos. */
export async function atualizarProgramas(ids: ProgramaId[]) {
  if (desktop?.preparo) { por({ lista: await desktop.preparo.atualizar(ids) }); return; }
  const de = (id: ProgramaId) => ver().lista.find((x) => x.id === id)!;
  for (const id of ids) if (de(id).nova) mudou({ ...de(id), fila: true });
  for (const id of ids) {
    if (!de(id).fila) continue;
    mudou({ ...de(id), fila: undefined, rodando: { acao: 'atualizar', terminal: '' } });
    await new Promise((r) => { window.setTimeout(r, 2600); });
    if (de(id).rodando) mudou({ ...de(id), rodando: undefined, versao: de(id).nova, nova: undefined });
  }
}
export async function pararPrograma(id: ProgramaId) { if (desktop?.preparo) await desktop.preparo.parar(id); else mudou({ ...ver().lista.find((x) => x.id === id)!, rodando: undefined, fila: undefined }); }

/* ---------- projetos ---------- */
export function soltarProjeto(root: string) { por((s) => ({ escolhidos: s.escolhidos.filter((x) => !mesmaPasta(x.root, root)) })); }
/** Entra na lista já com o nome. Se tem histórico ou não, a Frota responde em seguida. */
export function escolherProjeto(root: string, nome = nomeDaRaiz(root), pedir = false) {
  if (!ver().escolhidos.some((x) => mesmaPasta(x.root, root))) por((s) => ({ escolhidos: [...s.escolhidos, { root, nome, ...(preparoReal ? {} : { pronto: true }), ...(pedir ? { pedir } : {}) }] }));
  if (!pedir) void desktop?.frota?.projeto(root).then((p) => por((s) => ({ escolhidos: s.escolhidos.map((x) => (mesmaPasta(x.root, root) ? { root: p.root, nome: p.nome, pronto: p.pronto } : x)) })), () => {});
}
export async function criarHistorico(root: string) { const p = await desktop?.frota?.preparar(root); if (p) escolherProjeto(p.root, p.nome); }

let relogio = 0;
export async function clonarProjeto(endereco: string) {
  if (desktop?.comecar) { const r = await desktop.comecar.clonar(endereco); por({ clone: r }); if (r.estado === 'pronto' && r.root) escolherProjeto(r.root, r.nome); chegou(r); return r; }
  // no navegador: o mesmo caminho, em três segundos, para ver a trama crescer
  const nome = nomeDoEndereco(endereco) || 'loja', comecou = Date.now(), FASES: FaseClone[] = ['contando', 'baixando', 'baixando', 'baixando', 'montando', 'arquivos'];
  window.clearInterval(relogio); por({ clone: { nome, estado: 'indo', fase: 'ligando', pct: 0, comecou } });
  return new Promise<Clone>((res) => {
    let k = 0;
    relogio = window.setInterval(() => {
      const c = ver().clone; if (c?.estado !== 'indo') { window.clearInterval(relogio); if (c) res(c); return; }
      const fim = ++k > 24, i = Math.min(FASES.length - 1, Math.floor(k / 4)), clone: Clone = fim ? { ...c, estado: 'pronto', fase: 'arquivos', pct: 100, root: `exemplo:${nome}` } : { ...c, fase: FASES[i], pct: FASES[i] === 'baixando' ? ((k - 4) / 12) * 100 : (k % 4) * 25, peso: '12 MB' };
      por({ clone }); if (fim) { window.clearInterval(relogio); escolherProjeto(clone.root!, nome); chegou(clone); res(clone); }
    }, 130);
  });
}
export const cancelarClone = () => { if (desktop?.comecar) void desktop.comecar.cancelar(); else por((s) => ({ clone: s.clone && { ...s.clone, estado: 'cancelado' } })); };
