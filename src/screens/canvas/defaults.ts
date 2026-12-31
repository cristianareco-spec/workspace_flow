/** Dados iniciais dos cards novos (usados pelo canvas, pelos menus e pela IA). */
import { JORNADA_PADRAO, type JornadaData } from '../../data/jornada.ts';
import { desenhar } from '../../data/jornadaDesenho.ts';

/** Jornada nova, com os dados e o tamanho do próprio desenho (0.48). */
export function jornadaNova(d: JornadaData = JORNADA_PADRAO): { data: JornadaData; width: number; height: number } { const z = desenhar(d); return { data: structuredClone(d), width: z.w, height: z.h }; }

export const APP_TITLE: Record<string, string> = {
  email: 'Caixa de entrada', planilha: 'Planilha.xlsx', documento: 'Documento.docx', chat: 'Chat da equipe', kanban: 'Quadro',
  navegador: 'Navegador', codigo: 'codigo.ts', terminal: 'Terminal', painel: 'Painel',
};

export const WIDGET_DEFAULT: Record<string, Record<string, unknown>> = {
  metrica: { title: 'Alertas', value: 52, trend: '+8%', values: [12, 18, 15, 22, 30, 26, 41, 52], icon: 'alerta', color: 'rosa' },
  barras: { title: 'Vazão TCP', values: [42, 68, 55, 80, 61, 92], labels: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'], unit: 'kbps', color: 'roxo' },
  linha: { title: 'Consumo de energia', values: [3.2, 4.1, 3.8, 5.2, 4.6, 6.1, 5.4], labels: ['6h', '9h', '12h', '15h', '18h', '21h', '0h'], unit: 'kWh', trend: '-6%', color: 'verde' },
  medidor: { title: 'Clima', value: 22, min: 16, max: 30, unit: '°C', sub: 'Resfriando', icon: 'clima', color: 'azul' },
  interruptor: { title: 'Limpeza', sub: 'Robô aspirador', on: true, color: 'roxo' },
  nivel: { title: 'Iluminação', value: 64, unit: '%', color: 'amarelo' },
  status: { title: 'Serviços', items: [{ t: 'checkout-api', s: 'Alerta', v: '980 ms' }, { t: 'auth-service', s: 'OK', v: '42 ms' }, { t: 'search', s: 'Aviso', v: '310 ms' }] },
  rosca: { title: 'Chamados por tipo', items: [{ t: 'Manutenção', v: '14' }, { t: 'Barulho', v: '6' }, { t: 'Limpeza', v: '5' }, { t: 'Segurança', v: '3' }], color: 'azul' },
  anel: { title: 'Meta do mês', value: 72, max: 100, unit: '%', sub: '36 de 50 instalações', color: 'rosa' },
  ranking: { title: 'Ranking da equipe', unit: 'pts', items: [{ t: 'Ana Souza', v: '980' }, { t: 'Bruno Lima', v: '860' }, { t: 'Carla Dias', v: '720' }, { t: 'Davi Reis', v: '540' }], color: 'roxo' },
  pessoa: { title: 'Marina Costa', sub: 'Gerente de implantação', items: [{ t: 'Projetos', v: '12' }, { t: 'No prazo', v: '92%' }, { t: 'Equipe', v: '8' }], on: true, color: 'azul' },
  midia: { title: 'Treinamento de segurança — módulo 3', sub: 'Aula ao vivo · 2ª turma', unit: '03:29:11', value: 46, labels: ['Módulo 2', 'Módulo 4'], dark: true, color: 'rosa' },
  funil: { title: 'Funil de vendas', items: [{ t: 'Visitantes', v: '12000' }, { t: 'Leads', v: '600' }, { t: 'Oportunidades', v: '120' }, { t: 'Vendas', v: '30' }], color: 'roxo' },
  persona: { title: 'Marina, dona de loja', sub: '34 anos · loja de roupas no bairro', items: [{ t: 'Objetivo', v: 'Vender mais pelo Instagram sem perder tempo' }, { t: 'Dor', v: 'Não sabe o que postar nem quanto investir' }, { t: 'Canal', v: 'Instagram e WhatsApp' }, { t: 'Objeção', v: 'Acha que anúncio é caro' }], color: 'rosa' },
  calendario: { title: 'Calendário de conteúdo', sub: 'Semana tipo', labels: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex'], items: [{ t: 'Dica rápida', v: 'Seg', s: 'Instagram' }, { t: 'Newsletter', v: 'Ter', s: 'E-mail' }, { t: 'Artigo do blog', v: 'Qua', s: 'Blog' }, { t: 'Prova social', v: 'Qui', s: 'Instagram' }, { t: 'Oferta da semana', v: 'Sex', s: 'WhatsApp' }], color: 'azul' },
  agenda: { title: 'Tarefas e eventos', items: [{ t: 'Revisar proposta', v: '09:00', s: 'feito' }, { t: 'Reunião com cliente', v: '11:30', s: 'Trabalho' }, { t: 'Treino', v: '15:30', s: 'Pessoal' }, { t: 'Enviar orçamento', v: '17:00', s: 'Trabalho' }], color: 'azul' },
  operacao: { title: 'Canais de venda', sub: 'Plano do mês', unit: 'vendas', items: [{ t: 'Instagram', v: '42' }, { t: 'Google', v: '39' }, { t: 'Indicação', v: '44' }, { t: 'WhatsApp', v: '37' }, { t: 'E-mail', v: '12', s: 'Alerta' }, { t: 'Site', v: '41' }, { t: 'Eventos', v: '34' }, { t: 'Parcerias', v: '38' }, { t: 'TikTok', v: '31' }, { t: 'YouTube', v: '36' }, { t: 'LinkedIn', v: '40' }, { t: 'Loja', v: '45' }] },
  habito: { title: 'Prospecção', sub: 'Diário', value: 34, max: 90, values: [1, 1, 0, 0, 0, 0, 0], icon: 'target', color: 'verde' },
  mes: { title: 'Entregas do mês', items: [], color: 'azul' },
  dia: { title: 'Meu dia', items: [], color: 'azul' },
  cultivos: { title: 'Verduras para espaço pequeno', sub: 'Ciclo até a colheita', labels: ['alface', 'rucula', 'espinafre', 'cenoura', 'rabanete', 'cebolinha', 'tomatecereja', 'morango'], unit: 'ciclo', dark: true, color: 'verde' },
  cartaz: { title: 'Energia solar no seu negócio', sub: 'Economia de até 95% na conta de luz', items: [{ t: 'Retorno', v: '4 anos' }, { t: 'Geração', v: '1.250 kWh/mês' }, { t: 'CO₂ evitado', v: '6 t/ano' }], color: 'verde' },
};

export const WIDGET_SIZE: Record<string, { width: number; height: number }> = {
  metrica: { width: 220, height: 150 }, barras: { width: 300, height: 170 }, linha: { width: 300, height: 180 }, medidor: { width: 220, height: 210 },
  interruptor: { width: 220, height: 92 }, nivel: { width: 220, height: 110 }, status: { width: 280, height: 150 },
  rosca: { width: 320, height: 220 }, anel: { width: 220, height: 230 }, ranking: { width: 280, height: 220 }, pessoa: { width: 260, height: 200 }, cartaz: { width: 360, height: 420 }, midia: { width: 400, height: 230 }, cultivos: { width: 560, height: 420 }, funil: { width: 420, height: 340 }, persona: { width: 320, height: 330 }, calendario: { width: 620, height: 300 },
  agenda: { width: 320, height: 400 }, habito: { width: 340, height: 170 }, operacao: { width: 640, height: 520 }, mes: { width: 320, height: 380 }, dia: { width: 320, height: 400 },
};

/** Widgets novos nascem vazios: só o tipo, a cor e as escalas; os dados são da pessoa. */
export const WIDGET_EMPTY: Record<string, Record<string, unknown>> = {
  metrica: { title: '', value: 0, values: [], icon: 'alerta', color: 'rosa' },
  barras: { title: '', values: [], labels: [], color: 'roxo' },
  linha: { title: '', values: [], labels: [], color: 'verde' },
  medidor: { title: '', value: 0, min: 0, max: 100, icon: 'clima', color: 'azul' },
  interruptor: { title: '', on: false, color: 'roxo' },
  nivel: { title: '', value: 0, unit: '%', color: 'amarelo' },
  status: { title: '', items: [] },
  anel: { title: '', value: 0, max: 100, unit: '%', color: 'rosa' },
  rosca: { title: '', items: [], color: 'azul' },
  ranking: { title: '', items: [], color: 'roxo' },
  pessoa: { title: '', items: [], color: 'azul' },
  cartaz: { title: '', items: [], color: 'verde' },
  midia: { title: '', unit: '00:00', value: 0, dark: true },
  cultivos: { title: '', labels: [], unit: 'ciclo', dark: true, color: 'verde' },
  funil: { title: 'Funil', items: [] },
  persona: { title: 'Persona', items: [] },
  calendario: { title: 'Calendário', labels: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex'], items: [] },
  agenda: { title: 'Tarefas e eventos', items: [], color: 'azul' },
  operacao: { title: '', sub: 'Operação', items: [] },
  habito: { title: '', sub: 'Diário', value: 0, values: [0, 0, 0, 0, 0, 0, 0], icon: 'target', color: 'verde' },
  mes: { title: 'Calendário', items: [], color: 'azul' },
  dia: { title: 'Meu dia', items: [], color: 'azul' },
};
