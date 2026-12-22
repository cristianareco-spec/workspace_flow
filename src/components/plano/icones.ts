/** Ícones de plano, cobrança e recursos. Grade 24, traço 1.5 (igual a components/icons.ts) e um ponto coral cada.
 *  t = traços; p = o ponto [cx, cy, r]. Os mesmos desenhos estão em public/plano/icones/*.svg. */
export const ICONES_PLANO = {
  cadeado: { t: '<rect x="4.5" y="10.5" width="15" height="10.5" rx="3.2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>', p: [12, 15.75, 2] },
  'cadeado-aberto': { t: '<rect x="2.5" y="10.5" width="13.5" height="10.5" rx="3.2"/><path d="M6 10.5V6.6a3.8 3.8 0 0 1 7.4-1.2"/>', p: [20.2, 19, 2] },
  chave: { t: '<circle cx="8" cy="15.5" r="5"/><path d="m11.6 12 8.4-8.4M16.5 7l3 3"/>', p: [8, 15.5, 1.7] },
  semente: { t: '<path d="M3.5 13.5h17M12 13.5V8.8"/><path d="M12 8.8c0-3 2-5.3 5.8-5.3 0 3.6-2.2 5.3-5.8 5.3z"/>', p: [12, 18.4, 2.2] },
  trama: { t: '<path d="M8 3v10M8 18.5V21M16.5 3v2.5M16.5 10.5V13M3 8h2.5M10.5 8H21M3 16h10"/>', p: [17, 16.5, 2.2] },
  teia: { t: '<path d="M12 2.8v18.4M4 7.4l16 9.2M20 7.4 4 16.6"/><path d="m12 6.6 4.7 2.7v5.4L12 17.4l-4.7-2.7V9.3z"/>', p: [12, 12, 2.2] },
  cartao: { t: '<rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M2.5 10h19M6.5 15h4"/>', p: [17, 14.7, 1.8] },
  pix: { t: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><path d="M20.5 13.5v1M13.5 20.5h1"/>', p: [17.2, 17.2, 2.2] },
  recibo: { t: '<path d="M5.5 3h13v18l-3.25-2L12 21l-3.25-2-3.25 2z"/><path d="M9 8h6M9 12h2.5"/>', p: [15, 13.5, 1.7] },
  renovar: { t: '<path d="M20.5 12a8.5 8.5 0 1 1-2.5-6"/><path d="M20.5 3v4.5H16"/>', p: [12, 12, 2.2] },
  teste: { t: '<path d="M6.5 3h11M6.5 21h11M8 3v3.5C8 9 12 10 12 12s-4 3-4 5.5V21M16 3v3.5C16 9 12 10 12 12s4 3 4 5.5V21"/>', p: [12, 18, 1.7] },
  limite: { t: '<path d="M4.2 18a9 9 0 1 1 15.6 0"/><path d="m12 13.5 3.8-5"/>', p: [12, 14, 2.1] },
  espacos: { t: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M7 13h5M7 16.2h3"/>', p: [16.7, 15, 1.9] },
  novelo: { t: '<circle cx="11" cy="10.5" r="7.8"/><path d="M5.6 5.2c5 .8 9.5 5 10.7 11M3.3 11c4.2.2 7.2 2.8 8 7.2M11 2.7c4 1.5 6.5 4 7.7 7.8M11 18.3c2 2.4 4 2.7 6 2.4"/>', p: [20, 20.2, 1.9] },
  cena3d: { t: '<path d="m12 2.8 8.2 4.6v9.2L12 21.2l-8.2-4.6V7.4z"/><path d="M3.8 7.4 12 12l8.2-4.6M12 12v9.2"/>', p: [12, 12, 2.1] },
  pipes: { t: '<rect x="3" y="4" width="4.8" height="16" rx="1.8"/><rect x="9.6" y="4" width="4.8" height="11" rx="1.8"/><rect x="16.2" y="4" width="4.8" height="7" rx="1.8"/>', p: [18.6, 17.5, 2] },
  automacao: { t: '<circle cx="5" cy="6" r="2.2"/><path d="M7.2 6H10a3 3 0 0 1 3 3v6a3 3 0 0 0 3 3h.8"/><path d="M16.5 6h4M18.5 4v4"/>', p: [19, 18, 2.2] },
  dev: { t: '<path d="m7.5 6.5-5 5.5 5 5.5M16.5 6.5l5 5.5-5 5.5M13 6l-1.3 7"/>', p: [11, 17, 1.8] },
  empresa: { t: '<path d="M4.5 21V6l8-3v18M12.5 9h7v12M2.5 21h19M8 8.5v1M8 13v1"/>', p: [16, 14, 1.8] },
  rede: { t: '<path d="m12 2.8 8 3v5.7c0 4.7-3.2 8-8 9.7-4.8-1.7-8-5-8-9.7V5.8z"/><path d="M8 11.5a5.6 5.6 0 0 1 8 0"/>', p: [12, 14.5, 1.9] },
  auditoria: { t: '<path d="M10 5.5h10.5M10 12h10.5M10 18.5h6"/><circle cx="5" cy="5.5" r="1.7"/><circle cx="5" cy="12" r="1.7"/>', p: [5, 18.5, 2] },
  exportar: { t: '<path d="M12 13V3.5M8 7l4-3.5L16 7M4.5 13.5V17a3.5 3.5 0 0 0 3.5 3.5h8a3.5 3.5 0 0 0 3.5-3.5v-3.5"/>', p: [12, 16.5, 1.7] },
  suporte: { t: '<path d="M3.5 7A3.5 3.5 0 0 1 7 3.5h10A3.5 3.5 0 0 1 20.5 7v6a3.5 3.5 0 0 1-3.5 3.5h-5.5L7 20.5v-4A3.5 3.5 0 0 1 3.5 13z"/><path d="M8 8.5h8"/>', p: [15, 12.2, 1.7] },
  'em-breve': { t: '<circle cx="12" cy="12" r="9"/><path d="M12 6.5V12l3.5 2.3"/>', p: [12, 12, 1.8] },
} as const satisfies Record<string, { t: string; p: readonly [number, number, number] }>;
export type NomeIconePlano = keyof typeof ICONES_PLANO;
