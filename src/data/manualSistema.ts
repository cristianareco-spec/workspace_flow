/**
 * Manual do sistema (0.32): transforma o levantamento das telas em uma central de ajuda que funciona
 * sem internet (um único arquivo .html), em PDF e em Word.
 *
 * Segurança do arquivo exportado: todo texto passa por `esc`; a página proíbe qualquer acesso à rede;
 * os endereços do sistema aparecem só como texto (não viram link clicável). Nenhuma senha ou valor de campo
 * é levantado: o leitor guarda só nomes e posições.
 */
import { esc } from './manualHtml';
import { NOME_REGIAO, NOME_TIPO } from './mapear';
import type { Hotspot, MapaItem, MapaTela } from './types';

export type TelaManual = { id: string; title: string; url: string; mapa: MapaTela; notes?: Hotspot[] };
export type ManualSis = { nome: string; em: number; autor?: string; telas: TelaManual[] };
/** Fotos já convertidas em dados, pela chave `mapa.foto`. */
export type Fotos = Record<string, string>;

const ORDEM_REG = ['menu', 'topo', 'abas', 'formulario', 'conteudo', 'janela', 'rodape'];
const PLURAL: Record<MapaItem['tipo'], string> = { botao: 'Botões', campo: 'Campos', link: 'Links', aba: 'Abas', secao: 'Seções', indicador: 'Indicadores', filtro: 'Filtros', opcao: 'Opções' };
const ordTipos: MapaItem['tipo'][] = ['botao', 'campo', 'opcao', 'filtro', 'aba', 'link', 'indicador', 'secao'];
const dia = (em: number) => new Date(em).toLocaleDateString('pt-BR');
const texto = (t: string) => esc(t).replace(/\n/g, '<br>');
const caminho = (u: string) => { try { const x = new URL(u); return x.host + x.pathname + (x.hash.startsWith('#/') ? x.hash : ''); } catch { return ''; } };
/** Número do item dentro da tela (1, 2, 3… na ordem de leitura: de cima para baixo). */
export const numerar = (m: MapaTela) => new Map(m.itens.map((i, k) => [i.id, k + 1]));
export function grupos(m: MapaTela): { regiao: string; nome: string; itens: MapaItem[] }[] {
  const regs = [...new Set(m.itens.map((i) => i.regiao))].sort((a, b) => (ORDEM_REG.indexOf(a) + 99) % 99 - (ORDEM_REG.indexOf(b) + 99) % 99);
  return regs.map((r) => ({ regiao: r, nome: NOME_REGIAO[r] ?? 'Conteúdo', itens: m.itens.filter((i) => i.regiao === r) }));
}
export const resumoManual = (m: ManualSis) => ({ telas: m.telas.length, itens: m.telas.reduce((s, t) => s + t.mapa.itens.length, 0), revisados: m.telas.reduce((s, t) => s + t.mapa.itens.filter((i) => i.rev).length, 0) });

