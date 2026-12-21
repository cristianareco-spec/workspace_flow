/**
 * Peças de tela dos novelos (0.35): logo do motor com o uso do plano, editor do avatar, seletor de motor.
 */
import { useEffect, useState } from 'react';
import { desktop, type AgentId, type AgentInfo, type LimiteIa } from '../platform';
import { AGENTES } from '../screens/canvas/agentesInfo';
import { asset } from '../config';
import { ACESSORIOS, BICHOS, FORMAS, OLHOS, PELO_COR, PELOS, SOBRANCELHAS, TEXTURAS, TOPETES, type Avatar, type Motor } from '../data/novelos';
import { NoveloAvatar } from './NoveloAvatar';

/** Logo real da IA. O do Codex é branco na marca: aqui segue a cor do texto para aparecer no claro e no escuro. */
export function MotorLogo({ a, size = 16 }: { a: AgentId | 'api'; size?: number }) {
  if (a === 'api') return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden><path d="M7 14a5 5 0 1 1 4.9-6H22v4h-2v3h-3v-3h-5.1A5 5 0 0 1 7 14Zm0-3a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" fill="currentColor" /></svg>;
  const i = AGENTES[a];
  if (i.png) return <img className="nv-logo" src={asset(i.png)} width={size} height={size} alt={i.nome} draggable={false} />;
  return <svg className="nv-logo" viewBox="0 0 24 24" width={size} height={size} role="img" aria-label={i.nome}><path d={i.path} fill={a === 'codex' ? 'currentColor' : i.cor} fillRule="evenodd" /></svg>;
}

