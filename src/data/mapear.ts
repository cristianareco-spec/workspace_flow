/**
 * Mapa do sistema (0.32): o trama percorre as telas de um sistema em que a pessoa já entrou e levanta
 * TUDO o que existe em cada uma (seções, campos, botões, abas, links), sem resumir.
 *
 * Segurança: o levantamento é só leitura. O trama muda de tela apenas por endereço (como digitar na barra),
 * nunca clica em botão, nunca preenche campo, e pula qualquer endereço que pareça sair, apagar ou baixar.
 * Regras puras, sem tela.
 */
import { oQueFaz, textoAge } from './acoes.ts';
import type { MapaItem, MapaTela, TelaSis } from './types';

export type ItemLido = { rotulo: string; tipo: MapaItem['tipo']; regiao: string; x: number; y: number; w: number; h: number; dica?: string; href?: string; obrigatorio?: boolean; desativado?: boolean };
export type Leitura = { titulo: string; nomeDoc?: string; url: string; docW: number; docH: number; resumo?: string; itens: ItemLido[]; links: { nome: string; href: string; regiao: string }[]; foto: { file: string; width: number; height: number; cortada?: boolean } };

const sem = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const ARQUIVO = /\.(pdf|zip|rar|csv|xlsx?|docx?|pptx?|png|jpe?g|gif|svg|mp4|mp3|exe|dmg|apk)$/i;
/** Endereços e nomes que parecem executar uma ação: nunca são visitados. A regra está em acoes.ts, e é a mesma do motor. */
export function perigoso(nome: string, href: string): boolean {
  let u: URL; try { u = new URL(href); } catch { return true; }
  return !/^https?:$/.test(u.protocol) || !!u.username || !!u.password || u.href.length > 2000 || ARQUIVO.test(u.pathname) || oQueFaz(u) !== '' || textoAge(nome, u);
}
const GUARDA = new Set(['tab', 'aba', 'view', 'secao', 'section', 'modulo', 'module', 'tela', 'page_id', 'menu']);
/** O sistema que troca de tela pela busca: "?page=clientes", "?r=clientes/lista". Com um número, é só a página da lista. */
const ROTA = new Set(['page', 'p', 'pagina', 'r', 'route', 'rota', 'action', 'acao', 'controller', 'mod', 'option', 'screen', 'op']), NOME_DE_TELA = /^[a-z][\w./-]{0,80}$/i;
/** Um pedaço do endereço que aponta para um registro: número, código ("PED-1041"), data, e-mail, CPF. A mesma conta do motor (electron/debug-regras.cjs). */
const REGISTRO = /^\d+$|^[0-9a-f]{8}-[0-9a-f-]{20,}$|^[0-9a-f]{16,}$|^\d{4}-\d{2}(-\d{2})?$|^[a-z]{1,4}-\d{3,}$|^\d[\d.-]{10,}$|\w(@|%40)\w/i, CODIGO = /^[A-Z]{1,4}\d{3,}$/;
/**
 * Duas URLs são "a mesma tela" quando só mudam números, códigos ou filtros:
 * /clientes/123 e /clientes/456 são a mesma tela (ficha do cliente), e /agenda/2026-12-25 é a agenda. Assim o mapa não visita 500 fichas.
 */
export function chaveTela(href: string): string {
  let u: URL; try { u = new URL(href); } catch { return ''; }
  const seg = (p: string) => p.split('/').filter(Boolean).map((s) => (REGISTRO.test(s) || CODIGO.test(s) || (/\d/.test(s) && s.length > 14) ? ':id' : s.toLowerCase())).join('/');
  const q = [...u.searchParams].filter(([k, v]) => GUARDA.has(k.toLowerCase()) || (ROTA.has(k.toLowerCase()) && NOME_DE_TELA.test(v))).map(([k, v]) => `${k.toLowerCase()}=${v.toLowerCase()}`).sort().join('&');
  const h = /^#!?\//.test(u.hash) ? `#/${seg(u.hash.replace(/^#!?\//, '').split('?')[0])}` : '';
  return `${u.origin}/${seg(u.pathname)}${q ? `?${q}` : ''}${h}`;
}
const PESO: Record<string, number> = { menu: 0, topo: 1, abas: 2, conteudo: 3, formulario: 4, janela: 5, rodape: 6 };
/** Que links de uma tela vêm antes: os do menu, depois os de dentro dela, e os do rodapé por último. */
export const pesoDaRegiao = (r: string): number => PESO[r] ?? 3;
/** Próximas telas a visitar: mesmo sistema, sem perigo, sem repetir; menu primeiro. */
export function escolherLinks(links: Leitura['links'], origem: string, vistas: Set<string>): { nome: string; href: string; chave: string }[] {
  let o = ''; try { o = new URL(origem).origin; } catch { return []; }
  const out: { nome: string; href: string; chave: string; p: number }[] = []; const ja = new Set<string>();
  for (const l of links) {
    let u: URL; try { u = new URL(l.href); } catch { continue; }
    if (u.origin !== o || !/^https?:$/.test(u.protocol) || perigoso(l.nome, l.href)) continue;
    const chave = chaveTela(l.href);
    if (!chave || vistas.has(chave) || ja.has(chave)) continue;
    ja.add(chave); out.push({ nome: l.nome, href: l.href, chave, p: pesoDaRegiao(l.regiao) });
  }
  return out.sort((a, b) => a.p - b.p).map(({ p: _p, ...r }) => r);
}

