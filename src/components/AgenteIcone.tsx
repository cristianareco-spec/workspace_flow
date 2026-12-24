/**
 * O ícone real de cada agente de programação: um desenho só, usado no trama inteiro (0.41).
 *
 * De onde vem cada um:
 * - Claude Code, Codex, Gemini, Cursor, Copilot e Devin: Lobe Icons (MIT, © LobeHub).
 * - opencode: o ícone do site oficial (MIT). Aider: redesenhado do ícone do site oficial (Apache 2.0).
 * - Antigravity: Orca (MIT, © Lovecast Inc.).
 * Os avisos completos ficam em THIRD_PARTY_NOTICES.md. As marcas são das respectivas empresas e aparecem só para
 * dizer qual programa fez o trabalho.
 *
 * Marca de uma cor só (Cursor, opencode, Copilot) segue a cor do texto: aparece no claro e no escuro.
 */
import { useId } from 'react';
import { asset } from '../config';

export type IconeAgenteId = 'claude' | 'codex' | 'gemini' | 'cursor' | 'opencode' | 'aider' | 'antigravity' | 'copilot' | 'devin';
/** A cor do fio de cada agente no tear. Sem cor, o fio segue o texto (marcas de uma cor só). */
export const COR_AGENTE: Partial<Record<IconeAgenteId, string>> = { claude: '#D97757', codex: '#8B80F5', gemini: '#3186FF', antigravity: '#3F8CFF', aider: '#14B014' };
export const NOME_ICONE: Record<IconeAgenteId, string> = { claude: 'Claude Code', codex: 'Codex', gemini: 'Gemini CLI', cursor: 'Cursor', opencode: 'opencode', aider: 'Aider', antigravity: 'Antigravity', copilot: 'Copilot', devin: 'Devin' };
export const temIcone = (a: unknown): a is IconeAgenteId => typeof a === 'string' && Object.prototype.hasOwnProperty.call(NOME_ICONE, a);

