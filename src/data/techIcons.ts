/**
 * Ícones das formas (arquitetura de software, sistemas, negócios e imóveis).
 * Traço 24×24, como os ícones do app. O nome é o que a IA usa no campo "icone".
 */
export type TechIcon = { label: string; group: string; svg: string };

export const TECH_ICONS: Record<string, TechIcon> = {
  // Software e sistemas
  usuario: { label: 'Pessoa / usuário', group: 'Sistemas', svg: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>' },
  usuarios: { label: 'Equipe / grupo', group: 'Sistemas', svg: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.8"/><path d="M15.5 14.2A5.5 5.5 0 0 1 21.5 19"/>' },
  navegador: { label: 'Site / navegador', group: 'Sistemas', svg: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M6.5 6.5h.01M9 6.5h.01"/>' },
  celular: { label: 'App de celular', group: 'Sistemas', svg: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/>' },
  desktop: { label: 'Computador', group: 'Sistemas', svg: '<rect x="2.5" y="4" width="19" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/>' },
  servidor: { label: 'Servidor', group: 'Sistemas', svg: '<rect x="3" y="3.5" width="18" height="7" rx="1.5"/><rect x="3" y="13.5" width="18" height="7" rx="1.5"/><path d="M7 7h.01M7 17h.01M11 7h6M11 17h6"/>' },
  api: { label: 'API / gateway', group: 'Sistemas', svg: '<path d="M8 6 3 12l5 6M16 6l5 6-5 6M14 4l-4 16"/>' },
  banco: { label: 'Banco de dados', group: 'Sistemas', svg: '<ellipse cx="12" cy="5.5" rx="8" ry="2.8"/><path d="M4 5.5v13c0 1.5 3.6 2.8 8 2.8s8-1.3 8-2.8v-13M4 12c0 1.5 3.6 2.8 8 2.8s8-1.3 8-2.8"/>' },
  cache: { label: 'Cache', group: 'Sistemas', svg: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>' },
  fila: { label: 'Fila / mensagens', group: 'Sistemas', svg: '<rect x="2.5" y="7" width="5" height="10" rx="1"/><rect x="9.5" y="7" width="5" height="10" rx="1"/><rect x="16.5" y="7" width="5" height="10" rx="1"/>' },
  evento: { label: 'Evento / gatilho', group: 'Sistemas', svg: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>' },
  funcao: { label: 'Função (serverless)', group: 'Sistemas', svg: '<path d="M5 20c3 0 4-2 5-8s2-8 5-8M7 11h8"/><path d="M15 14l5 5M20 14l-5 5"/>' },
  container: { label: 'Container', group: 'Sistemas', svg: '<path d="m12 2.5 8.5 4.75v9.5L12 21.5l-8.5-4.75v-9.5z"/><path d="M3.5 7.25 12 12l8.5-4.75M12 12v9.5"/>' },
  nuvem: { label: 'Nuvem', group: 'Sistemas', svg: '<path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 9.5a4.25 4.25 0 0 1-.5 8.5z"/>' },
  armazenamento: { label: 'Arquivos / storage', group: 'Sistemas', svg: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>' },
  seguranca: { label: 'Segurança / login', group: 'Sistemas', svg: '<path d="M12 2.5 4 5.5v6c0 5 3.4 8.6 8 10 4.6-1.4 8-5 8-10v-6z"/><path d="m9 12 2 2 4-4"/>' },
  balanceador: { label: 'Balanceador', group: 'Sistemas', svg: '<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="12" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="M12 7.5v9M11 7 6 16.8M13 7l5 9.8"/>' },
  rede: { label: 'Rede / internet', group: 'Sistemas', svg: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>' },
  ia: { label: 'IA / modelo', group: 'Sistemas', svg: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3"/><rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 10h4v4h-4z"/>' },
  email: { label: 'E-mail', group: 'Sistemas', svg: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 6 8.5-6"/>' },
  pagamento: { label: 'Pagamento', group: 'Sistemas', svg: '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19M6 15h4"/>' },
  monitoramento: { label: 'Monitoramento', group: 'Sistemas', svg: '<path d="M3 12h4l2-6 4 12 2-6h6"/>' },
  codigo: { label: 'Código / serviço', group: 'Sistemas', svg: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m9 10-2 2 2 2M15 10l2 2-2 2"/>' },
  integracao: { label: 'Integração', group: 'Sistemas', svg: '<path d="M8 7h9l-3-3M16 17H7l3 3"/>' },
  // Negócios
  documento: { label: 'Documento', group: 'Negócios', svg: '<path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3v5h5M8.5 13h7M8.5 17h5"/>' },
  planilha: { label: 'Planilha / relatório', group: 'Negócios', svg: '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M3.5 9h17M3.5 14.5h17M9.5 3.5v17"/>' },
  dinheiro: { label: 'Dinheiro / custo', group: 'Negócios', svg: '<circle cx="12" cy="12" r="9"/><path d="M15 8.5c-.7-.9-1.8-1.3-3-1.3-1.7 0-3 .9-3 2.2 0 3 6 1.6 6 4.7 0 1.3-1.4 2.3-3.1 2.3-1.3 0-2.5-.5-3.2-1.5M12 5.5v13"/>' },
  alvo: { label: 'Meta / objetivo', group: 'Negócios', svg: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>' },
  grafico: { label: 'Indicador / gráfico', group: 'Negócios', svg: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>' },
  calendario: { label: 'Prazo / agenda', group: 'Negócios', svg: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>' },
  chat: { label: 'Conversa / atendimento', group: 'Negócios', svg: '<path d="M4 5h16v11H9l-5 4z"/>' },
  caminhao: { label: 'Entrega / logística', group: 'Negócios', svg: '<path d="M2.5 6h11v10h-11zM13.5 10h4l3 3v3h-7z"/><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>' },
  loja: { label: 'Loja / empresa', group: 'Negócios', svg: '<path d="M3.5 9 5 4h14l1.5 5M4 9h16v11H4zM9.5 20v-6h5v6"/>' },
  engrenagem: { label: 'Processo / automação', group: 'Negócios', svg: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>' },
  ok: { label: 'Aprovado / ok', group: 'Negócios', svg: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>' },
  alerta: { label: 'Risco / atenção', group: 'Negócios', svg: '<path d="M12 3 2 20.5h20z"/><path d="M12 10v4.5M12 17.5h.01"/>' },
  ideia: { label: 'Ideia', group: 'Negócios', svg: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>' },
  // Imóveis
  casa: { label: 'Casa', group: 'Imóveis', svg: '<path d="M3 11 12 3.5 21 11M5.5 9v11.5h13V9M10 20.5v-6h4v6"/>' },
  predio: { label: 'Prédio', group: 'Imóveis', svg: '<rect x="5" y="2.5" width="14" height="19"/><path d="M9 6.5h.01M15 6.5h.01M9 10.5h.01M15 10.5h.01M9 14.5h.01M15 14.5h.01M10.5 21.5v-3.5h3v3.5"/>' },
  cama: { label: 'Cama', group: 'Imóveis', svg: '<path d="M3 18V7M3 13h18v5M21 13a3 3 0 0 0-3-3h-8v3"/><circle cx="6.5" cy="10.5" r="1.5"/>' },
  sofa: { label: 'Sofá', group: 'Imóveis', svg: '<path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3M3 11a2 2 0 0 1 2 2v2h14v-2a2 2 0 0 1 4 0v5H1v-5a2 2 0 0 1 2-2zM5 18v2M19 18v2"/>' },
  mesa: { label: 'Mesa', group: 'Imóveis', svg: '<rect x="4" y="7" width="16" height="10" rx="1"/><path d="M2 9.5h2M2 14.5h2M20 9.5h2M20 14.5h2M9 5v2M15 5v2M9 17v2M15 17v2"/>' },
  vaso: { label: 'Vaso sanitário', group: 'Imóveis', svg: '<rect x="7" y="3" width="10" height="5" rx="1"/><path d="M8 8c0 6 1.5 11 4 11s4-5 4-11"/>' },
  chuveiro: { label: 'Chuveiro / box', group: 'Imóveis', svg: '<rect x="3.5" y="3.5" width="17" height="17"/><circle cx="12" cy="12" r="2"/><path d="M3.5 3.5l17 17"/>' },
  pia: { label: 'Pia', group: 'Imóveis', svg: '<rect x="3.5" y="6" width="17" height="12" rx="2"/><ellipse cx="12" cy="12.5" rx="5" ry="3.5"/><path d="M12 6v3"/>' },
  fogao: { label: 'Fogão', group: 'Imóveis', svg: '<rect x="3.5" y="3.5" width="17" height="17" rx="1.5"/><circle cx="8.5" cy="8.5" r="2"/><circle cx="15.5" cy="8.5" r="2"/><circle cx="8.5" cy="15.5" r="2"/><circle cx="15.5" cy="15.5" r="2"/>' },
  geladeira: { label: 'Geladeira', group: 'Imóveis', svg: '<rect x="5.5" y="2.5" width="13" height="19" rx="1.5"/><path d="M5.5 9.5h13M8.5 5.5v2M8.5 12v3"/>' },
  armario: { label: 'Armário', group: 'Imóveis', svg: '<rect x="3.5" y="4" width="17" height="16" rx="1"/><path d="M12 4v16M10 11v2M14 11v2"/>' },
  carro: { label: 'Garagem / vaga', group: 'Imóveis', svg: '<path d="M5 16V11l2-5h10l2 5v5M3 11h18M5 16h14v2H5z"/><circle cx="8" cy="13.5" r="1"/><circle cx="16" cy="13.5" r="1"/>' },
  arvore: { label: 'Jardim / árvore', group: 'Imóveis', svg: '<circle cx="12" cy="9" r="6"/><path d="M12 15v6M9 21h6"/>' },
  piscina: { label: 'Piscina', group: 'Imóveis', svg: '<path d="M2 15c2 0 2 1.5 4 1.5S8 15 10 15s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5M2 19.5c2 0 2 1.5 4 1.5s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5M8 13V5a2 2 0 0 1 4 0M16 13V5a2 2 0 0 0-4 0M8 8h8"/>' },
  escada: { label: 'Escada', group: 'Imóveis', svg: '<path d="M3 20h4v-4h4v-4h4V8h4V4h2"/>' },
  chave: { label: 'Chave / entrega', group: 'Imóveis', svg: '<circle cx="8" cy="15" r="5"/><path d="m11.5 11.5 9-9M17 6l3 3M15 8l2 2"/>' },
};

export const TECH_GROUPS = ['Sistemas', 'Negócios', 'Imóveis'] as const;
export const techIcon = (k?: string) => (k ? TECH_ICONS[k] : undefined);
