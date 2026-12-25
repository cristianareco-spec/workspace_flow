/**
 * Modo desenvolvedor: transforma o projeto lido da pasta (telas, rotas, APIs, tabelas) num modelo
 * do quadro, no mesmo formato da IA. Cada tela guarda o arquivo real e a pasta, para abrir no editor.
 */
import type { ProjectScan } from '../platform';
import type { Template } from '../screens/canvas/templates';

type El = Record<string, unknown>;

/** "/pedidos/[id]" ou "/pedidos/:id" casa com "/pedidos/42". */
function routeMatch(pattern: string, path: string) {
  const a = pattern.split('/').filter(Boolean), b = path.split('/').filter(Boolean);
  if (a.length !== b.length) return false;
  return a.every((p, i) => /^(\[.*\]|:.+)$/.test(p) || p === b[i]);
}

export function projectTemplate(p: Omit<ProjectScan, 'scripts'> & { scripts?: unknown[] }): Template {
  const els: El[] = [];
  const links: El[] = [];
  const mobile = p.mobile;
  const cw = mobile ? 300 : 560, ch = mobile ? 500 : 420, cols = mobile ? 5 : 3;
  const screens = [...p.screens].sort((a, b) => (a.route === '/' ? -1 : b.route === '/' ? 1 : a.route.split('/').length - b.route.split('/').length || a.route.localeCompare(b.route)));
  const ref = new Map<string, string>();
  els.push({
    tipo: 'nota', ref: 'info', x: 0, y: -280, largura: 420, altura: 200, rotulo: 'PROJETO', cor: 'roxo',
    texto: `${p.name}\n${p.frameworkLabel} · ${p.files} arquivos\n${p.screens.length} telas · ${p.apis.length} APIs · ${p.tables.length} tabelas\n\nPasta: ${p.root}${p.scripts?.length ? `\nComandos: ${p.scripts.slice(0, 5).map((s) => (typeof s === 'string' ? s : (s as { nome: string }).nome)).join(', ')}` : ''}`,
  });
  screens.forEach((s, i) => {
    const r = 's' + i;
    ref.set(s.route, r);
    els.push({
      tipo: 'tela_app', ref: r, titulo: `${s.title}  ${s.route}`, numero: i + 1, dispositivo: mobile ? 'celular' : 'computador',
      blocos: s.blocks, rota: s.route, arquivo: s.file, pasta: p.root, x: (i % cols) * cw, y: Math.floor(i / cols) * ch + 30,
    });
  });
  const seen = new Set<string>();
  screens.forEach((s) => {
    for (const to of s.links) {
      const target = screens.find((x) => x.route === to) ?? screens.find((x) => routeMatch(x.route, to));
      if (!target || target.route === s.route) continue;
      const k = `${s.route}>${target.route}`;
      if (seen.has(k)) continue;
      seen.add(k);
      links.push({ de: ref.get(s.route), para: ref.get(target.route), cor: 'roxo' });
    }
  });
  // Telas de detalhe ligadas à lista (mesma base de rota), quando o código não deixou um link literal.
  screens.forEach((s) => {
    const parts = s.route.split('/').filter(Boolean);
    if (parts.length < 2 || !/^(\[.*\]|:.+)$/.test(parts[parts.length - 1])) return;
    const parent = screens.find((x) => x.route === '/' + parts.slice(0, -1).join('/'));
    if (parent && !seen.has(`${parent.route}>${s.route}`)) { seen.add(`${parent.route}>${s.route}`); links.push({ de: ref.get(parent.route), para: ref.get(s.route), rotulo: 'ABRE', etiqueta: 'pilula', cor: 'rosa' }); }
  });
  const rows = Math.max(1, Math.ceil(screens.length / cols));
  let y = rows * ch + 120;
  if (p.apis.length) {
    els.push({
      tipo: 'grupo', ref: 'api', titulo: `APIs (${p.apis.length})`, icone: 'api', cor: 'rosa', x: 0, y, largura: 380,
      linhas: p.apis.slice(0, 30).map((a) => ({ nome: `${a.methods.join(' ')} ${a.route}`, detalhe: a.file.split('/').slice(-2).join('/') })),
    });
  }
  if (p.tables.length) {
    p.tables.slice(0, 12).forEach((t, i) => {
      els.push({ tipo: 'tabela', ref: 't_' + t.name, titulo: t.name, x: 460 + (i % 4) * 280, y: y + Math.floor(i / 4) * 300, campos: t.fields.slice(0, 12).map((f) => ({ nome: f.name, tipo: f.type, ...(f.key ? { chave: f.key } : {}) })) });
    });
    // relações pelo nome da chave estrangeira (userId → User)
    for (const t of p.tables) for (const f of t.fields) {
      if (f.key !== 'fk') continue;
      const base = f.name.replace(/_?id$/i, '').toLowerCase();
      const other = p.tables.find((o) => o.name.toLowerCase() === base || o.name.toLowerCase() === base + 's');
      if (other && other !== t) links.push({ de: 't_' + t.name, para: 't_' + other.name, rotulo: 'N:1' });
    }
    y += Math.ceil(Math.min(12, p.tables.length) / 4) * 300;
  }
  if (!screens.length && !p.apis.length && !p.tables.length) {
    els.push({ tipo: 'nota', x: 0, y: 0, largura: 360, altura: 140, cor: 'amarelo', rotulo: 'NADA ENCONTRADO', texto: 'Não achei telas, rotas, APIs nem tabelas nesta pasta. Escolha a pasta raiz do projeto (onde fica o package.json).' });
  }
  return { id: 'proj-' + Date.now().toString(36), cat: 'Dev e produto', name: p.name, desc: p.frameworkLabel, els, links, daPessoa: true };
}