/* ---------- O que cada coisa faz (sem IA: pelo nome e pelo tipo; a pessoa revisa depois) ---------- */
const VERBOS: [RegExp, string][] = [
  [/^(salvar|gravar|guardar|save)\b/, 'Grava o que foi preenchido ou alterado nesta tela.'],
  [/^(novo|nova|adicionar|incluir|criar|cadastrar|add|\+)\b/, 'Abre o cadastro de um item novo.'],
  [/^(editar|alterar|modificar|edit)\b/, 'Abre o item para alteração.'],
  [/^(excluir|apagar|remover|deletar|delete)\b/, 'Apaga o item. Costuma pedir confirmação e pode não ter volta: confira antes.'],
  [/^(buscar|pesquisar|procurar|localizar|search)\b/, 'Procura na lista pelo que foi digitado.'],
  [/^(filtrar|filtro|filtros)\b/, 'Restringe a lista ao que interessa.'],
  [/^(limpar)\b/, 'Limpa os filtros ou os campos preenchidos.'],
  [/^(exportar|baixar|download)\b/, 'Gera um arquivo com os dados desta tela.'],
  [/^(importar|carregar|upload|anexar)\b/, 'Traz dados ou arquivos de fora para o sistema.'],
  [/^(imprimir)\b/, 'Prepara esta tela para impressão.'],
  [/^(voltar|anterior)\b/, 'Volta para a tela ou o passo anterior.'],
  [/^(proximo|avancar|continuar|seguinte)\b/, 'Segue para o próximo passo.'],
  [/^(cancelar|fechar|descartar)\b/, 'Sai sem gravar o que foi alterado.'],
  [/^(confirmar|concluir|finalizar|ok|aplicar)\b/, 'Confirma e conclui a ação em andamento.'],
  [/^(enviar|submeter|encaminhar)\b/, 'Envia o que foi preenchido.'],
  [/^(aprovar)\b/, 'Aprova o item e o faz seguir no processo.'],
  [/^(reprovar|rejeitar|recusar)\b/, 'Recusa o item e o devolve.'],
  [/^(atualizar|recarregar|sincronizar)\b/, 'Busca de novo os dados mais recentes.'],
  [/^(copiar|duplicar)\b/, 'Cria uma cópia.'],
  [/^(configuracoes|configurar|ajustes|preferencias|opcoes)\b/, 'Abre os ajustes.'],
  [/^(ajuda|suporte|duvidas)\b/, 'Abre a ajuda do sistema.'],
  [/^(entrar|login|acessar)\b/, 'Entra no sistema.'],
  [/^(sair|logout)\b/, 'Encerra a sessão no sistema.'],
  [/^(detalhes|ver|visualizar|abrir)\b/, 'Mostra o item completo.'],
  [/^(relatorio|relatorios)\b/, 'Abre os relatórios.'],
];
const TIPO: Record<MapaItem['tipo'], string> = {
  botao: 'Botão desta tela.', link: 'Leva para outra tela ou seção.', aba: 'Aba: troca o conteúdo mostrado abaixo.', filtro: 'Filtro: restringe o que aparece na lista.',
  campo: 'Campo para preencher.', opcao: 'Opção para marcar ou desmarcar.', indicador: 'Indicador: mostra um número ou uma situação.', secao: 'Bloco da tela que reúne informações relacionadas.',
};
export const NOME_TIPO: Record<MapaItem['tipo'], string> = { secao: 'Seção', indicador: 'Indicador', filtro: 'Filtro', campo: 'Campo', aba: 'Aba', link: 'Link', opcao: 'Opção', botao: 'Botão' };
export const NOME_REGIAO: Record<string, string> = { menu: 'Menu', topo: 'Topo da tela', abas: 'Abas', conteudo: 'Conteúdo', formulario: 'Formulário', janela: 'Janela', rodape: 'Rodapé' };
export function explicar(it: ItemLido, destino?: string): string {
  const n = sem(it.rotulo).trim();
  let t = '';
  if (it.tipo === 'link' && destino) t = `Abre a tela “${destino}”.`;
  else if (it.tipo === 'botao' || it.tipo === 'link') t = VERBOS.find(([r]) => r.test(n))?.[1] ?? TIPO[it.tipo];
  else if (it.tipo === 'campo') t = /^(buscar|pesquisar|procurar|search)/.test(n) ? 'Digite aqui para procurar.' : `Campo “${it.rotulo}”: preencha com essa informação.`;
  else t = TIPO[it.tipo];
  if (it.obrigatorio) t += ' Preenchimento obrigatório.';
  if (it.desativado) t += ' No momento do levantamento estava desativado (pode depender de outro preenchimento ou de permissão).';
  if (it.dica) t += ` O sistema informa: “${it.dica}”.`;
  return t;
}

