/**
 * Conteúdo de exemplo (empresa, pessoas e materiais inventados).
 * Só é carregado quando config.demo é verdadeiro (VITE_DEMO diferente de "false").
 */
import type { Activity, Board, PhaseData, Person, Space, TramaEdge, TramaNode } from '../data/types';

const PHASES = ['Descoberta', 'Kickoff', 'Configuração', 'Validação', 'Treinamento', 'Go-live', 'Hypercare'];

export const SEED_PEOPLE: Record<string, Person> = {
  LP: { name: 'Larissa Prado' },
  DM: { name: 'Diego Martins' },
  RO: { name: 'Renata Okada' },
  PS: { name: 'Paulo Sá' },
  BT: { name: 'Bianca Teles' },
};
export const SEED_ME = 'LP';

export const SEED_SPACES: Space[] = [
  { id: 'metalurgica-ribeira', name: 'Metalúrgica Ribeira', kind: 'Implantação', phase: 'Treinamento', health: 'Atenção', pct: 62, owner: 'LP', meta: 'GO-LIVE 20 JAN', sub: 'Fase Treinamento', thumb: [2, 3, 4, 3, 6, 2, 1], current: 4 },
  { id: 'hospital-sao-lucas', name: 'Hospital São Lucas do Vale', kind: 'Implantação', phase: 'Configuração', health: 'No prazo', pct: 34, owner: 'DM', meta: 'GO-LIVE 3 MAR', sub: 'Fase Configuração', thumb: [3, 2, 5, 1, 1, 1, 1], current: 2 },
  { id: 'usina-boa-vista', name: 'Usina Boa Vista', kind: 'Implantação', phase: 'Hypercare', health: 'No prazo', pct: 91, owner: 'RO', meta: 'HYPERCARE', sub: 'Fase Hypercare', thumb: [2, 2, 4, 3, 4, 2, 3], current: 6 },
  { id: 'fluxo-do-executor', name: 'Fluxo do executor', kind: 'Trilha', owner: 'LP', meta: '14 CONCLUÍRAM', sub: '9 etapas', thumb: Array(9).fill(1) },
  { id: 'tipos-de-nota', name: 'Tipos de Nota e Centros de Trabalho', kind: 'Trilha', owner: 'DM', meta: 'RASCUNHO', sub: '3 etapas', draft: true, thumb: Array(3).fill(1) },
  { id: 'onboarding-analista', name: 'Onboarding interno: novo analista de implantação', kind: 'Trilha', owner: 'RO', meta: 'INTERNO', sub: '12 etapas', thumb: Array(12).fill(1) },
];

export const SEED_ACTIVITY: Activity[] = [
  { who: 'RO', label: 'Renata', what: 'anexou', obj: 'Manual do executor v4.pdf', where: 'METALÚRGICA RIBEIRA', when: 'HÁ 12 MIN' },
  { who: 'claude', label: 'Claude', what: 'montou rascunho com', obj: '3 etapas', where: 'TIPOS DE NOTA', when: 'HÁ 40 MIN' },
  { who: 'PS', label: 'Paulo', what: 'marcou', obj: 'Escalas', where: 'PRÉ-REQUISITOS DO GO-LIVE', when: 'HÁ 1 H' },
  { who: 'DM', label: 'Diego', what: 'concluiu', obj: 'Importar centros de trabalho', where: 'SÃO LUCAS DO VALE', when: 'HÁ 2 H' },
  { who: 'BT', label: 'Bianca', what: 'comentou em', obj: 'Realizar medição', where: 'METALÚRGICA RIBEIRA', when: 'HÁ 3 H' },
  { who: 'LP', label: 'Larissa', what: 'escreveu a nota', obj: 'Reunião com Valdir', where: 'METALÚRGICA RIBEIRA', when: 'HÁ 5 H' },
  { who: 'RO', label: 'Renata', what: 'moveu para Hypercare', obj: 'Usina Boa Vista', where: 'USINA BOA VISTA', when: 'ONTEM' },
  { who: '3', label: '3 executores', what: 'concluíram', obj: 'Fluxo do executor', where: 'TRILHA', when: 'ONTEM' },
];

/* ---------- Canvas da Metalúrgica Ribeira ---------- */

const phaseX: Record<string, number> = {
  Descoberta: -4400, Kickoff: -3300, 'Configuração': -2200, 'Validação': -1100, Treinamento: 0, 'Go-live': 1096, Hypercare: 2176,
};
const phaseInfo: Record<string, Pick<PhaseData, 'state' | 'label' | 'health'>> = {
  Descoberta: { state: 'done', label: 'CONCLUÍDA' },
  Kickoff: { state: 'done', label: 'CONCLUÍDA' },
  'Configuração': { state: 'done', label: 'CONCLUÍDA' },
  'Validação': { state: 'done', label: 'CONCLUÍDA' },
  Treinamento: { state: 'active', health: 'Atenção', label: 'FASE 05 · ATENÇÃO · 2 PENDÊNCIAS' },
  'Go-live': { state: 'next', label: '20 JAN' },
  Hypercare: { state: 'next', label: '30 DIAS' },
};

