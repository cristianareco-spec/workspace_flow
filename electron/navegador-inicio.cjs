// A página inicial do navegador do trama e a lista de abas que o resto do app vê (0.46). Só regras, sem tela: quem desenha é browser.html,
// e quem guarda é browser.cjs. O que sai daqui para o app é o mínimo: nome, site e ícone. O endereço inteiro, que pode levar uma chave, fica no navegador.
/** Aba sem site nenhum: por cima dela o navegador mostra a página inicial. */
const INICIO = 'about:blank';
const ehInicio = (u) => !u || u === INICIO;
const ehSite = (u) => /^https?:/i.test(String(u ?? ''));
const siteDe = (u) => { try { return new URL(u).host.replace(/^www\./, ''); } catch { return ''; } };
const curto = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
/** A mesma página com outra consulta é a mesma linha na lista de visitados. */
const mesma = (u) => { try { const x = new URL(u); return x.host.replace(/^www\./, '') + x.pathname.replace(/\/$/, ''); } catch { return u; } };

/** As abas, do jeito que a tela dos espaços e o quadro mostram. A página inicial não conta como aba aberta. */
function resumo(abas, atual, icones = {}) {
  return abas.filter((a) => ehSite(a.url)).map((a) => ({ id: a.id, titulo: curto(a.title || siteDe(a.url), 120), site: siteDe(a.url), icone: a.icone || (icones[siteDe(a.url)] ?? ''), atual: a.id === atual, som: !!a.audible, abrindo: !!a.loading }));
}

/**
 * O que a página inicial mostra: os favoritos, as outras abas abertas, o que foi visitado há pouco e as abas da última vez que ainda estão
 * fechadas. Os ícones não vão aqui: a janela já tem todos, por site.
 */
function montarInicio({ favoritos = [], historico = [], ultimas = [] }, abas = [], atual = null) {
  const linha = (x) => ({ url: x.url, titulo: curto(x.title || siteDe(x.url), 80), site: siteDe(x.url) }), vistos = new Set(favoritos.map((f) => mesma(f.url))), recentes = [];
  for (const h of [...historico].sort((a, b) => b.at - a.at)) {
    const k = mesma(h.url); if (!ehSite(h.url) || vistos.has(k)) continue;
    vistos.add(k); recentes.push({ ...linha(h), em: h.at }); if (recentes.length === 8) break;
  }
  const abertas = resumo(abas, atual).filter((a) => !a.atual), jaAbertas = new Set(abas.map((a) => mesma(a.url)));
  return { favoritos: favoritos.filter((f) => ehSite(f.url)).map(linha), abertas, recentes, ultimas: ultimas.filter((u) => ehSite(u.url) && !jaAbertas.has(mesma(u.url))).map(linha) };
}

/** O que o quadro manda: os sites de cada espaço. Vem de outra janela, então só passa o que é site, no tamanho certo. */
function limpaEspacos(lista) {
  if (!Array.isArray(lista)) return [];
  return lista.slice(0, 6).map((e) => ({ id: curto(e?.id, 80), nome: curto(e?.nome, 60) || 'Espaço', sites: (Array.isArray(e?.sites) ? e.sites : []).filter((s) => ehSite(s?.url)).slice(0, 8).map((s) => ({ url: String(s.url), titulo: curto(s.titulo || siteDe(s.url), 60), site: siteDe(s.url) })) })).filter((e) => e.sites.length);
}

/** As abas para reabrir na próxima vez: só os sites, na ordem, sem repetir, até 30. */
function paraGuardar(abas) {
  const vistos = new Set(); return abas.filter((a) => ehSite(a.url) && !vistos.has(a.url) && vistos.add(a.url)).slice(0, 30).map((a) => ({ url: a.url, title: curto(a.title, 200) }));
}

/** Por que a página não abriu, em palavras de gente. O número é o do Chromium. `volta`: abre sozinha quando a internet voltar. */
function porQueNaoAbriu(codigo, url) {
  const c = Math.abs(Number(codigo) || 0), site = siteDe(url);
  if (c === 105 || c === 137) return { titulo: 'Este endereço não existe', texto: `Confira se ${site || 'ele'} está escrito certo.` };
  if (c === 106 || c === 21) return { titulo: 'Sem internet', texto: 'Confira a sua conexão. A página abre sozinha quando ela voltar.', volta: true };
  if (c >= 200 && c < 300) return { titulo: 'A conexão com este site não é segura', texto: `O certificado de ${site || 'este site'} tem um problema. O trama não abre, para proteger os seus dados.` };
  if ([7, 15, 100, 101, 102, 109, 118, 130, 324].includes(c)) return { titulo: 'O site não respondeu', texto: 'Ele pode estar fora do ar. Tente de novo daqui a pouco.' };
  return { titulo: 'Não deu para abrir este site', texto: 'Tente de novo, ou confira o endereço.' };
}

/* ---------- ícones dos sites, guardados para abrir sem internet ---------- */
const MAX_ICONES = 120, MAX_ICONE = 32 * 1024;
/** Muitos servidores mandam o ícone sem dizer que é imagem: o começo do arquivo diz. */
const peloComeco = (b) => (b[0] === 0x89 && b[1] === 0x50 ? 'image/png' : b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0 ? 'image/x-icon' : b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : b.subarray(0, 4).toString('latin1') === 'GIF8' ? 'image/gif' : b.subarray(8, 12).toString('latin1') === 'WEBP' ? 'image/webp' : '');
/** O ícone vira um texto pequeno, guardado por site. Grande demais, ou que não é imagem, fica de fora: a tela mostra a letra do site. */
const iconeEmTexto = (tipo, bytes) => { const b = Buffer.from(bytes), dito = String(tipo || '').split(';')[0].trim().toLowerCase(), t = /^image\/[\w.+-]+$/.test(dito) ? dito : peloComeco(b); return t && b.length > 0 && b.length <= MAX_ICONE ? `data:${t};base64,${b.toString('base64')}` : ''; };
/** Guarda o ícone de um site, e tira o mais antigo quando passa do limite. Devolve `true` quando mudou. */
function guardaIcone(icones, site, dado) {
  if (!site || !/^data:image\//.test(dado || '') || dado.length > MAX_ICONE * 1.4 || icones[site] === dado) return false;
  delete icones[site]; icones[site] = dado; const k = Object.keys(icones); if (k.length > MAX_ICONES) for (const x of k.slice(0, k.length - MAX_ICONES)) delete icones[x];
  return true;
}

module.exports = { INICIO, MAX_ICONE, MAX_ICONES, ehInicio, ehSite, guardaIcone, iconeEmTexto, limpaEspacos, mesma, montarInicio, paraGuardar, porQueNaoAbriu, resumo, siteDe };
