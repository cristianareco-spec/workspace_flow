/** Ícones do tramapify. dev (kit de marca v2). Grade 24, traço 2, pontas redondas. Só nas telas do plano. */
export const ICONES_DEV = {
  dev: '<polyline points="8 7 3 12 8 17"/><polyline points="16 7 21 12 16 17"/><line x1="13.5" y1="6" x2="10.5" y2="18"/>',
  chave: '<circle cx="8" cy="12" r="4"/><path d="M12 12h9M18 12v3M21 12v2"/>',
  pipes: '<path d="M4 7h6a3 3 0 0 1 3 3v4a3 3 0 0 0 3 3h4"/><circle cx="4" cy="7" r="2"/><circle cx="20" cy="17" r="2"/>',
  automacao: '<polygon points="13 2 4 14 11 14 10 22 20 10 13 10 13 2"/>',
  auditoria: '<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  rede: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  teste: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/>',
  cadeado: '<rect x="4" y="11" width="16" height="10" rx="3"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  'cadeado-aberto': '<rect x="4" y="11" width="16" height="10" rx="3"/><path d="M8 11V7a4 4 0 0 1 7.6-1.7"/>',
  recibo: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z"/><path d="M9 8h6M9 12h6"/>',
  terminal: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 9l3 3-3 3M13 15h4"/>',
  // o bicho do Debug: o mesmo do menu, com o traço deste kit
  debug: '<circle cx="12" cy="13.6" r="5.6"/><path d="M8.2 17.6c.5-4 3-7.2 7-8.5"/><path d="M9.4 8.4C9.2 6.7 8.3 5.4 6.9 4.6M14.6 8.4c.2-1.7 1.1-3 2.5-3.8"/><path d="M6.4 12.2 3.2 10.8M6.4 15.8l-3.2 1.5M17.6 12.2l3.2-1.4M17.6 15.8l3.2 1.5"/>',
  pacote: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>',
} as const;
export type NomeIconeDev = keyof typeof ICONES_DEV;
