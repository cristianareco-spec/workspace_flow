/** Por dentro (0.43) · o que é só do Python: modelos do SQLAlchemy e do Django, e as conferências de login do FastAPI. */
const { fecha } = require('./texto.cjs');
const V = require('./valores.cjs');

const LE = /^(?:query|select|get|get_or_404|one_or_404|first_or_404|scalars?|exists|exec|get_object_or_404|get_list_or_404|join|outerjoin|joinedload|selectinload)$/, GRAVA = /^(?:insert|update|delete|bulk_insert_mappings|bulk_save_objects|merge)$/;
const DJ_GRAVA = /^(?:create|update|delete|bulk_create|bulk_update|get_or_create|update_or_create)$/;

/** Uma corrente que fala de um modelo (classe que é tabela): anota e devolve true. */
function modelo(S, d, r, p, i) {
  const { naTabela, guarda, GUARDA } = require('./usos.cjs'), s = d.arq.esq;
  // Depends(get_current_user), Security(…): a conferência vem escrita nos parâmetros
  if (/^(?:Depends|Security)$/.test(p[0].n) && p[0].args) { const n = /([\w]+)\s*(?:\(|$)/.exec(s.slice(...p[0].args).trim()); if (n && GUARDA.test(n[1])) guarda(r, d, p[0].em, 'login'); return false; }
  let x = V.raiz(S, d, p[0].n, i), k = 0;
  if (x?.k === 'mod' && p[1]) { x = V.prop(S, x, p[1].n); k = 1; }
  const nome = x?.k === 'decl' && S.doDecl.get(x.d);
  if (!nome) {
    // db.delete(cliente) e cliente.nome = "…" + commit: o modelo está no valor da variável
    const t = p[1]?.args && /^(?:delete|refresh)$/.test(p[1].n) ? /^\s*(\w+)\s*$/.exec(s.slice(...p[1].args)) : undefined;
    if (t && p[1].n === 'delete') { const m = doLocal(S, d, t[1], p[1].args[0]); if (m) naTabela(S, r, m, true, p[1].em); }
    return false;
  }
  const depois = p.slice(k + 1), dj = depois.find((t) => t.args);
  if (p[k].args) {
    // Cliente(…) só grava se for para o banco: db.add(Cliente(…)), db.add(c), c.save()
    const ja = V.chamadasEmVolta(s, Math.max(d.ini, i - 2000), i)[0];
    if (ja && /^(?:add|add_all|merge|bulk_save_objects)$/.test(ja.nome)) { naTabela(S, r, nome, true, i); return false; }
    const corpo = s.slice(d.ini, d.fim), m = /\.\s*(?:add|add_all|merge|bulk_save_objects|save)\s*\(/.exec(corpo.slice(i - d.ini)) ?? undefined;
    if (m) naTabela(S, r, nome, true, i + m.index + m[0].search(/\w/));
    return false;
  }
  if (depois[0] && /^(?:objects|query|_default_manager)$/.test(depois[0].n)) { if (dj || depois.length === 1) naTabela(S, r, nome, depois.some((t) => DJ_GRAVA.test(t.n)), p[0].em); return true; }
  // dentro de query(Cliente), select(Cliente.id), db.get(Cliente, id)
  let q = 0;
  for (let j = i - 1; j > Math.max(d.ini, i - 400); j--) {
    const c = s[j];
    if (')]}'.includes(c)) q++; else if ('([{'.includes(c)) {
      if (q) { q--; continue; }
      const m = c === '(' && /([\w]+)\s*$/.exec(s.slice(Math.max(d.ini, j - 40), j));
      if (!m) break;
      if (LE.test(m[1]) || GRAVA.test(m[1])) {
        const f = fecha(s, j), resto = f < 0 ? undefined : V.cadeia(`x${s.slice(f + 1, f + 600)}`, 0, 600);
        naTabela(S, r, nome, GRAVA.test(m[1]) || !!resto?.p.slice(1).some((t) => /^(?:delete|update)$/.test(t.n)), i);
        return true;
      }
      if (!/^(?:where|filter|filter_by|order_by|and_|or_|list|len|set|dict|options|on)$/.test(m[1])) break;
      return true;
    }
  }
  return false;
}
/** A tabela por trás de uma variável: cliente = db.query(Cliente).get(id). */
function doLocal(S, d, nome, pos) { const l = V.localEm(d, nome, pos); if (!l?.v) return undefined; for (const m of d.arq.esq.slice(...l.v).matchAll(/\b[A-Z]\w*/g)) { const x = V.raiz(S, d, m[0], l.v[0] - 1); if (x?.k === 'decl' && S.doDecl.has(x.d)) return S.doDecl.get(x.d); } return undefined; }
module.exports = { modelo };
