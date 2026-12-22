/** Peças comuns das vistas de agentes (refs. affectUI recriadas com código próprio; ver THIRD_PARTY_NOTICES.md). */
import { useEffect, useState } from 'react';
import { NoveloAvatarSvg, type HumorNovelo } from '../NoveloAvatar';
import { PELO_COR, type Novelo, type Trabalho } from '../../data/novelos';
import type { IconName } from '../icons';
import type { Fecho, TipoEvento } from '../../data/painelNovelos';

/** Cor do pelo do novelo (a cor dele em todas as vistas). */
export const corDe = (n?: Pick<Novelo, 'avatar'>) => (n ? PELO_COR[n.avatar.pelo]?.hex : undefined) ?? 'var(--accent)';

/** A cara de quem entrega: contente só quando deu tudo certo. */
export const HUMOR_DO_FECHO: Record<Fecho['tom'], HumorNovelo> = { bem: 'feliz', confira: 'esperando', mal: 'triste' };

/** Relógio que anda sozinho enquanto há algo rodando (para barras que crescem ao vivo). */
export function useAgora(vivo: boolean, passo = 1000): number {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    if (!vivo) return;
    const t = window.setInterval(() => setAgora(Date.now()), passo);
    return () => window.clearInterval(t);
  }, [vivo, passo]);
  return agora;
}

export const hora = (t: number) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
export function haQuanto(t: number, agora = Date.now()): string {
  const s = Math.max(0, Math.round((agora - t) / 1000));
  if (s < 60) return 'agora';
  const m = Math.round(s / 60);
  if (m < 60) return `há ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `há ${h} h`;
  return `há ${Math.round(h / 24)} d`;
}

export const ICONE_EVENTO: Record<TipoEvento, IconName> = {
  leu: 'search', editou: 'pen', ferramenta: 'cog', pensou: 'spark', pergunta: 'chat', negado: 'lock', erro: 'alert', revisao: 'ok', pronto: 'check', passou: 'route',
};
export const VERBO_EVENTO: Record<TipoEvento, string> = { leu: 'Leu', editou: 'Mudou', ferramenta: 'Usou', pensou: 'Pensou', pergunta: 'Pergunta', negado: 'Bloqueado', erro: 'Erro', revisao: 'Conferiu', pronto: 'Pronto', passou: 'Passou' };

export function Mini({ n, tam = 22 }: { n?: Novelo; tam?: number }) {
  if (!n) return <span className="ag-mini-vazio" style={{ width: tam, height: tam }} />;
  // Desenho em SVG: nas listas aparecem dezenas de miniaturas, e a pelúcia 3D (uma cena WebGL por avatar) travava a tela.
  return <NoveloAvatarSvg a={n.avatar} tam={tam} titulo={n.nome} />;
}

/** Pílula de estado com a bolinha (pulsa quando ativo; parada com reduzir movimento). */
export function Estado({ t }: { t: Pick<Trabalho, 'status'> }) {
  const txt: Record<string, string> = { rodando: 'Trabalhando', esperando: 'Esperando você', revisao: 'Para revisar', aprovado: 'Aprovado', desfeito: 'Desfeito', concluido: 'Concluído', falhou: 'Não deu certo', parado: 'Parado' };
  return <span className={`ag-estado st-${t.status}`}><i />{txt[t.status]}</span>;
}

/** Barrinha de contexto usado (tokens) sobre o limite. */
export function Contexto({ usado, max }: { usado: number; max: number }) {
  const p = Math.min(100, Math.round((usado / Math.max(1, max)) * 100));
  return <span className={`ag-ctx${p > 80 ? ' cheio' : ''}`} title={`${p}% do orçamento de tokens`}><i style={{ width: `${p}%` }} /></span>;
}