const pid = (p: string) => 'ph-' + p.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]+/g, '-');

const phases: TramaNode[] = PHASES.map((p) => ({
  id: pid(p),
  type: 'phase',
  position: { x: phaseX[p], y: 0 },
  data: { title: p, ...phaseInfo[p], w: p === 'Treinamento' ? 1016 : p === 'Validação' ? 1020 : 1000, h: 880 },
  style: { width: p === 'Treinamento' ? 1016 : p === 'Validação' ? 1020 : 1000, height: 880 },
  dragHandle: '.phase-hd',
  selectable: false,
  zIndex: -1,
}));

const T = pid('Treinamento');
const step = (id: string, parent: string, x: number, y: number, data: Record<string, unknown>): TramaNode => ({
  id, type: 'step', parentId: parent, position: { x, y }, data,
});

const treinamento: TramaNode[] = [
  { id: 'img-checklist', type: 'image', parentId: T, position: { x: 32, y: 52 }, data: { title: 'tela-checklist-app.png' } },
  { id: 'note-valdir', type: 'note', parentId: T, position: { x: 352, y: 52 }, data: { label: 'NOTA DE REUNIÃO', text: 'Valdir (supervisor) quer motivo obrigatório na pausa. Ver com TI se dá para parametrizar antes do simulado.' } },
  step('s01', T, 32, 220, { n: '01', title: 'Acessar o app do executor', owner: 'DM', minutes: 5, status: 'ok', trail: 'Sem verificação',
    attachments: [{ kind: 'image', title: 'Tela de login do app', meta: 'PNG' }] }),
  step('s02', T, 352, 220, { n: '02', title: 'Iniciar ordem de serviço', owner: 'LP', minutes: 6, status: 'ok', trail: '1 pergunta',
    attachments: [{ kind: 'doc', title: 'Manual do executor v4.pdf', meta: 'PÁG. 6–9', ref: 'doc-manual' }, { kind: 'media', title: 'Simulado executores 23/09', meta: '08:10–12:40', ref: 'media-simulado' }] }),
  step('s03', T, 672, 60, { n: '03', title: 'Pausar com observação', owner: 'RO', minutes: 3, status: 'pending', trail: 'Aguarda TI',
    attachments: [{ kind: 'note', title: 'Nota de reunião · Valdir', meta: 'MOTIVO OBRIGATÓRIO', ref: 'note-valdir' }] }),
  { id: 'dec-pausar', type: 'decision', parentId: T, position: { x: 672, y: 229 }, data: { title: 'Precisa pausar a execução?' } },
  step('s04', T, 672, 400, { n: '04', title: 'Preencher checklist', owner: 'LP', minutes: 8, status: 'review', trail: '1 pergunta · 3 opções',
    attachments: [
      { kind: 'checklist', title: 'Pré-requisitos do go-live', meta: '4 DE 7', ref: 'chk-golive' },
      { kind: 'image', title: 'tela-checklist-app.png', meta: 'PRINT', ref: 'img-checklist' },
      { kind: 'doc', title: 'Manual do executor v4.pdf', meta: 'PÁG. 12–14', ref: 'doc-manual' },
    ] }),
  step('s05', T, 352, 400, { n: '05', title: 'Realizar medição', owner: 'PS', minutes: 12, status: 'review', trail: '1 pergunta',
    attachments: [{ kind: 'doc', title: 'Manual do executor v4.pdf', meta: 'PÁG. 15–19', ref: 'doc-manual' }, { kind: 'media', title: 'Simulado executores 23/09', meta: '14:20–31:05', ref: 'media-simulado' }] }),
  step('s06', T, 32, 400, { n: '06', title: 'Encerrar ordem de serviço', owner: 'BT', minutes: 4, status: 'pending', trail: 'Sem verificação',
    attachments: [{ kind: 'doc', title: 'Manual do executor v4.pdf', meta: 'PÁG. 20', ref: 'doc-manual' }] }),
  { id: 'ms-simulado', type: 'milestone', parentId: T, position: { x: 72, y: 580 }, data: { title: 'Simulado aprovado', date: '12 JAN' } },
  { id: 'media-simulado', type: 'media', parentId: T, position: { x: 32, y: 640 }, data: { title: 'Gravação — Simulado executores 23/09', minutes: 52, clip: '12:40–31:05' } },
  { id: 'doc-manual', type: 'doc', parentId: T, position: { x: 352, y: 580 }, data: { title: 'Manual do executor v4.pdf', pages: 38, linked: '4–19', notes: [
    { who: 'RO', page: 12, when: 'HÁ 12 MIN', text: 'Destacar a regra do Não se aplica na trilha. É o erro mais comum no simulado.' },
    { who: 'LP', page: 14, when: 'ONTEM', text: 'O mínimo de 10 caracteres vale para todos os Tipos de Nota? Confirmar com TI.' },
  ] } },
  { id: 'chk-golive', type: 'checklist', parentId: T, position: { x: 672, y: 580 }, data: { title: 'Pré-requisitos do go-live', items: [
    { t: 'Usuários criados', done: true }, { t: 'Equipamentos importados', done: true }, { t: 'Centros de trabalho', done: true }, { t: 'Escalas', done: true },
    { t: 'Tipos de Nota revisados', done: false }, { t: 'Certificado do app nos tablets', done: false }, { t: 'Simulado com 6 executores', done: false },
  ] } },
];