const CLAUDE = 'M20.998 10.949H24v3.102h-3v3.028h-1.487V20H18v-2.921h-1.487V20H15v-2.921H9V20H7.488v-2.921H6V20H4.487v-2.921H3V14.05H0V10.95h3V5h17.998v5.949zM6 10.949h1.488V8.102H6v2.847zm10.51 0H18V8.102h-1.49v2.847z';
const CODEX = 'M9.064 3.344a4.578 4.578 0 012.285-.312c1 .115 1.891.54 2.673 1.275.01.01.024.017.037.021a.09.09 0 00.043 0 4.55 4.55 0 013.046.275l.047.022.116.057a4.581 4.581 0 012.188 2.399c.209.51.313 1.041.315 1.595a4.24 4.24 0 01-.134 1.223.123.123 0 00.03.115c.594.607.988 1.33 1.183 2.17.289 1.425-.007 2.71-.887 3.854l-.136.166a4.548 4.548 0 01-2.201 1.388.123.123 0 00-.081.076c-.191.551-.383 1.023-.74 1.494-.9 1.187-2.222 1.846-3.711 1.838-1.187-.006-2.239-.44-3.157-1.302a.107.107 0 00-.105-.024c-.388.125-.78.143-1.204.138a4.441 4.441 0 01-1.945-.466 4.544 4.544 0 01-1.61-1.335c-.152-.202-.303-.392-.414-.617a5.81 5.81 0 01-.37-.961 4.582 4.582 0 01-.014-2.298.124.124 0 00.006-.056.085.085 0 00-.027-.048 4.467 4.467 0 01-1.034-1.651 3.896 3.896 0 01-.251-1.192 5.189 5.189 0 01.141-1.6c.337-1.112.982-1.985 1.933-2.618.212-.141.413-.251.601-.33.215-.089.43-.164.646-.227a.098.098 0 00.065-.066 4.51 4.51 0 01.829-1.615 4.535 4.535 0 011.837-1.388zm3.482 10.565a.637.637 0 000 1.272h3.636a.637.637 0 100-1.272h-3.636zM8.462 9.23a.637.637 0 00-1.106.631l1.272 2.224-1.266 2.136a.636.636 0 101.095.649l1.454-2.455a.636.636 0 00.005-.64L8.462 9.23z';
const CURSOR = 'M22.106 5.68L12.5.135a.998.998 0 00-.998 0L1.893 5.68a.84.84 0 00-.419.726v11.186c0 .3.16.577.42.727l9.607 5.547a.999.999 0 00.998 0l9.608-5.547a.84.84 0 00.42-.727V6.407a.84.84 0 00-.42-.726zm-.603 1.176L12.228 22.92c-.063.108-.228.064-.228-.061V12.34a.59.59 0 00-.295-.51l-9.11-5.26c-.107-.062-.063-.228.062-.228h18.55c.264 0 .428.286.296.514z';
const GEMINI = 'M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z';
const COPILOT = 'M19.245 5.364c1.322 1.36 1.877 3.216 2.11 5.817.622 0 1.2.135 1.592.654l.73.964c.21.278.323.61.323.955v2.62c0 .339-.173.669-.453.868C20.239 19.602 16.157 21.5 12 21.5c-4.6 0-9.205-2.583-11.547-4.258-.28-.2-.452-.53-.453-.868v-2.62c0-.345.113-.679.321-.956l.73-.963c.392-.517.974-.654 1.593-.654l.029-.297c.25-2.446.81-4.213 2.082-5.52 2.461-2.54 5.71-2.851 7.146-2.864h.198c1.436.013 4.685.323 7.146 2.864zm-7.244 4.328c-.284 0-.613.016-.962.05-.123.447-.305.85-.57 1.108-1.05 1.023-2.316 1.18-2.994 1.18-.638 0-1.306-.13-1.851-.464-.516.165-1.012.403-1.044.996a65.882 65.882 0 00-.063 2.884l-.002.48c-.002.563-.005 1.126-.013 1.69.002.326.204.63.51.765 2.482 1.102 4.83 1.657 6.99 1.657 2.156 0 4.504-.555 6.985-1.657a.854.854 0 00.51-.766c.03-1.682.006-3.372-.076-5.053-.031-.596-.528-.83-1.046-.996-.546.333-1.212.464-1.85.464-.677 0-1.942-.157-2.993-1.18-.266-.258-.447-.661-.57-1.108-.32-.032-.64-.049-.96-.05zm-2.525 4.013c.539 0 .976.426.976.95v1.753c0 .525-.437.95-.976.95a.964.964 0 01-.976-.95v-1.752c0-.525.437-.951.976-.951zm5 0c.539 0 .976.426.976.95v1.753c0 .525-.437.95-.976.95a.964.964 0 01-.976-.95v-1.752c0-.525.437-.951.976-.951zM7.635 5.087c-1.05.102-1.935.438-2.385.906-.975 1.037-.765 3.668-.21 4.224.405.394 1.17.657 1.995.657h.09c.649-.013 1.785-.176 2.73-1.11.435-.41.705-1.433.675-2.47-.03-.834-.27-1.52-.63-1.813-.39-.336-1.275-.482-2.265-.394zm6.465.394c-.36.292-.6.98-.63 1.813-.03 1.037.24 2.06.675 2.47.968.957 2.136 1.104 2.776 1.11h.044c.825 0 1.59-.263 1.995-.657.555-.556.765-3.187-.21-4.224-.45-.468-1.335-.804-2.385-.906-.99-.088-1.875.058-2.265.394zM12 7.615c-.24 0-.525.015-.84.044.03.16.045.336.06.526l-.001.159a2.94 2.94 0 01-.014.25c.225-.022.425-.027.612-.028h.366c.187 0 .387.006.612.028-.015-.146-.015-.277-.015-.409.015-.19.03-.365.06-.526a9.29 9.29 0 00-.84-.044z';
const DEVIN: [string, string][] = [['#3969CA', 'M2.033 9.867l2.554 1.483a.589.589 0 00.592 0l2.554-1.483.01-.008a.608.608 0 00.11-.084l.013-.015a.631.631 0 00.076-.1c.003-.005.008-.01.01-.016a.558.558 0 00.052-.125l.007-.028a.611.611 0 00.019-.14V7.868c0-.572.307-1.105.8-1.392a1.595 1.595 0 011.598 0l1.277.742a.54.54 0 00.129.053l.028.01c.044.01.088.015.133.016h.006l.013-.002a.587.587 0 00.27-.074l.011-.004 2.554-1.483a.596.596 0 00.297-.516V2.253a.595.595 0 00-.297-.516L12.293.257a.587.587 0 00-.591 0L9.148 1.737l-.01.01a.609.609 0 00-.109.083l-.014.015a.632.632 0 00-.076.1c-.003.005-.008.01-.01.016a.57.57 0 00-.052.124l-.007.028a.612.612 0 00-.018.14v1.483c0 .572-.307 1.105-.8 1.393a1.597 1.597 0 01-1.599 0l-1.276-.742a.603.603 0 00-.13-.053l-.028-.008a.658.658 0 00-.133-.018h-.02a.57.57 0 00-.269.074c-.003.002-.008.002-.012.005L2.033 5.872a.596.596 0 00-.297.515v2.966c0 .213.113.41.297.515z'], ['#21C19A', 'M15.943 10.607a1.596 1.596 0 011.599 0l1.276.74c.041.025.085.04.13.055l.028.008c.043.01.088.016.133.018h.005c.005 0 .01-.002.014-.003a.474.474 0 00.122-.016l.021-.005a.616.616 0 00.126-.052c.004-.002.009-.002.013-.005l2.554-1.482a.597.597 0 00.297-.516V6.383a.596.596 0 00-.297-.515l-2.552-1.483a.587.587 0 00-.592 0l-2.553 1.482-.011.008a.61.61 0 00-.108.084l-.014.016a.637.637 0 00-.076.1c-.003.005-.008.01-.01.016a.57.57 0 00-.052.124l-.007.029a.612.612 0 00-.018.14v1.482c0 .572-.307 1.105-.8 1.393a1.597 1.597 0 01-1.599 0l-1.276-.742a.584.584 0 00-.13-.053l-.028-.008a.62.62 0 00-.133-.018h-.02a.587.587 0 00-.269.074l-.012.004L9.15 10a.596.596 0 00-.296.516v2.966c0 .212.112.409.296.515l2.554 1.483s.008.002.012.005c.04.022.082.04.126.052l.02.004a.57.57 0 00.123.017l.014.002h.006c.054 0 .108-.01.16-.025a.587.587 0 00.13-.054l1.277-.741a1.597 1.597 0 012.398 1.392v1.482c0 .049.007.095.019.14l.007.028a.619.619 0 00.051.125c.004.006.008.01.01.016a.6.6 0 00.076.1l.014.015c.033.032.069.06.108.084.004.002.006.006.011.008l2.554 1.483a.59.59 0 00.593 0l2.554-1.483a.597.597 0 00.296-.516v-2.965a.595.595 0 00-.296-.516l-2.554-1.483s-.008-.002-.012-.005a.54.54 0 00-.126-.051c-.007-.003-.013-.003-.02-.005a.635.635 0 00-.125-.017h-.018a.557.557 0 00-.16.026.588.588 0 00-.13.053l-1.276.742a1.595 1.595 0 01-1.598 0 1.615 1.615 0 010-2.785l-.005-.001z'], ['#0294DE', 'M14.848 18.265l-2.554-1.482-.012-.005a.526.526 0 00-.126-.052c-.007-.002-.014-.002-.02-.005a.64.64 0 00-.124-.017h-.02a.56.56 0 00-.16.026.588.588 0 00-.13.053l-1.276.742a1.594 1.594 0 01-1.598 0c-.493-.286-.8-.82-.8-1.393V14.65a.563.563 0 00-.018-.14l-.008-.028a.604.604 0 00-.051-.124l-.01-.017a.603.603 0 00-.076-.1l-.014-.015a.596.596 0 00-.109-.084c-.003-.002-.005-.006-.01-.008L5.178 12.65a.587.587 0 00-.591 0l-2.554 1.483a.596.596 0 00-.297.516v2.965c0 .213.113.41.297.516l2.554 1.483.012.004a.618.618 0 00.267.074l.016.002h.007a.55.55 0 00.16-.026.584.584 0 00.129-.053l1.277-.742a1.597 1.597 0 012.398 1.393v1.482c0 .05.007.095.019.14l.007.028c.013.044.03.085.051.125l.01.016c.022.036.047.07.076.1l.014.015c.032.032.069.06.109.084l.01.008 2.554 1.483a.587.587 0 00.593 0l2.554-1.483a.596.596 0 00.296-.515v-2.966a.596.596 0 00-.296-.516h-.002z']];
/** Grade de 6 por 5 do ícone do Aider, medida no original. */
const AIDER = 'M6.42 1h8.37v4.4H6.42zM14.79 5.4h2.79v13.2h-2.79zM6.42 9.8h9v4.4h-9zM3.63 14.2h2.79v4.4H3.63zM6.42 18.6h8.37V23H6.42zM17.58 18.6h2.79V23h-2.79z';

