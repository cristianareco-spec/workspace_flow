/**
 * Boletim de atualização em um único arquivo .html, sem internet: o que mudou no sistema, tela por tela,
 * com a foto de antes e a de agora e uma prova curta só nos pontos novos.
 *
 * Segurança: todo texto passa por `esc`; a página proíbe qualquer acesso à rede; os endereços do sistema
 * aparecem só como texto. Sem JavaScript (PDF, impressão) o boletim inteiro aparece em sequência, sem a prova.
 */
import { esc } from './manualHtml';
import { NOME_MUD, perguntas, resumoBoletim, vazio, type BolTela, type Boletim, type Mudanca } from './boletim';
import type { Fotos } from './manualSistema';
import type { MapaItem } from './types';

export type MetaBol = { nome: string; autor?: string; recado?: string };
const dia = (em: number) => new Date(em).toLocaleDateString('pt-BR');
const texto = (t: string) => esc(t).replace(/\n/g, '<br>');
const caminho = (u: string) => { try { const x = new URL(u); return x.host + x.pathname + (x.hash.startsWith('#/') ? x.hash : ''); } catch { return ''; } };
/** Cor por função: verde = novo, âmbar = mudou, vermelho = saiu. Sempre com a etiqueta escrita ao lado. */
export const COR_MUD = (m: Mudanca['tipo']) => (m === 'novo' ? 'novo' : m === 'saiu' ? 'saiu' : 'mudou');
const ESTADO: Record<BolTela['estado'], string> = { nova: 'Tela nova', mudou: 'Mudou', saiu: 'Saiu do sistema' };
const caixa = (i: MapaItem) => `left:${(i.x * 100).toFixed(2)}%;top:${(i.y * 100).toFixed(2)}%;width:${(i.w * 100).toFixed(2)}%;height:${(i.h * 100).toFixed(2)}%`;

function figura(lado: 'antes' | 'agora', t: BolTela, fotos: Fotos, quando: number): string {
  const m = lado === 'antes' ? t.antes : t.depois;
  if (!m) return '';
  const src = fotos[m.foto];
  const marcas = t.mudancas.map((x, k) => {
    const i = lado === 'antes' ? x.antes : x.item;
    if (!i || (lado === 'antes' && x.tipo === 'regra')) return '';
    return `<span class="mk mk-${COR_MUD(x.tipo)}${i.w > 0.45 ? ' larga' : ''}" data-m="${k + 1}" style="${caixa(i)}"><b>${k + 1}</b></span>`;
  }).join('');
  return `<figure class="${lado}"><figcaption><b>${lado === 'antes' ? 'Antes' : 'Agora'}</b> ${dia(quando)}</figcaption><div class="fig-in">${src ? `<img src="${esc(src)}" alt="${lado === 'antes' ? 'Tela antes da atualização' : 'Tela depois da atualização'}: ${esc(t.title)}">${marcas}` : '<p class="sem-foto">Foto não disponível.</p>'}</div></figure>`;
}
function telaHtml(t: BolTela, b: Boletim, fotos: Fotos): string {
  const lista = t.mudancas.map((m, k) => `<li class="mu mu-${COR_MUD(m.tipo)}" data-m="${k + 1}"><span class="n">${k + 1}</span><div><div class="mu-h"><span class="tg tg-${COR_MUD(m.tipo)}">${NOME_MUD[m.tipo]}</span><b>${m.de ? `<s>${esc(m.de)}</s> → ` : ''}${esc(m.nome)}</b></div><p>${texto(m.texto)}</p></div></li>`).join('');
  const n = t.depois?.itens.length ?? t.antes?.itens.length ?? 0;
  return `<article class="tela tela-${t.estado}" id="t-${esc(t.id)}" data-tela="${esc(t.id)}">
<header class="hd"><div class="hd-l"><span class="tg tg-${t.estado === 'nova' ? 'novo' : t.estado === 'saiu' ? 'saiu' : 'mudou'}">${ESTADO[t.estado]}</span><h2>${esc(t.title)}</h2></div><p class="end">${esc(caminho(t.url))}</p></header>
${t.estado === 'nova' ? `<p class="lead">Esta tela não existia. Ela tem ${n} ${n === 1 ? 'elemento' : 'elementos'}; o passo a passo completo está no manual.</p>` : ''}${t.estado === 'saiu' ? '<p class="lead">Esta tela não existe mais no sistema. Quem usava precisa saber para onde foi o trabalho que era feito aqui.</p>' : ''}
<div class="figs${t.antes && t.depois ? '' : ' uma'}">${figura('antes', t, fotos, b.de)}${figura('agora', t, fotos, t.depois?.em ?? b.para)}</div>
${lista ? `<ol class="mus">${lista}</ol>` : ''}${t.dados ? '<p class="obs">A lista desta tela mostrava outros registros nos dois dias. Isso é normal e não entrou no boletim.</p>' : ''}
</article>`;
}

