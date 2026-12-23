import { useEffect, useState } from 'react';
/** De tempos em tempos uma ferramenta se mexe, uma por vez: a parede tem vida sem virar bagunça. */
export function useVez(ligado: boolean, total: number, ms = 1700) {
  const [vez, setVez] = useState({ i: -1, n: 0 });
  useEffect(() => {
    if (!ligado) return;
    let resto: number[] = [];
    const t = window.setInterval(() => {
      if (document.hidden) return;
      if (!resto.length) resto = Array.from({ length: total }, (_, i) => i).sort(() => Math.random() - 0.5);
      const i = resto.pop()!; setVez((v) => ({ i, n: v.n + 1 }));
    }, ms);
    return () => window.clearInterval(t);
  }, [ligado, total, ms]);
  return vez;
}