/** O desenho de dentro do ícone (num `svg` de 24 por 24). `g` é o começo dos ids dos degradês. Exportado para o agente que se mexe (AgenteVivo.tsx). */
export function Desenho({ a, g }: { a: IconeAgenteId; g: string }) {
  switch (a) {
    case 'claude': return <path d={CLAUDE} fill="#D97757" fillRule="evenodd" clipRule="evenodd" />;
    // o ">_" é um furo no desenho: o branco embaixo o mantém igual ao original também no tema escuro
    case 'codex': return <><path d="M7.4 8.6h9.4v7.2H7.4z" fill="#fff" /><path d={CODEX} fill={`url(#${g}a)`} /><defs><linearGradient id={`${g}a`} gradientUnits="userSpaceOnUse" x1="12" x2="12" y1="3" y2="21"><stop stopColor="#B1A7FF" /><stop offset=".5" stopColor="#7A9DFF" /><stop offset="1" stopColor="#3941FF" /></linearGradient></defs></>;
    case 'gemini': return (
      <>
        <path d={GEMINI} fill="#3186FF" /><path d={GEMINI} fill={`url(#${g}a)`} /><path d={GEMINI} fill={`url(#${g}b)`} /><path d={GEMINI} fill={`url(#${g}c)`} />
        <defs>
          <linearGradient id={`${g}a`} gradientUnits="userSpaceOnUse" x1="7" x2="11" y1="15.5" y2="12"><stop stopColor="#08B962" /><stop offset="1" stopColor="#08B962" stopOpacity="0" /></linearGradient>
          <linearGradient id={`${g}b`} gradientUnits="userSpaceOnUse" x1="8" x2="11.5" y1="5.5" y2="11"><stop stopColor="#F94543" /><stop offset="1" stopColor="#F94543" stopOpacity="0" /></linearGradient>
          <linearGradient id={`${g}c`} gradientUnits="userSpaceOnUse" x1="3.5" x2="17.5" y1="13.5" y2="12"><stop stopColor="#FABC12" /><stop offset=".46" stopColor="#FABC12" stopOpacity="0" /></linearGradient>
        </defs>
      </>
    );
    case 'cursor': return <path d={CURSOR} fill="currentColor" fillRule="evenodd" />;
    case 'opencode': return <><path d="M16 10H8v8h8z" fill="currentColor" opacity=".36" /><path d="M16 6H8v12h8V6zm4 16H4V2h16v20z" fill="currentColor" fillRule="evenodd" /></>;
    case 'aider': return <path d={AIDER} fill="#14B014" />;
    case 'copilot': return <path d={COPILOT} fill="currentColor" fillRule="evenodd" />;
    case 'devin': return <>{DEVIN.map(([cor, d]) => <path key={cor} d={d} fill={cor} />)}</>;
    default: return null;
  }
}