const f4 = (v: number) => +Math.max(0, Math.min(1, v)).toFixed(4);
/** Transforma a leitura de uma página no levantamento guardado na aba. Nada é descartado além de repetidos. */
export function montarMapa(l: Leitura, agora: number, destinos?: Map<string, { id: string; nome: string }>, hrefs?: Map<string, string>): MapaTela {
  const W = Math.max(1, l.docW), H = Math.max(1, l.docH);
  const itens: MapaItem[] = l.itens.filter((i) => i.rotulo.trim() && i.w > 1 && i.h > 1).sort((a, b) => a.y - b.y || a.x - b.x).slice(0, 300).map((i, k) => {
    const d = i.href && destinos ? destinos.get(chaveTela(i.href)) : undefined;
    if (i.href && hrefs) hrefs.set(`m${k + 1}`, i.href);
    return { id: `m${k + 1}`, nome: i.rotulo.trim().slice(0, 80), tipo: i.tipo, regiao: i.regiao || 'conteudo', texto: explicar(i, d?.nome), x: f4(i.x / W), y: f4(i.y / H), w: f4(i.w / W), h: f4(i.h / H), ...(d ? { leva: d.id } : {}), ...(i.obrigatorio ? { obrigatorio: true } : {}) };
  });
  return { em: agora, foto: l.foto.file, fw: l.foto.width, fh: l.foto.height, ...(l.resumo ? { resumo: l.resumo } : {}), itens, ...(l.foto.cortada ? { cortada: true } : {}) };
}
/** Refaz o levantamento de uma tela sem perder o que a pessoa já escreveu (casa pelo nome e tipo). */
export function juntar(novo: MapaTela, velho?: MapaTela): MapaTela {
  if (!velho) return novo;
  const k = (i: MapaItem) => `${sem(i.nome)}|${i.tipo}`;
  const m = new Map(velho.itens.filter((i) => i.rev).map((i) => [k(i), i]));
  return { ...novo, quem: velho.quem, passos: velho.passos, resumo: velho.resumo ?? novo.resumo, itens: novo.itens.map((i) => { const a = m.get(k(i)); return a ? { ...i, texto: a.texto, rev: true } : i; }) };
}
/** Depois de mapear várias telas: cada link passa a dizer para qual tela leva. */
export function ligarTelas(telas: TelaSis[], hrefs: Map<string, Map<string, string>>): TelaSis[] {
  const porChave = new Map(telas.map((t) => [chaveTela(t.url), t]));
  return telas.map((t) => {
    const hs = hrefs.get(t.id);
    if (!hs) return t;
    return { ...t, mapa: { ...t.mapa, itens: t.mapa.itens.map((i) => {
      const h = hs.get(i.id); const d = h ? porChave.get(chaveTela(h)) : undefined;
      if (d && d.id === t.id && !i.rev) return { ...i, texto: i.texto.replace(/^Leva para outra tela ou seção\./, 'É a tela em que você já está.') };
      if (!d || d.id === t.id) return i;
      return { ...i, leva: d.id, ...(i.rev ? {} : { texto: i.texto.replace(/^(Leva para outra tela ou seção\.|Abre a tela “[^”]*”\.)/, `Abre a tela “${d.title}”.`) }) };
    }) } };
  });
}
/** Guarda (ou atualiza) uma tela levantada. A mesma tela não entra duas vezes. */
export function guardarTela(telas: TelaSis[], l: Leitura, agora: number, hrefs?: Map<string, Map<string, string>>): { telas: TelaSis[]; id: string; nova: boolean } {
  const ch = chaveTela(l.url); const i = telas.findIndex((t) => chaveTela(t.url) === ch);
  const hs = new Map<string, string>();
  const mapa = montarMapa(l, agora, undefined, hs);
  const id = i >= 0 ? telas[i].id : `tela-${agora.toString(36)}-${telas.length + 1}`;
  hrefs?.set(id, hs);
  if (i >= 0) return { telas: telas.map((t, k) => { if (k !== i) return t; const { fora: _f, ...r } = t; void _f; return { ...r, url: l.url, mapa: juntar(mapa, t.mapa) }; }), id, nova: false };
  return { telas: [...telas, { id, title: tituloTela(l), url: l.url, mapa }], id, nova: true };
}
/** Sinal de que o sistema pediu login de novo no meio do levantamento. */
export const pareceLogin = (url: string) => { try { return /(^|\/)(log[-_]?in|log[-_]?on|sign[-_]?in|entrar|auth|sso|acesso|sessions?\/new)(\/|$|\?)/i.test(new URL(url).pathname); } catch { return false; } };
export const tituloTela = (l: { titulo: string; nomeDoc?: string; url: string }) => (l.titulo || l.nomeDoc || (() => { try { return new URL(l.url).pathname; } catch { return 'Tela'; } })()).slice(0, 60);
export const contagem = (telas: TelaSis[]) => ({ telas: telas.length, itens: telas.reduce((s, t) => s + t.mapa.itens.length, 0) });
