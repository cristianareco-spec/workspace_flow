/**
 * Planos do trama: preço, o que entra, o que não entra e o que cada recurso exige.
 * É o ÚNICO lugar para mudar preço, texto ou regra. As telas (src/components/plano) só leem daqui.
 *
 * Importante: isto cuida do que a pessoa VÊ. Quem decide de verdade se a assinatura está paga
 * precisa ser um servidor (o retorno do meio de pagamento), que chama `definirAssinatura`.
 */
import { create } from 'zustand';
import type { NomeIconePlano } from '../components/plano/icones';

/* ---------- Oferta: as chaves que o dono do produto liga e desliga ---------- */
export const OFERTA = {
  /** Mostra o plano grátis (semente) ao lado do pago. Começa desligado. */
  mostrarGratis: false,
  /** Dias de teste do plano trama antes da primeira cobrança. 0 = sem teste. */
  diasDeTeste: 0,
} as { mostrarGratis: boolean; diasDeTeste: number };

/* ---------- Planos ---------- */
export type PlanoId = 'semente' | 'trama' | 'dev' | 'teia';
export type ItemPlano = { texto: string; icone: NomeIconePlano; /** Explicação curta embaixo do item. */ nota?: string };
export type Plano = {
  id: PlanoId; nome: string; frase: string;
  /** Preço por mês em centavos. 0 = grátis; null = ainda sem preço (aparece "em breve"). */
  centavos: number | null;
  contem: ItemPlano[]; naoContem: ItemPlano[];
};

export const PLANOS: Record<PlanoId, Plano> = {
  semente: {
    id: 'semente', nome: 'semente', frase: 'Para conhecer o quadro, sem pressa.', centavos: 0,
    contem: [
      { icone: 'espacos', texto: '1 espaço' },
      { icone: 'exportar', texto: 'Exportar o que você criou' },
    ],
    naoContem: [
      { icone: 'novelo', texto: 'Novelos' },
      { icone: 'pipes', texto: 'Pipes e CRM' },
      { icone: 'cena3d', texto: 'Estruturas em 3D' },
      { icone: 'automacao', texto: 'Automações' },
    ],
  },
  trama: {
    id: 'trama', nome: 'trama', frase: 'O sistema inteiro, para você e seu time enxuto.', centavos: 3990,
    contem: [
      { icone: 'espacos', texto: 'Espaços e quadros sem limite' },
      { icone: 'novelo', texto: 'Novelos, os ajudantes de IA', nota: 'Usam a conta de IA que você já tem.' },
      { icone: 'pipes', texto: 'Pipes e CRM' },
      { icone: 'cena3d', texto: 'Estruturas em 3D com orçamento' },
      { icone: 'automacao', texto: 'Automações com n8n' },
    ],
    naoContem: [
      { icone: 'dev', texto: 'Desenvolvimento e agentes de código', nota: 'Isso é do tramapify. dev.' },
      { icone: 'empresa', texto: 'Login da empresa (SSO)' },
      { icone: 'rede', texto: 'Rede protegida da empresa' },
      { icone: 'auditoria', texto: 'Registro de auditoria' },
    ],
  },
  /** Tudo o que envolve desenvolvimento é daqui. A lista completa, com o que ainda está em construção, fica em planoDev.ts. */
  dev: {
    id: 'dev', nome: 'tramapify. dev', frase: 'Os seus agentes programando juntos, com você no comando.', centavos: 19790,
    contem: [
      { icone: 'trama', texto: 'Tudo do plano trama' },
      { icone: 'dev', texto: 'Tudo o que envolve desenvolvimento' },
    ],
    naoContem: [],
  },
  teia: {
    id: 'teia', nome: 'teia', frase: 'Para empresas com vários times.', centavos: null,
    contem: [
      { icone: 'trama', texto: 'Tudo do plano trama' },
      { icone: 'empresa', texto: 'Login da empresa (SSO)' },
      { icone: 'rede', texto: 'Rede protegida da empresa' },
      { icone: 'auditoria', texto: 'Registro de auditoria' },
    ],
    naoContem: [],
  },
};

/** 3990 vira "39,90"; 4000 vira "40". */
export const valor = (centavos: number) => (centavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: centavos % 100 ? 2 : 0, maximumFractionDigits: 2 });
/** "R$ 39,90 por mês" (com espaço que não quebra a linha). */
export const precoPorMes = (id: PlanoId) => { const c = PLANOS[id].centavos; return c == null ? 'em breve' : c === 0 ? 'grátis' : `R$\u00a0${valor(c)} por mês`; };

