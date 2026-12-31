// A página inicial do navegador do trama e a lista de abas que o resto do app vê (0.46). Só regras, sem tela: quem desenha é browser.html,
// e quem guarda é browser.cjs. O que sai daqui para o app é o mínimo: nome, site e ícone. O endereço inteiro, que pode levar uma chave, fica no navegador.
/** Aba sem site nenhum: por cima dela o navegador mostra a página inicial. */
const INICIO = 'about:blank';
const ehInicio = (u) => !u || u === INICIO;
const ehSite = (u) => /^https?:/i.test(String(u ?? ''));
const siteDe = (u) => { try { return new URL(u).host.replace(/^www\./, ''); } catch { return ''; } };
const curto = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
/** A mesma página, com ou sem "www." e barra no fim. A consulta conta, porque é ela que separa um vídeo do outro, e a rota de "#/pedidos" também. O "#" que só rola a página, não. */
const mesma = (u) => { try { const x = new URL(u); return x.host.replace(/^www\./, '') + x.pathname.replace(/\/$/, '') + x.search + (/^#!?\//.test(x.hash) ? x.hash : ''); } catch { return u; } };

/** Um título ou um pedaço de endereço, no jeito de comparar: sem os %20, sem espaço sobrando e em minúsculas. */
const solto = (s) => String(s ?? '').replace(/(?:%[0-9a-f]{2})+/gi, (m) => { try { return decodeURIComponent(m); } catch { return m; } }).replace(/\s+/g, ' ').trim().toLowerCase();
/**
 * O nome que a aba leva para fora do navegador. Enquanto a página não tem título, o Chromium põe o endereço no lugar dele, e há site que escreve
 * o próprio endereço no título. Com ele iriam o caminho e a consulta, que podem levar uma chave: nesses casos o nome é só o do site.
 */
function nomeDe(titulo, url, n = 120) {
  const site = siteDe(url), t = solto(titulo); if (!t) return site; if (!site) return curto(titulo, n);
  const x = new URL(url), caminho = solto(x.pathname).replace(/\/$/, ''), partes = [x.search, x.hash].map(solto).filter((p) => p.length > 1), pares = partes.flatMap((p) => p.slice(1).split(/[?&]/)).filter((p) => /=./.test(p));
  const endereco = /^[a-z][\w+.-]*:\/\/\S*$/.test(t) || t.split(site).slice(1).some((resto) => /^[/?#]\S/.test(resto)) || (caminho.length > 3 && t.includes(caminho)) || [...partes, ...pares].some((p) => t.includes(p));
  return endereco ? site : curto(titulo, n);
}

/** As abas, do jeito que a tela dos espaços e o quadro mostram. A página inicial não conta como aba aberta. */
function resumo(abas, atual, icones = {}) {
  return abas.filter((a) => ehSite(a.url)).map((a) => ({ id: a.id, titulo: nomeDe(a.title, a.url), site: siteDe(a.url), icone: a.icone || (icones[siteDe(a.url)] ?? ''), atual: a.id === atual, som: !!a.audible, abrindo: !!a.loading }));
}

/** Das abas da última vez, as que ainda estão fechadas. A página inicial conta esta lista, e é ela que volta. */
const fechadas = (ultimas, abas = []) => { const ja = new Set(abas.map((a) => mesma(a.url))); return (ultimas ?? []).filter((u) => ehSite(u?.url) && !ja.has(mesma(u.url))); };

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
  return { favoritos: favoritos.filter((f) => ehSite(f.url)).map(linha), abertas: resumo(abas, atual).filter((a) => !a.atual), recentes, ultimas: fechadas(ultimas, abas).map(linha) };
}

/** O que o quadro manda: os sites de cada espaço. Vem de outra janela, então só passa o que é site, no tamanho certo. */
function limpaEspacos(lista) {
  if (!Array.isArray(lista)) return [];
  return lista.slice(0, 6).map((e) => ({ id: curto(e?.id, 80), nome: curto(e?.nome, 60) || 'Espaço', sites: (Array.isArray(e?.sites) ? e.sites : []).filter((s) => ehSite(s?.url)).slice(0, 8).map((s) => ({ url: String(s.url), titulo: curto(s.titulo || siteDe(s.url), 60), site: siteDe(s.url) })) })).filter((e) => e.sites.length);
}

/** As abas para reabrir na próxima vez: só os sites, na ordem, sem repetir. Passou de 30, saem as mais antigas. */
function paraGuardar(abas) {
  const vistos = new Set(); return abas.filter((a) => ehSite(a.url) && !vistos.has(a.url) && vistos.add(a.url)).slice(-30).map((a) => ({ url: a.url, title: nomeDe(a.title, a.url, 200) }));
}

/** Por que a página não abriu, em palavras de gente. O número é o do Chromium. `volta`: abre sozinha quando a internet voltar. */
function porQueNaoAbriu(codigo, url) {
  const c = Math.abs(Number(codigo) || 0), site = siteDe(url);
  // o nome do site não foi achado: endereço errado, ou uma rede ligada que não chega à internet. O Chromium dá o mesmo número para os dois
  if (c === 105 || c === 137) return { titulo: 'Não achei este site', texto: 'Pode ser a internet ou o endereço. Confira os dois e tente de novo.' };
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
/** Um ícone já em texto, do tamanho certo. Há site que manda o desenho inteiro dentro do endereço do ícone: o limite é o mesmo. */
const cabe = (dado) => /^data:image\//i.test(dado || '') && dado.length <= MAX_ICONE * 1.4;
/** Guarda o ícone de um site, e tira o mais antigo quando passa do limite. Devolve `true` quando mudou. */
function guardaIcone(icones, site, dado) {
  if (!site || !cabe(dado) || icones[site] === dado) return false;
  delete icones[site]; icones[site] = dado; const k = Object.keys(icones); if (k.length > MAX_ICONES) for (const x of k.slice(0, k.length - MAX_ICONES)) delete icones[x];
  return true;
}
/** Só os ícones destes endereços. A lista de ícones é uma lista de sites visitados: "Limpar" tira dela quem não aparece mais em lugar nenhum. */
const iconesDe = (icones, urls) => { const ficam = new Set(urls.map(siteDe)); return Object.fromEntries(Object.entries(icones).filter(([site]) => ficam.has(site))); };

module.exports = { INICIO, MAX_ICONE, MAX_ICONES, cabe, ehInicio, ehSite, fechadas, guardaIcone, iconeEmTexto, iconesDe, limpaEspacos, mesma, montarInicio, nomeDe, paraGuardar, porQueNaoAbriu, resumo, siteDe };