const done = (n: string, title: string, owner: string, minutes: number) => ({ n, title, owner, minutes, status: 'ok', attachments: [], trail: 'Sem verificação' });
const others: TramaNode[] = [
  step('desc-01', pid('Descoberta'), 32, 220, done('01', 'Mapear processos de manutenção', 'LP', 40)),
  step('desc-02', pid('Descoberta'), 352, 220, done('02', 'Levantar centros de trabalho', 'DM', 25)),
  step('kick-01', pid('Kickoff'), 32, 220, done('01', 'Reunião de kickoff com a diretoria', 'LP', 60)),
  step('kick-02', pid('Kickoff'), 352, 220, done('02', 'Aprovar cronograma de implantação', 'RO', 20)),
  step('conf-01', pid('Configuração'), 32, 220, done('01', 'Cadastrar Tipos de Nota', 'DM', 30)),
  step('conf-02', pid('Configuração'), 352, 220, done('02', 'Importar equipamentos', 'PS', 45)),
  step('conf-03', pid('Configuração'), 672, 220, done('03', 'Configurar escalas', 'BT', 20)),
  step('val-01', pid('Validação'), 32, 220, done('01', 'Revisar usuários e perfis', 'RO', 15)),
  step('val-02', pid('Validação'), 352, 220, done('02', 'Testar ordens em homologação', 'LP', 35)),
  step('val-06', pid('Validação'), 770, 600, done('06', 'Validar cadastro de equipamentos', 'PS', 20)),
  step('gl-01', pid('Go-live'), 34, 660, { ...done('01', 'Virada da base de produção', 'DM', 90), status: 'pending' }),
  step('hc-01', pid('Hypercare'), 32, 220, { ...done('01', 'Acompanhamento diário · 30 dias', 'RO', 15), status: 'pending' }),
];

const e = (id: string, source: string, sh: string, target: string, th: string, label?: string): TramaEdge => ({
  id, source, target, sourceHandle: sh, targetHandle: th, type: 'flow', data: label ? { label } : {},
});
const edges: TramaEdge[] = [
  e('e-01-02', 's01', 'r', 's02', 'l'),
  e('e-02-dec', 's02', 'r', 'dec-pausar', 'l'),
  e('e-dec-03', 'dec-pausar', 't', 's03', 'b', 'SIM'),
  { ...e('e-03-02', 's03', 'l', 's02', 't', 'VOLTA'), data: { label: 'VOLTA', via: -30 } },
  e('e-dec-04', 'dec-pausar', 'b', 's04', 't', 'NÃO'),
  e('e-04-05', 's04', 'l', 's05', 'r'),
  e('e-05-06', 's05', 'l', 's06', 'r'),
  e('e-06-ms', 's06', 'b', 'ms-simulado', 't'),
  { id: 'a-doc-05', source: 'doc-manual', target: 's05', sourceHandle: 't', targetHandle: 'b', type: 'flow', data: { attach: true } },
  { id: 'a-chk-04', source: 'chk-golive', target: 's04', sourceHandle: 't', targetHandle: 'b', type: 'flow', data: { attach: true } },
  e('e-desc', 'desc-01', 'r', 'desc-02', 'l'),
  e('e-kick', 'kick-01', 'r', 'kick-02', 'l'),
  e('e-conf-1', 'conf-01', 'r', 'conf-02', 'l'),
  e('e-conf-2', 'conf-02', 'r', 'conf-03', 'l'),
  e('e-val', 'val-01', 'r', 'val-02', 'l'),
];

export const SEED_BOARDS: Record<string, Board> = {
  'metalurgica-ribeira': {
    nodes: [...phases, ...treinamento, ...others],
    edges,
    viewport: { x: 300, y: 76, zoom: 0.86 },
    presence: [{ who: 'RO', x: 560, y: 520 }],
  },
};
