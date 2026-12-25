/**
 * O bicho do Debug: o corpo é o novelo do trama, e o fio dá a volta nele. Enquanto o trama caça, ele anda (as patas se
 * alternam e o novelo rola). Parado, fica parado. É enfeite: o que acontece está escrito ao lado.
 */
import '../../styles/debug.css';

export function Bicho({ size = 20, vivo = false }: { size?: number; vivo?: boolean }) {
  return (
    <svg className={`dg-bicho${vivo ? ' vivo' : ''}`} viewBox="0 0 24 24" width={size} height={size} aria-hidden>
      <g className="dg-b-pata a"><path d="M7.4 11.2 3.6 9.4" /><path d="M7 16.6l-3.4 2.2" /><path d="M17.6 13.8h4" /></g>
      <g className="dg-b-pata b"><path d="M16.6 11.2l3.8-1.8" /><path d="M17 16.6l3.4 2.2" /><path d="M6.4 13.8h-4" /></g>
      <g className="dg-b-antena"><path d="M10 9C9.7 7 8.7 5.3 7 4.4" /><path d="M14 9c.3-2 1.3-3.7 3-4.6" /></g>
      <circle className="dg-b-corpo" cx="12" cy="13.8" r="5.8" />
      <g className="dg-b-fio"><path d="M7.7 17.7c.4-4 3.2-7.6 7.6-9" /><path d="M9.6 19c.3-3.8 2.9-7.3 7.2-8.6" /><path d="M12.6 19.5c.3-2.6 1.9-5 5-6.2" /></g>
    </svg>
  );
}