/** O ícone do programa. `mudo` tira o nome da leitura de tela quando ele já está escrito ao lado. */
export function AgenteIcone({ a, size = 16, mudo }: { a: IconeAgenteId; size?: number; mudo?: boolean }) {
  // duas cópias do mesmo degradê na página não podem ter o mesmo id
  const g = useId().replace(/[^A-Za-z0-9]/g, '');
  const nome = NOME_ICONE[a];
  if (!nome) return null;
  const voz = mudo ? { 'aria-hidden': true } : { role: 'img', 'aria-label': nome };
  if (a === 'antigravity') return <img className="ic-agente" data-agente={a} src={asset('/agentes/antigravity.png')} width={size} height={size} alt={mudo ? '' : nome} draggable={false} />;
  return <svg className="ic-agente" data-agente={a} viewBox="0 0 24 24" width={size} height={size} {...voz}><Desenho a={a} g={g} /></svg>;
}

/** Quadradinho do programa no topo de um card: o ícone real em fundo neutro. Sem ícone conhecido, a letra na cor de sempre. */
export function LogoDoPrograma({ a, cor, letra, size = 18 }: { a: string; cor: string; letra: string; size?: number }) {
  return temIcone(a) ? <span className="dv-logo real"><AgenteIcone a={a} size={size} mudo /></span> : <span className="dv-logo" style={{ background: cor }}>{letra}</span>;
}