const CSS = `
:root{--bg:#F6F6F4;--sf:#fff;--tx:#1A1B1F;--t2:#555A66;--t3:#8A8F9B;--bd:#E3E4E8;--ac:#3A5BD9;--acb:#EAF0FF;--novo:#177A4C;--novob:#E4F5EC;--mudou:#9A5B00;--mudoub:#FFF1D6;--saiu:#B3261E;--saiub:#FCE8E6}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--tx);font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}
button{font:inherit;color:inherit;cursor:pointer}
.barra{position:sticky;top:0;z-index:6;background:var(--sf);border-bottom:1px solid var(--bd);display:flex;align-items:center;gap:8px;padding:10px 32px;overflow-x:auto}
.barra b{flex:none;font-size:14px;margin-right:8px}
.barra a{flex:none;font-size:13px;color:var(--t2);text-decoration:none;padding:6px 12px;border-radius:999px;border:1px solid var(--bd);white-space:nowrap}
.barra a:hover{border-color:var(--ac);color:var(--ac)}
.barra .ir-prova{margin-left:auto;background:var(--ac);border-color:var(--ac);color:#fff;font-weight:600}
main{max-width:1240px;margin:0 auto;padding:48px 32px 96px}
.capa{margin-bottom:56px}
.sobre{font-size:13px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--ac);margin:0 0 8px}
.capa h1{font-size:40px;line-height:1.1;letter-spacing:-.025em;margin:0 0 8px}
.capa .quando{color:var(--t2);margin:0 0 24px}
.recado{background:var(--sf);border:1px solid var(--bd);border-left:4px solid var(--ac);border-radius:12px;padding:16px 20px;margin:0 0 24px;max-width:760px}
.recado small{display:block;font-size:12px;font-weight:600;color:var(--t3);margin-bottom:4px}
.nums{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:0 0 16px}
.num{background:var(--sf);border:1px solid var(--bd);border-radius:12px;padding:16px}
.num b{display:block;font-size:32px;line-height:1;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.num span{display:block;font-size:13px;color:var(--t2);margin-top:8px}
.num.z b{color:var(--t3)}
.res{color:var(--t2);margin:0;max-width:760px}
.tela{margin:0 0 72px;scroll-margin-top:72px}
.hd{margin-bottom:16px}.hd-l{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.hd h2{font-size:28px;line-height:1.2;letter-spacing:-.02em;margin:0}
.end{margin:4px 0 0;color:var(--t3);font-size:13px;word-break:break-all}
.lead{color:var(--t2);max-width:760px;margin:0 0 16px}
.tg{display:inline-block;font-size:12px;font-weight:700;padding:3px 10px;border-radius:999px;white-space:nowrap}
.tg-novo{background:var(--novob);color:var(--novo)}.tg-mudou{background:var(--mudoub);color:var(--mudou)}.tg-saiu{background:var(--saiub);color:var(--saiu)}
.figs{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:0 0 24px}.figs.uma{grid-template-columns:minmax(0,760px)}
figure{margin:0;min-width:0}
figcaption{font-size:13px;color:var(--t3);margin-bottom:8px}figcaption b{color:var(--tx);font-size:14px;margin-right:6px}
.fig-in{position:relative;border:1px solid var(--bd);border-radius:12px;overflow:hidden;background:#fff;line-height:0}
.js .fig-in{max-height:560px;overflow:auto}
.fig-in img{width:100%;height:auto;display:block}
.antes .fig-in img{filter:saturate(.55)}
.tela-saiu .fig-in img{filter:grayscale(1);opacity:.75}
.sem-foto{line-height:1.5;padding:40px 16px;text-align:center;color:var(--t3);margin:0}
.mk{position:absolute;border:2px solid;border-radius:6px;min-width:12px;min-height:12px;pointer-events:none}
.mk b{position:absolute;left:-8px;top:-19px;min-width:22px;height:22px;padding:0 5px;border-radius:11px;color:#fff;font:700 12px/22px system-ui,sans-serif;text-align:center;box-shadow:0 0 0 2px #fff}
.mk-novo{border-color:var(--novo);background:rgba(23,122,76,.14)}.mk-novo b{background:var(--novo)}
.mk-mudou{border-color:#C77700;background:rgba(199,119,0,.14)}.mk-mudou b{background:#C77700}
.mk-saiu{border-color:var(--saiu);border-style:dashed;background:rgba(179,38,30,.10)}.mk-saiu b{background:var(--saiu)}
.mk.on{box-shadow:0 0 0 4px rgba(58,91,217,.35)}
.mus{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(360px,1fr));gap:12px}
.mu{display:flex;gap:12px;padding:16px;border:1px solid var(--bd);border-radius:12px;background:var(--sf);break-inside:avoid}
.js .mu{cursor:pointer}.mu.on{border-color:var(--ac);box-shadow:0 0 0 3px var(--acb)}
.n{flex:none;width:26px;height:26px;border-radius:13px;color:#fff;font:700 12px/26px system-ui,sans-serif;text-align:center}
.mu-novo .n{background:var(--novo)}.mu-mudou .n{background:#C77700}.mu-saiu .n{background:var(--saiu)}
.mu-h{display:flex;flex-wrap:wrap;align-items:center;gap:8px}.mu-h b{font-size:16px}.mu-h s{color:var(--t3);font-weight:500}
.mu p{margin:6px 0 0;color:var(--t2);font-size:15px}
.obs{font-size:13px;color:var(--t3);margin:12px 0 0}
.nada{background:var(--sf);border:1px solid var(--bd);border-radius:12px;padding:32px;text-align:center;color:var(--t2)}
#prova{display:none}
.js #prova{display:block;background:var(--sf);border:1px solid var(--bd);border-radius:16px;padding:32px;text-align:center;scroll-margin-top:72px}
#prova h2{font-size:24px;margin:0 0 8px;letter-spacing:-.02em}#prova p{color:var(--t2);margin:0 auto 20px;max-width:560px}
.bt{height:44px;padding:0 24px;border-radius:10px;border:1px solid var(--ac);background:var(--ac);color:#fff;font-weight:600;font-size:15px}
.bt.g{background:var(--sf);color:var(--tx);border-color:var(--bd)}
#q{position:fixed;inset:0;z-index:20;background:var(--bg);display:none;flex-direction:column}#q.on{display:flex}body.em-prova{overflow:hidden}
.q-top{flex:none;background:var(--sf);border-bottom:1px solid var(--bd);padding:16px 32px;display:flex;align-items:center;gap:16px}
.q-prog{flex:none;font-size:13px;font-weight:600;color:var(--t3);font-variant-numeric:tabular-nums}
.q-frase{flex:1;font-size:19px;font-weight:600;line-height:1.3}
.q-msg{flex:none;font-size:14px;font-weight:600;min-width:180px;text-align:right}.q-msg.bom{color:var(--novo)}.q-msg.ruim{color:var(--saiu)}
.q-corpo{flex:1;overflow:auto;padding:24px 32px}
.q-foto{position:relative;max-width:1180px;margin:0 auto;border:1px solid var(--bd);border-radius:12px;overflow:hidden;line-height:0;background:#fff;cursor:crosshair}
.q-foto img{width:100%;display:block;user-select:none}
.q-alvo{position:absolute;border:3px solid var(--novo);border-radius:6px;background:rgba(23,122,76,.18);display:none;pointer-events:none}
.q-alvo.on{display:block}.q-alvo.dica{border-color:#C77700;background:rgba(199,119,0,.18);animation:pulso 1s infinite}
.q-x{position:absolute;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:13px;background:var(--saiu);color:#fff;font:700 15px/26px system-ui;text-align:center;pointer-events:none}
@keyframes pulso{50%{box-shadow:0 0 0 10px rgba(199,119,0,.25)}}
.q-fim{max-width:600px;margin:8vh auto 0;background:var(--sf);border:1px solid var(--bd);border-radius:16px;padding:32px;text-align:center}
.q-fim h2{font-size:26px;margin:12px 0 8px;letter-spacing:-.02em}.q-fim p{color:var(--t2);margin:0 0 20px}
.q-fim input{display:block;width:100%;height:44px;border:1px solid var(--bd);border-radius:10px;padding:0 14px;font:inherit;margin:0 0 16px;background:var(--bg);color:var(--tx)}
.q-fim .bts{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}.q-fim small{display:block;color:var(--t3);margin-top:16px}
@media (max-width:820px){main{padding:28px 16px 72px}.barra{padding:10px 16px}.figs{grid-template-columns:1fr}.capa h1{font-size:30px}.mus{grid-template-columns:1fr}.q-top{flex-wrap:wrap;padding:12px 16px}.q-corpo{padding:12px}}
@media print{.barra,#prova,#q .q-top,.no-print{display:none!important}body{background:#fff;font-size:11pt}main{max-width:none;padding:0}.tela{page-break-before:always;margin:0}.fig-in{max-height:none!important;overflow:visible!important}.mu,figure{break-inside:avoid}
body.so-fim main{display:none}body.so-fim #q{position:static;display:block}}
`;
const JS = `(function(){var d=document;d.documentElement.classList.add('js');
function foca(tela,m,rolar){[].forEach.call(tela.querySelectorAll('.on'),function(x){x.classList.remove('on')});[].forEach.call(tela.querySelectorAll('[data-m="'+m+'"]'),function(x){x.classList.add('on');if(rolar&&x.classList.contains('mk')){var c=x.parentNode;c.scrollTop=Math.max(0,x.offsetTop-c.clientHeight/2)}})}
[].forEach.call(d.querySelectorAll('.tela'),function(t){var ja={};[].forEach.call(t.querySelectorAll('.mk'),function(x){var c=x.parentNode,k=c.parentNode.className;if(ja[k])return;ja[k]=1;var img=c.querySelector('img');function vai(){c.scrollTop=Math.max(0,x.offsetTop-90)}if(img&&!img.complete)img.addEventListener('load',vai);else vai()})});
d.addEventListener('click',function(e){var mu=e.target.closest?e.target.closest('.mu'):null;if(mu)foca(mu.closest('.tela'),mu.getAttribute('data-m'),true)});
var el=d.getElementById('dados');if(!el)return;var D=JSON.parse(el.textContent),P=D.perguntas,q=d.getElementById('q'),i=0,erros=0,primeira=0,noPasso=0,trava=false;
var frase=q.querySelector('.q-frase'),prog=q.querySelector('.q-prog'),msg=q.querySelector('.q-msg'),corpo=q.querySelector('.q-corpo');
function alvo(p){var its=D.telas[p.tela]||[];for(var k=0;k<its.length;k++)if(its[k].i===p.alvo)return its[k];return null}
function mostra(){var p=P[i];noPasso=0;trava=false;prog.textContent=(i+1)+' de '+P.length;frase.textContent=p.frase;msg.textContent='';msg.className='q-msg';
var src=d.querySelector('#t-'+p.tela+' .agora img');corpo.textContent='';var f=d.createElement('div');f.className='q-foto';var im=d.createElement('img');im.alt='';im.draggable=false;if(src)im.src=src.src;f.appendChild(im);
var a=alvo(p),bx=d.createElement('div');bx.className='q-alvo';if(a){bx.style.left=a.x*100+'%';bx.style.top=a.y*100+'%';bx.style.width=a.w*100+'%';bx.style.height=a.h*100+'%'}f.appendChild(bx);corpo.appendChild(f);corpo.scrollTop=0;
f.addEventListener('click',function(e){if(trava||!a)return;var r=f.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height,fx=8/r.width,fy=8/r.height;
if(x>=a.x-fx&&x<=a.x+a.w+fx&&y>=a.y-fy&&y<=a.y+a.h+fy){trava=true;if(!noPasso)primeira++;bx.className='q-alvo on';msg.textContent='Isso!';msg.className='q-msg bom';setTimeout(prox,800)}
else{erros++;noPasso++;var xx=d.createElement('span');xx.className='q-x';xx.textContent='×';xx.style.left=x*100+'%';xx.style.top=y*100+'%';f.appendChild(xx);setTimeout(function(){xx.remove()},900);
if(noPasso>=2){bx.className='q-alvo on dica';msg.textContent='Fica aqui. Clique nele.';bx.scrollIntoView({block:'center'})}else msg.textContent='Não é aí. Tente de novo.';msg.className='q-msg ruim'}})}
function prox(){i++;if(i<P.length)mostra();else fim()}
function fim(){var ok=primeira>=Math.ceil(P.length*.8);q.querySelector('.q-top').style.display='none';corpo.textContent='';var c=d.createElement('div');c.className='q-fim';
var tg=d.createElement('span');tg.className='tg '+(ok?'tg-novo':'tg-mudou');tg.textContent=ok?'Aprovado':'Refaça a prova';var h=d.createElement('h2');h.textContent=primeira+' de '+P.length+' de primeira';
var p=d.createElement('p');p.textContent=(erros?erros+(erros===1?' clique errado':' cliques errados')+'. ':'Nenhum clique errado. ')+(ok?'Você já sabe onde está o que mudou.':'Releia o boletim e tente outra vez.');
var inp=d.createElement('input');inp.placeholder='Seu nome';inp.setAttribute('aria-label','Seu nome');var bs=d.createElement('div');bs.className='bts no-print';
function bt(t,cl,f){var b=d.createElement('button');b.type='button';b.className=cl;b.textContent=t;b.addEventListener('click',f);bs.appendChild(b)}
bt('Imprimir comprovante','bt',function(){d.body.classList.add('so-fim');print();d.body.classList.remove('so-fim')});bt('Refazer','bt g',comeca);bt('Voltar ao boletim','bt g',function(){abre(false)});
var s=d.createElement('small');s.textContent=D.nome+' · boletim de '+D.dia+' · prova feita em '+new Date().toLocaleString('pt-BR');
c.appendChild(tg);c.appendChild(h);c.appendChild(p);c.appendChild(inp);c.appendChild(bs);c.appendChild(s);corpo.appendChild(c)}
function abre(v){q.classList.toggle('on',v);d.body.classList.toggle('em-prova',v)}
function comeca(){i=0;erros=0;primeira=0;q.querySelector('.q-top').style.display='';abre(true);mostra()}
d.getElementById('comecar').addEventListener('click',comeca);q.querySelector('.q-sair').addEventListener('click',function(){abre(false)});})();`;