function telaHtml(t: TelaManual, m: ManualSis, fotos: Fotos): string {
  const num = numerar(t.mapa);
  const nomeDe = new Map(m.telas.map((x) => [x.id, x.title]));
  const tipos = ordTipos.filter((tp) => t.mapa.itens.some((i) => i.tipo === tp));
  const foto = fotos[t.mapa.foto];
  const marcas = t.mapa.itens.map((i) => `<button type="button" class="mk${i.w > 0.45 ? ' larga' : ''}" data-i="${esc(i.id)}" data-t="${i.tipo}" style="left:${(i.x * 100).toFixed(2)}%;top:${(i.y * 100).toFixed(2)}%;width:${(i.w * 100).toFixed(2)}%;height:${(i.h * 100).toFixed(2)}%" title="${esc(i.nome)}"><b>${num.get(i.id)}</b></button>`).join('');
  const lista = grupos(t.mapa).map((g) => `<section class="grp"><h3>${esc(g.nome)} <small>${g.itens.length}</small></h3><ol class="its">${g.itens.map((i) => `<li class="it" id="${esc(t.id)}-${esc(i.id)}" data-i="${esc(i.id)}" data-t="${i.tipo}"><span class="n">${num.get(i.id)}</span><div><div class="it-h"><b>${esc(i.nome)}</b><span class="tp tp-${i.tipo}">${NOME_TIPO[i.tipo]}</span>${i.obrigatorio ? '<span class="tp ob">Obrigatório</span>' : ''}</div><p>${texto(i.texto)}</p>${i.leva && nomeDe.has(i.leva) ? `<button type="button" class="vai" data-ir="${esc(i.leva)}">Ver a tela “${esc(nomeDe.get(i.leva))}” →</button>` : ''}</div></li>`).join('')}</ol></section>`).join('');
  const notas = (t.notes ?? []).filter((n) => n.title || n.text);
  return `<article class="tela" id="t-${esc(t.id)}" data-tela="${esc(t.id)}">
<header class="hd"><h2>${esc(t.title)}</h2><p class="end">${esc(caminho(t.url))}</p>
<div class="meta"><span>${t.mapa.itens.length} elementos</span><span>Levantado em ${dia(t.mapa.em)}</span>${t.mapa.quem ? `<span class="quem">Quem usa: ${esc(t.mapa.quem)}</span>` : ''}</div>
${t.mapa.resumo ? `<p class="res">${texto(t.mapa.resumo)}</p>` : ''}</header>
${t.mapa.passos ? `<section class="pas"><h3>Passo a passo</h3><ol>${t.mapa.passos.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => `<li>${esc(l.replace(/^\d+[.)]\s*/, ''))}</li>`).join('')}</ol></section>` : ''}
${foto ? `<figure class="foto"><div class="foto-in"><img src="${foto}" alt="Tela ${esc(t.title)}">${marcas}</div><figcaption>Os números da imagem são os mesmos da lista abaixo.${t.mapa.cortada ? ' A tela é mais comprida do que a imagem: o fim dela não aparece.' : ''}</figcaption></figure>` : ''}
<div class="filtros" role="group" aria-label="Mostrar"><button type="button" class="fl on" data-f="">Tudo (${t.mapa.itens.length})</button>${tipos.map((tp) => `<button type="button" class="fl" data-f="${tp}">${PLURAL[tp]} (${t.mapa.itens.filter((i) => i.tipo === tp).length})</button>`).join('')}</div>
${lista}
${notas.length ? `<section class="grp inst"><h3>Explicações do instrutor <small>${notas.length}</small></h3><ol class="its">${notas.map((n, k) => `<li class="it"><span class="n">${k + 1}</span><div><div class="it-h"><b>${esc(n.title)}</b></div><p>${texto(n.text)}</p></div></li>`).join('')}</ol></section>` : ''}
</article>`;
}

