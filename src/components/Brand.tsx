/** Símbolo da marca. Sem white-label é o "t." do trama; com marca própria, o arquivo em public/brand/logo.svg (ou a letra, se faltar). */
import { useState } from 'react';
import { config, marcaPadrao } from '../config';
import { TramaLogo } from './TramaLogo';

export function BrandLogo({ size = 32 }: { size?: number }) {
  const [bad, setBad] = useState(false);
  if (marcaPadrao) return <TramaLogo variant="symbol" height={size} />;
  if (bad || !config.logo) {
    return <span title={config.name} className="brand-mark" style={{ width: size, height: size, fontSize: config.mark.length > 1 ? size * 0.34 : size * 0.44 }}>{config.mark}</span>;
  }
  return <img src={config.logo} alt={config.name} title={config.name} width={size} height={size} className="brand-logo" style={{ borderRadius: size * 0.25 }} onError={() => setBad(true)} draggable={false} />;
}
