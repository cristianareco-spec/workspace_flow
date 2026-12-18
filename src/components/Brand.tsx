/** Logo da marca (arquivo em public/brand/logo.svg). Se o arquivo faltar, mostra a letra da marca. */
import { useState } from 'react';
import { config } from '../config';

export function BrandLogo({ size = 32 }: { size?: number }) {
  const [bad, setBad] = useState(false);
  if (bad || !config.logo) {
    return <span title={config.name} className="brand-mark" style={{ width: size, height: size, fontSize: config.mark.length > 1 ? size * 0.34 : size * 0.44 }}>{config.mark}</span>;
  }
  return <img src={config.logo} alt={config.name} title={config.name} width={size} height={size} className="brand-logo" style={{ borderRadius: size * 0.25 }} onError={() => setBad(true)} draggable={false} />;
}