/** O boletim em um único arquivo .html. */
export function htmlBoletim(b: Boletim, meta: MetaBol, fotos: Fotos): string {
  const ps = perguntas(b);
  const t = b.total;
  const nums: [number, string][] = [[t.telasMudaram, t.telasMudaram === 1 ? 'tela mudou' : 'telas mudaram'], [t.telasNovas, t.telasNovas === 1 ? 'tela nova' : 'telas novas'], [t.novo, t.novo === 1 ? 'elemento novo' : 'elementos novos'], [t.renomeado + t.movido + t.regra, 'com nome, lugar ou regra diferente'], [t.saiu + t.telasSairam, t.saiu + t.telasSairam === 1 ? 'saiu' : 'saíram']];
  const dados = { nome: meta.nome, dia: dia(b.para), perguntas: ps, telas: Object.fromEntries(b.telas.filter((x) => ps.some((p) => p.tela === x.id)).map((x) => [x.id, (x.depois?.itens ?? []).filter((i) => ps.some((p) => p.tela === x.id && p.alvo === i.id)).map((i) => ({ i: i.id, x: i.x, y: i.y, w: i.w, h: i.h }))])) };
  const json = JSON.stringify(dados).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').replace(/\u2028|\u2029/g, ' ');
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<meta name="generator" content="Trama">
<title>${esc(meta.nome)} · O que mudou</title>
<style>${CSS}</style>
</head>
<body>
${vazio(b) ? '' : `<nav class="barra" aria-label="Telas que mudaram"><b>${esc(meta.nome)}</b>${b.telas.map((x) => `<a href="#t-${esc(x.id)}">${esc(x.title)}</a>`).join('')}${ps.length ? '<a class="ir-prova" href="#prova">Fazer a prova</a>' : ''}</nav>`}
<main>
<section class="capa"><p class="sobre">Boletim de atualização</p><h1>O que mudou no ${esc(meta.nome)}</h1>
<p class="quando">Comparação entre o sistema em ${dia(b.de)} e em ${dia(b.para)}${meta.autor ? ` · preparado por ${esc(meta.autor)}` : ''}</p>
${meta.recado?.trim() ? `<div class="recado"><small>Recado de quem preparou</small>${texto(meta.recado.trim())}</div>` : ''}
${vazio(b) ? '<div class="nada"><b>Nenhuma mudança.</b><br>As telas levantadas estão iguais nos dois dias.</div>' : `<div class="nums">${nums.map(([n, l]) => `<div class="num${n ? '' : ' z'}"><b>${n}</b><span>${l}</span></div>`).join('')}</div>
<p class="res">${esc(resumoBoletim(b))}${b.iguais ? ` ${b.iguais} ${b.iguais === 1 ? 'tela continua igual e ficou' : 'telas continuam iguais e ficaram'} de fora.` : ''}</p>`}</section>
${b.telas.map((x) => telaHtml(x, b, fotos)).join('\n')}
${ps.length ? `<section id="prova"><h2>Prova rápida</h2><p>${ps.length} ${ps.length === 1 ? 'pergunta' : 'perguntas'}, só sobre o que mudou. Você vê a tela nova e clica no lugar certo. Leva uns 2 minutos.</p><button type="button" class="bt" id="comecar">Começar a prova</button></section>
<div id="q" role="dialog" aria-label="Prova rápida"><div class="q-top"><span class="q-prog"></span><span class="q-frase" role="status"></span><span class="q-msg" role="status"></span><button type="button" class="bt g q-sair">Sair</button></div><div class="q-corpo"></div></div>
<script type="application/json" id="dados">${json}</script>` : ''}
</main>
<script>${JS}</script>
</body>
</html>
`;
}