const quando = (ms: number) => {
  const m = Math.round((Date.now() - ms) / 60000);
  return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`;
};
const renova = (ms?: number | null) => {
  if (!ms) return '';
  const m = Math.round((ms - Date.now()) / 60000);
  return m <= 0 ? 'já renovou' : m < 60 ? `renova em ${m} min` : m < 1440 ? `renova em ${Math.round(m / 60)} h` : `renova em ${Math.round(m / 1440)} d`;
};

/** Anel com o que ainda resta do plano. Sem leitura ainda, diz isso (nunca inventa número). */
export function AnelPlano({ l, tam = 34 }: { l?: LimiteIa; tam?: number }) {
  const resta = l?.usado != null ? Math.round(100 - l.usado) : null;
  const r = 15, C = 2 * Math.PI * r;
  const nivel = resta == null ? 'sem' : resta <= 10 ? 'crit' : resta <= 30 ? 'warn' : 'ok';
  return (
    <svg className={`nv-anel ${nivel}`} width={tam} height={tam} viewBox="0 0 36 36" aria-label={resta == null ? 'Uso do plano ainda não lido' : `Resta ${resta}% do plano`}>
      <circle cx="18" cy="18" r={r} className="nv-anel-fundo" />
      {resta != null && <circle cx="18" cy="18" r={r} className="nv-anel-v" strokeDasharray={`${(C * resta) / 100} ${C}`} transform="rotate(-90 18 18)" />}
      <text x="18" y="21.5" textAnchor="middle">{resta == null ? '–' : `${resta}`}</text>
    </svg>
  );
}

export function useMotores() {
  const [agentes, setAgentes] = useState<AgentInfo[]>([]);
  const [limites, setLimites] = useState<Partial<Record<AgentId, LimiteIa>>>({});
  const [chaves, setChaves] = useState<{ anthropic?: boolean; openai?: boolean; gemini?: boolean }>({});
  useEffect(() => {
    let vivo = true;
    const ler = () => {
      desktop?.agents?.status().then((a) => vivo && setAgentes(a)).catch(() => {});
      desktop?.agents?.limites?.().then((l) => vivo && setLimites(l ?? {})).catch(() => {});
      desktop?.ai.status().then((s) => vivo && setChaves(s)).catch(() => {});
    };
    ler();
    const t = window.setInterval(ler, 60000);
    return () => { vivo = false; window.clearInterval(t); };
  }, []);
  return { agentes, limites, chaves, temChave: !!(chaves.anthropic || chaves.openai || chaves.gemini) };
}

/** Faixa das IAs do computador: logo, se está logada e quanto do plano resta. */
export function FaixaMotores() {
  const { agentes, limites, temChave } = useMotores();
  const lista: AgentId[] = ['claude', 'codex', 'gemini'];
  return (
    <div className="nv-motores" role="list" aria-label="IAs que os novelos usam">
      {lista.map((id) => {
        const a = agentes.find((x) => x.id === id);
        const pronto = !!(a?.installed && a.loggedIn);
        const lido = limites[id];
        // leitura de antes da renovação do plano não vale mais (mostrava "resta 0% · já renovou")
        const renovou = !!(lido?.renova && lido.renova <= Date.now());
        const l = renovou ? undefined : lido;
        return (
          <div key={id} role="listitem" className={`nv-motor${pronto ? ' on' : ''}`} title={pronto ? (l ? `Lido ${quando(l.at)}${l.janela ? ` · janela de ${l.janela}` : ''}` : renovou ? 'O plano renovou. O uso novo aparece no próximo trabalho.' : 'O uso aparece depois do primeiro trabalho') : 'Não está logado neste computador'}>
            <span className="nv-motor-logo"><MotorLogo a={id} size={18} /></span>
            <span className="nv-motor-txt"><b>{AGENTES[id].nome}</b><small>{!desktop ? 'só no app' : !a?.installed ? 'não instalado' : !a.loggedIn ? 'entre na conta' : l?.usado != null ? `resta ${Math.round(100 - l.usado)}%${l.renova ? ` · ${renova(l.renova)}` : ''}` : renovou ? 'plano renovado' : 'assinatura ligada'}</small></span>
            {pronto && l?.usado != null && <AnelPlano l={l} />}
          </div>
        );
      })}
      <div role="listitem" className={`nv-motor${temChave ? ' on' : ''}`}>
        <span className="nv-motor-logo"><MotorLogo a="api" size={18} /></span>
        <span className="nv-motor-txt"><b>Chave de API</b><small>{temChave ? 'no cofre do app · reserva' : 'nenhuma chave'}</small></span>
      </div>
    </div>
  );
}

export const MOTOR_TXT: Record<Motor, string> = { auto: 'Automático (assinatura primeiro)', claude: 'Claude Code (assinatura)', codex: 'Codex (assinatura)', gemini: 'Gemini CLI (assinatura)', api: 'Chave de API do app' };

const NOME_OLHO: Record<string, string> = { redondos: 'Redondos', sono: 'Com sono', brilho: 'Brilhando', piscando: 'Piscadinha' };
const NOME_AC: Record<string, string> = { nenhum: 'Nenhum', oculos: 'Óculos', bone: 'Boné', gravata: 'Gravata', fone: 'Fone', capacete: 'Capacete', lupa: 'Lupa', cracha: 'Crachá' };
const NOME_BICHO: Record<string, string> = { novelo: 'Novelo', urso: 'Urso', gato: 'Gato', pato: 'Pato' };
const NOME_FORMA: Record<string, string> = { bola: 'Bola', pera: 'Pera', ovo: 'Ovo', almofada: 'Almofada' };
const NOME_TEX: Record<string, string> = { pelucia: 'Pelúcia', longo: 'Longo', cacheado: 'Cacheado' };
const NOME_SOB: Record<string, string> = { nenhuma: 'Sem', doce: 'Doces', brava: 'Bravas', grossa: 'Grossas' };
const NOME_TOP: Record<string, string> = { liso: 'Liso', arrepiado: 'Arrepiado', cacho: 'Cacheado', franja: 'Franja' };

/** Editor do avatar: só a paleta da marca, sem editor genérico de cor. */
export function EditorAvatar({ a, onChange }: { a: Avatar; onChange: (a: Avatar) => void }) {
  const set = (p: Partial<Avatar>) => onChange({ ...a, ...p });
    return (
    <div className="nv-editor">
      <div className="nv-editor-palco"><NoveloAvatar a={a} tam={220} humor="parado" /></div>
      <div className="nv-editor-campos">
        <fieldset><legend>Bicho</legend>
          <div className="nv-acs">{BICHOS.map((o) => (
            <button key={o} type="button" className={`nv-ac-bt${a.bicho === o ? ' on' : ''}`} aria-pressed={a.bicho === o} onClick={() => set({ bicho: o })}>
              <NoveloAvatar a={{ ...a, bicho: o, acessorio: 'nenhum' }} tam={48} quieto /><span>{NOME_BICHO[o]}</span>
            </button>
          ))}</div>
        </fieldset>
        <fieldset><legend>Formato do corpo</legend>
          <div className="nv-seg" role="radiogroup">{FORMAS.map((o) => <button key={o} type="button" role="radio" aria-checked={a.forma === o} className={a.forma === o ? 'on' : ''} onClick={() => set({ forma: o })}>{NOME_FORMA[o]}</button>)}</div>
        </fieldset>
        <fieldset><legend>Cor do pelo</legend>
          <div className="nv-cores">{PELOS.map((p) => <button key={p} type="button" className={`nv-cor pc-${p}${a.pelo === p ? ' on' : ''}`} aria-pressed={a.pelo === p} aria-label={PELO_COR[p].nome} title={PELO_COR[p].nome} onClick={() => set({ pelo: p })}><i style={{ background: PELO_COR[p].hex }} /></button>)}</div>
        </fieldset>
        <fieldset><legend>Tipo de pelo</legend>
          <div className="nv-seg" role="radiogroup">{TEXTURAS.map((o) => <button key={o} type="button" role="radio" aria-checked={a.textura === o} className={a.textura === o ? 'on' : ''} onClick={() => set({ textura: o })}>{NOME_TEX[o]}</button>)}</div>
        </fieldset>
        <fieldset><legend>Comprimento do pelo</legend>
          <div className="nv-seg" role="radiogroup">{([1, 2, 3] as const).map((c) => <button key={c} type="button" role="radio" aria-checked={a.comprimento === c} className={a.comprimento === c ? 'on' : ''} onClick={() => set({ comprimento: c })}>{['Curto', 'Médio', 'Peludão'][c - 1]}</button>)}</div>
        </fieldset>
        <fieldset><legend>Olhos</legend>
          <div className="nv-seg" role="radiogroup">{OLHOS.map((o) => <button key={o} type="button" role="radio" aria-checked={a.olhos === o} className={a.olhos === o ? 'on' : ''} onClick={() => set({ olhos: o })}>{NOME_OLHO[o]}</button>)}</div>
        </fieldset>
        <fieldset><legend>Sobrancelhas</legend>
          <div className="nv-seg" role="radiogroup">{SOBRANCELHAS.map((o) => <button key={o} type="button" role="radio" aria-checked={a.sobrancelha === o} className={a.sobrancelha === o ? 'on' : ''} onClick={() => set({ sobrancelha: o })}>{NOME_SOB[o]}</button>)}</div>
        </fieldset>
        <fieldset><legend>Topete</legend>
          <div className="nv-seg" role="radiogroup">{TOPETES.map((o) => <button key={o} type="button" role="radio" aria-checked={a.topete === o} className={a.topete === o ? 'on' : ''} onClick={() => set({ topete: o })}>{NOME_TOP[o]}</button>)}</div>
        </fieldset>
        <fieldset><legend>Acessório</legend>
          <div className="nv-acs">{ACESSORIOS.map((o) => (
            <button key={o} type="button" className={`nv-ac-bt${a.acessorio === o ? ' on' : ''}`} aria-pressed={a.acessorio === o} onClick={() => set({ acessorio: o })}>
              <NoveloAvatar a={{ ...a, acessorio: o }} tam={40} quieto /><span>{NOME_AC[o]}</span>
            </button>
          ))}</div>
        </fieldset>
        <label className="pp-chave"><input type="checkbox" checked={a.bochecha} onChange={(e) => set({ bochecha: e.target.checked })} /><span>Bochecha rosada</span></label>
        <label className="pp-chave"><input type="checkbox" checked={a.barriga} onChange={(e) => set({ barriga: e.target.checked })} /><span>Barriga clarinha</span></label>
      </div>
    </div>
  );
}