const CSS = `
:root{--bg:#FAFAFA;--sf:#fff;--tx:#0A0A0A;--t2:#52525B;--t3:#71717A;--bd:#E7E7E9;--ac:#D93A17;--acb:#FFF3F0}
[data-tema=escuro]{--bg:#111318;--sf:#1A1D24;--tx:#ECEEF2;--t2:#B3B8C4;--t3:#7C8290;--bd:#2A2E38;--ac:#FF7A5C;--acb:#3F2727}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--tx);font:15px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}
button{font:inherit;color:inherit;cursor:pointer}
.lado{position:fixed;inset:0 auto 0 0;width:290px;background:var(--sf);border-right:1px solid var(--bd);display:flex;flex-direction:column}
.lado-h{padding:18px 16px 10px}.lado-h b{display:block;font-size:17px;line-height:1.25}.lado-h span{font-size:12px;color:var(--t3)}
#busca{margin:0 16px 10px;height:38px;border:1px solid var(--bd);border-radius:9px;padding:0 12px;background:var(--bg);color:var(--tx);font:inherit;font-size:14px}
.nav{flex:1;overflow:auto;padding:0 8px 12px}
.nav button{display:flex;width:100%;align-items:center;gap:8px;text-align:left;border:0;background:transparent;padding:9px 10px;border-radius:8px;font-size:14px}
.nav button:hover{background:var(--bg)}.nav button.on{background:var(--acb);color:var(--ac);font-weight:600}
.nav button span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.nav button small{color:var(--t3);font-size:11.5px}
.lado-f{padding:10px 16px;border-top:1px solid var(--bd);display:flex;gap:8px}
.lado-f button{flex:1;height:34px;border:1px solid var(--bd);border-radius:8px;background:var(--sf);font-size:13px}
main{margin-left:290px;padding:34px 44px 90px;max-width:1180px}
.capa h1{font-size:32px;letter-spacing:-.02em;margin:0 0 6px;line-height:1.15}.capa>p{color:var(--t2);margin:0 0 22px;max-width:680px}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:14px}
.cd{border:1px solid var(--bd);border-radius:12px;background:var(--sf);padding:0;overflow:hidden;text-align:left}
.cd:hover{border-color:var(--ac)}.cd img{display:block;width:100%;height:130px;object-fit:cover;object-position:top;border-bottom:1px solid var(--bd)}
.cd div{padding:10px 12px}.cd b{display:block;font-size:14.5px}.cd small{color:var(--t3)}
.hd h2{font-size:28px;letter-spacing:-.02em;margin:0;line-height:1.2}.end{margin:4px 0 10px;color:var(--t3);font-size:12.5px;word-break:break-all}
.meta{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}.meta span{font-size:12.5px;padding:4px 10px;border-radius:999px;background:var(--sf);border:1px solid var(--bd);color:var(--t2)}
.meta .quem{background:var(--acb);border-color:transparent;color:var(--ac);font-weight:600}
.res{color:var(--t2);max-width:760px;margin:0 0 14px}
.pas{background:var(--sf);border:1px solid var(--bd);border-radius:12px;padding:14px 18px;margin:0 0 18px}.pas h3{margin:0 0 6px;font-size:15px}.pas ol{margin:0;padding-left:20px}.pas li{margin:4px 0}
.foto{margin:0 0 18px}.foto-in{position:relative;border:1px solid var(--bd);border-radius:12px;overflow:hidden;background:#fff;line-height:0}
.foto img{width:100%;height:auto;display:block}
.foto figcaption{font-size:12.5px;color:var(--t3);margin-top:6px}
.mk{position:absolute;border:1.5px solid transparent;border-radius:5px;background:transparent;padding:0;min-width:10px;min-height:10px}
.mk b{position:absolute;left:calc(100% + 2px);top:50%;margin-top:-9.5px;min-width:19px;height:19px;padding:0 4px;border-radius:10px;background:#D93A17;color:#fff;font:700 11px/19px system-ui,sans-serif;text-align:center;box-shadow:0 0 0 1.5px #fff}
.mk.larga b{left:-9px;top:-9px;margin-top:0}
.mk:hover,.mk.on{border-color:#F26B21;background:rgba(242,107,33,.16);z-index:3}.mk:hover b,.mk.on b{background:#F26B21;transform:scale(1.25)}
.mk.fora{display:none}
.filtros{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 14px;position:sticky;top:0;background:var(--bg);padding:8px 0;z-index:4}
.fl{height:32px;padding:0 12px;border-radius:999px;border:1px solid var(--bd);background:var(--sf);font-size:13px}
.fl.on{background:var(--ac);border-color:var(--ac);color:#fff}[data-tema=escuro] .fl.on{color:#0A0A0A}
.grp{margin:0 0 20px}.grp h3{font-size:13px;text-transform:uppercase;letter-spacing:.06em;color:var(--t3);margin:0 0 8px}.grp h3 small{font-weight:400}
.its{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.it{display:flex;gap:12px;padding:12px 14px;border:1px solid var(--bd);border-radius:11px;background:var(--sf);scroll-margin-top:70px}
.it.on{border-color:#F26B21;box-shadow:0 0 0 3px rgba(242,107,33,.18)}.it.fora{display:none}
.n{flex:none;width:26px;height:26px;border-radius:13px;background:var(--acb);color:var(--ac);font:700 12px/26px system-ui,sans-serif;text-align:center}
.it-h{display:flex;flex-wrap:wrap;align-items:center;gap:8px}.it-h b{font-size:15px}
.tp{font-size:11px;font-weight:600;padding:2px 8px;border-radius:999px;background:var(--bg);color:var(--t2);border:1px solid var(--bd)}.tp.ob{color:#B4530A;border-color:#F0C9A6;background:#FFF4E8}
.it p{margin:4px 0 0;color:var(--t2)}
.vai{margin-top:8px;border:0;background:transparent;color:var(--ac);font-weight:600;font-size:13.5px;padding:0}
.achados .it{cursor:pointer}.achados small{color:var(--t3)}
.js .tela,.js .capa,.js .achados{display:none}.js .on-pg{display:block!important}
.tela+.tela{margin-top:60px}
#topo-m{display:none}
@media (max-width:860px){.lado{position:static;width:auto;border-right:0;border-bottom:1px solid var(--bd);max-height:46vh}main{margin-left:0;padding:22px 16px 70px}}
@media print{.lado,.filtros,.vai,.no-print{display:none!important}main{margin:0;padding:0;max-width:none}body{background:#fff;font-size:11.5pt}
.js .tela,.js .capa,.tela,.capa{display:block!important}.js .achados{display:none!important}.tela{page-break-before:always}.it,.foto{break-inside:avoid}.it.fora,.mk.fora{display:flex}.cards{display:none}.mk.fora{display:block}}
`;
const JS = `(function(){var d=document,R=d.documentElement;R.classList.add('js');
var telas=[].slice.call(d.querySelectorAll('.tela')),capa=d.querySelector('.capa'),ach=d.querySelector('.achados'),nav=d.querySelector('.nav'),busca=d.getElementById('busca');
function mostra(id){[capa,ach].concat(telas).forEach(function(x){x.classList.remove('on-pg')});var t=id&&d.getElementById('t-'+id);(t||capa).classList.add('on-pg');
[].forEach.call(nav.children,function(b){b.classList.toggle('on',b.getAttribute('data-ir')===(t?id:''))});scrollTo(0,0);try{history.replaceState(null,'',t?'#'+id:'#')}catch(e){}}
function foca(tela,i){var li=tela.querySelector('.it[data-i="'+i+'"]'),mk=tela.querySelector('.mk[data-i="'+i+'"]');[].forEach.call(tela.querySelectorAll('.on'),function(x){if(x.classList.contains('it')||x.classList.contains('mk'))x.classList.remove('on')});if(li)li.classList.add('on');if(mk)mk.classList.add('on');return{li:li,mk:mk}}
d.addEventListener('click',function(e){var el=e.target.closest?e.target.closest('[data-ir],.mk,.it,.fl,#tema,#impr'):null;if(!el)return;
if(el.id==='tema'){var esc=R.getAttribute('data-tema')==='escuro';R.setAttribute('data-tema',esc?'claro':'escuro');return}
if(el.id==='impr'){print();return}
if(el.hasAttribute('data-ir')){var alvo=el.getAttribute('data-ir'),it=el.getAttribute('data-item');busca.value='';mostra(alvo);if(it){var t=d.getElementById('t-'+alvo),f=foca(t,it);if(f.li)f.li.scrollIntoView({block:'center'})}return}
var tela=el.closest('.tela');if(!tela)return;
if(el.classList.contains('fl')){var f=el.getAttribute('data-f');[].forEach.call(tela.querySelectorAll('.fl'),function(b){b.classList.toggle('on',b===el)});[].forEach.call(tela.querySelectorAll('.it[data-t],.mk'),function(x){x.classList.toggle('fora',!!f&&x.getAttribute('data-t')!==f)});[].forEach.call(tela.querySelectorAll('.grp'),function(g){if(!g.classList.contains('inst'))g.style.display=g.querySelector('.it:not(.fora)')?'':'none'});return}
if(el.classList.contains('mk')){var r=foca(tela,el.getAttribute('data-i'));if(r.li)r.li.scrollIntoView({block:'center'});return}
if(el.classList.contains('it')&&el.getAttribute('data-i')){var r2=foca(tela,el.getAttribute('data-i'));if(r2.mk&&!e.target.closest('.vai'))r2.mk.scrollIntoView({block:'center'})}});
var IDX=JSON.parse(d.getElementById('idx').textContent);function sem(s){return s.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase()}
busca.addEventListener('input',function(){var q=sem(busca.value.trim());if(q.length<2){if(ach.classList.contains('on-pg'))mostra('');return}
var r=IDX.filter(function(x){return sem(x.n+' '+x.x).indexOf(q)>=0}).slice(0,80);[capa].concat(telas).forEach(function(x){x.classList.remove('on-pg')});ach.classList.add('on-pg');
var ol=ach.querySelector('ol');ol.textContent='';ach.querySelector('h2').textContent=r.length?r.length+(r.length===1?' resultado':' resultados'):'Nada encontrado';
r.forEach(function(x){var li=d.createElement('li');li.className='it';li.setAttribute('data-ir',x.t);li.setAttribute('data-item',x.i);var dv=d.createElement('div'),b=d.createElement('b'),s=d.createElement('small'),p=d.createElement('p');b.textContent=x.n;s.textContent='  '+x.tn;p.textContent=x.x;dv.appendChild(b);dv.appendChild(s);dv.appendChild(p);li.appendChild(dv);ol.appendChild(li)})});
mostra((location.hash||'').slice(1));})();`;