/* ---------- Recursos que podem ser bloqueados ---------- */
export type Recurso = 'espacos' | 'novelos' | 'pipes' | 'cena3d' | 'automacoes' | 'dev' | 'equipe' | 'sso' | 'auditoria';
export const RECURSOS: Record<Recurso, { nome: string; exige: PlanoId; icone: NomeIconePlano; titulo: string; texto: string }> = {
  espacos: { nome: 'Espaços', exige: 'trama', icone: 'espacos', titulo: 'Abra quantos espaços quiser.', texto: 'No plano trama, cada projeto ganha o próprio espaço, sem contar quantos já existem.' },
  novelos: { nome: 'Novelos', exige: 'trama', icone: 'novelo', titulo: 'Os novelos estão esperando por você.', texto: 'Eles movem cards, pesquisam e montam quadros. Você aprova ou desfaz cada mudança.' },
  pipes: { nome: 'Pipes e CRM', exige: 'trama', icone: 'pipes', titulo: 'Suas vendas cabem num quadro.', texto: 'Monte as fases, arraste os cards e veja o que está parado.' },
  cena3d: { nome: 'Estruturas em 3D', exige: 'trama', icone: 'cena3d', titulo: 'Veja a obra antes da obra.', texto: 'Monte a estrutura em 3D e receba o orçamento peça a peça.' },
  automacoes: { nome: 'Automações', exige: 'trama', icone: 'automacao', titulo: 'Deixe o repetitivo com o trama.', texto: 'Ligue o quadro ao n8n e os passos de sempre acontecem sozinhos.' },
  dev: { nome: 'Desenvolvimento', exige: 'dev', icone: 'dev', titulo: 'Os seus agentes programando juntos.', texto: 'Frota, terminal, código e GitHub no mesmo lugar em que você planeja.' },
  // Fora do kit original: regra do dono do produto, "no grátis só uma pessoa usa". Vale na entrada do app e em Pessoas.
  equipe: { nome: 'Equipe', exige: 'trama', icone: 'empresa', titulo: 'Traga o time para dentro.', texto: 'Cada pessoa entra com o próprio PIN e faz só o que o papel dela permite.' },
  sso: { nome: 'Login da empresa', exige: 'teia', icone: 'empresa', titulo: 'Um login só para a empresa toda.', texto: 'O login da empresa chega com o plano teia, que ainda está em preparo.' },
  auditoria: { nome: 'Registro de auditoria', exige: 'teia', icone: 'auditoria', titulo: 'Saiba quem mudou o quê.', texto: 'O registro de auditoria chega com o plano teia, que ainda está em preparo.' },
};

/* ---------- Assinatura de quem está usando ---------- */
export type Situacao = 'ativa' | 'teste' | 'atrasada' | 'cancelada';
export type Assinatura = {
  plano: PlanoId | null; situacao: Situacao; /** Data (AAAA-MM-DD) da renovação, do fim do teste ou do fim do acesso. */ ate?: string;
  /** A cobrança ainda não existe: nada tranca, nem o que é do tramapify. dev. Some na primeira assinatura de verdade. */ livre?: boolean;
};

/** Começa liberado: integrar o kit não tranca ninguém. A trava só vale quando o pagamento estiver ligado e chamar definirAssinatura. */
export const useAssinatura = create<Assinatura>(() => ({ plano: 'trama', situacao: 'ativa', livre: true }));
export const definirAssinatura = (a: Assinatura) => useAssinatura.setState(a, true);

/** Quem leva quem junto. O dev e a teia trazem o trama inteiro, mas um não traz o outro. */
const TRAZ: Record<PlanoId, PlanoId[]> = { semente: ['semente'], trama: ['semente', 'trama'], dev: ['semente', 'trama', 'dev'], teia: ['semente', 'trama', 'teia'] };
/** O plano cobre este recurso? */
export const cobre = (plano: PlanoId | null, r: Recurso) => plano != null && TRAZ[plano].includes(RECURSOS[r].exige);
/** A pessoa pode usar agora? Conta atrasada continua com acesso (só recebe o aviso). */
export const temAcesso = (r: Recurso, a: Assinatura = useAssinatura.getState()) => !!a.livre || cobre(a.plano, r);
export const useTemAcesso = (r: Recurso) => useAssinatura((s) => temAcesso(r, s));

/* ---------- Qual janela de plano está aberta ---------- */
export type JanelaPlano = { tela: 'bloqueio'; recurso: Recurso } | { tela: 'planos' } | { tela: 'dev' } | null;
export const useJanelaPlano = create<{ janela: JanelaPlano }>(() => ({ janela: null }));
export const abrirBloqueio = (recurso: Recurso) => useJanelaPlano.setState({ janela: { tela: 'bloqueio', recurso } });
export const abrirPlanos = () => useJanelaPlano.setState({ janela: { tela: 'planos' } });
/** A abertura do tramapify. dev: a logo animada, o preço e tudo o que ele inclui. */
export const abrirPlanoDev = () => useJanelaPlano.setState({ janela: { tela: 'dev' } });
export const fecharPlano = () => useJanelaPlano.setState({ janela: null });
/** Para botões: roda a ação se o plano cobre; senão, abre o bloqueio. Ex.: onClick={() => comPlano('novelos', criar)} */
export const comPlano = (r: Recurso, acao: () => void) => { if (temAcesso(r)) acao(); else abrirBloqueio(r); };