/** A central de ajuda em um único arquivo .html, sem internet. */
export function htmlManual(m: ManualSis, fotos: Fotos): string {
  const r = resumoManual(m);
  const idx = m.telas.flatMap((t) => t.mapa.itens.map((i) => ({ t: t.id, tn: t.title, i: i.id, n: i.nome, x: i.texto })));
  const json = JSON.stringify(idx).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').replace(/\u2028|\u2029/g, ' ');
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<meta name="generator" content="trama">
<title>${esc(m.nome)} · Manual</title>
<style>${CSS}</style>
</head>
<body>
<aside class="lado"><div class="lado-h"><b>${esc(m.nome)}</b><span>Manual · ${r.telas} ${r.telas === 1 ? 'tela' : 'telas'} · ${r.itens} elementos</span></div>
<input id="busca" type="search" placeholder="Buscar no manual" aria-label="Buscar no manual">
<nav class="nav"><button type="button" data-ir=""><span>Visão geral</span></button>${m.telas.map((t) => `<button type="button" data-ir="${esc(t.id)}"><span>${esc(t.title)}</span><small>${t.mapa.itens.length}</small></button>`).join('')}</nav>
<div class="lado-f"><button type="button" id="tema">Claro / escuro</button><button type="button" id="impr">Imprimir</button></div></aside>
<main>
<section class="capa"><h1>${esc(m.nome)}</h1><p>Manual completo do sistema, feito a partir das telas reais em ${dia(m.em)}${m.autor ? `, por ${esc(m.autor)}` : ''}. Escolha uma tela ao lado ou busque pelo nome de um botão ou campo. Funciona sem internet.</p>
<div class="cards">${m.telas.map((t) => `<button type="button" class="cd" data-ir="${esc(t.id)}">${fotos[t.mapa.foto] ? `<img src="${fotos[t.mapa.foto]}" alt="">` : ''}<div><b>${esc(t.title)}</b><small>${t.mapa.itens.length} elementos${t.mapa.quem ? ` · ${esc(t.mapa.quem)}` : ''}</small></div></button>`).join('')}</div></section>
<section class="achados"><h2></h2><ol class="its"></ol></section>
${m.telas.map((t) => telaHtml(t, m, fotos)).join('\n')}
</main>
<script type="application/json" id="idx">${json}</script>
<script>${JS}</script>
</body>
</html>
`;
}

/* ---------- Word: um .doc que o Word abre direto (página + imagens no mesmo arquivo) ---------- */
const b64 = (s: string) => { const by = new TextEncoder().encode(s); let o = ''; for (let i = 0; i < by.length; i += 0x8000) o += String.fromCharCode(...by.subarray(i, i + 0x8000)); return btoa(o); };
const quebra = (s: string) => s.replace(/(.{76})/g, '$1\r\n');
/** `fotos` aqui são as imagens já com os números desenhados (ver anotarFoto na tela). */
export function docManual(m: ManualSis, fotos: Fotos): string {
  const lim = '----=_Trama_Manual_' + m.em.toString(36);
  const partes: string[] = [];
  const corpo = m.telas.map((t, k) => {
    const num = numerar(t.mapa); const f = fotos[t.mapa.foto]; const mt = f && /^data:(image\/(?:png|jpeg));base64,(.+)$/.exec(f);
    const nomeImg = `tela${k + 1}.${mt?.[1] === 'image/png' ? 'png' : 'jpg'}`;
    if (mt) partes.push(`--${lim}\r\nContent-Location: file:///C:/manual/${nomeImg}\r\nContent-Transfer-Encoding: base64\r\nContent-Type: ${mt[1]}\r\n\r\n${quebra(mt[2])}\r\n`);
    const larg = 620, alt = Math.round((t.mapa.fh / Math.max(1, t.mapa.fw)) * larg);
    return `<h1 style="page-break-before:${k ? 'always' : 'auto'}">${k + 1}. ${esc(t.title)}</h1>
<p style="color:#666;font-size:9pt">${esc(caminho(t.url))} · ${t.mapa.itens.length} elementos · levantado em ${dia(t.mapa.em)}</p>
${t.mapa.quem ? `<p><b>Quem usa:</b> ${esc(t.mapa.quem)}</p>` : ''}${t.mapa.resumo ? `<p>${texto(t.mapa.resumo)}</p>` : ''}
${t.mapa.passos ? `<h2>Passo a passo</h2><ol>${t.mapa.passos.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => `<li>${esc(l.replace(/^\d+[.)]\s*/, ''))}</li>`).join('')}</ol>` : ''}
${mt ? `<p><img src="${nomeImg}" width="${larg}" height="${alt}" alt="Tela ${esc(t.title)}"></p>` : ''}
${grupos(t.mapa).map((g) => `<h2>${esc(g.nome)}</h2><table border="1" cellspacing="0" cellpadding="5" style="border-collapse:collapse;width:100%;font-size:10pt"><tr style="background:#EEF1F8"><th width="6%">Nº</th><th width="26%">Elemento</th><th width="12%">Tipo</th><th>O que faz</th></tr>${g.itens.map((i) => `<tr><td align="center"><b>${num.get(i.id)}</b></td><td><b>${esc(i.nome)}</b></td><td>${NOME_TIPO[i.tipo]}${i.obrigatorio ? ' (obrigatório)' : ''}</td><td>${texto(i.texto)}</td></tr>`).join('')}</table>`).join('')}
${(t.notes ?? []).filter((n) => n.title || n.text).length ? `<h2>Explicações do instrutor</h2><ol>${(t.notes ?? []).filter((n) => n.title || n.text).map((n) => `<li><b>${esc(n.title)}</b>: ${texto(n.text)}</li>`).join('')}</ol>` : ''}`;
  }).join('\n');
  const r = resumoManual(m);
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${esc(m.nome)}</title><style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt}h1{font-size:20pt;color:#1F3A8A}h2{font-size:13pt;color:#333;margin-top:14pt}@page{margin:2cm}</style></head><body>
<p style="font-size:30pt;font-weight:bold;margin-top:120pt">${esc(m.nome)}</p><p style="font-size:14pt;color:#555">Manual do sistema</p><p style="color:#777">${r.telas} ${r.telas === 1 ? 'tela' : 'telas'} · ${r.itens} elementos · ${dia(m.em)}${m.autor ? ` · ${esc(m.autor)}` : ''}</p>
<h2>Telas deste manual</h2><ol>${m.telas.map((t) => `<li>${esc(t.title)} (${t.mapa.itens.length} elementos)</li>`).join('')}</ol>
${corpo}</body></html>`;
  return `MIME-Version: 1.0\r\nContent-Type: multipart/related; boundary="${lim}"; type="text/html"\r\n\r\n--${lim}\r\nContent-Location: file:///C:/manual/manual.htm\r\nContent-Transfer-Encoding: base64\r\nContent-Type: text/html; charset="utf-8"\r\n\r\n${quebra(b64(html))}\r\n${partes.join('')}--${lim}--\r\n`;
}
