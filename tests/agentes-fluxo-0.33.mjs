// Sessões dos agentes, parte 2 (0.33): repositório do remoto, ramo de trabalho, rotas de amostra e telas do fluxograma.
// Uso: node tests/agentes-fluxo-0.33.mjs
import { linkBate, ramoDeTrabalho, repoDoRemoto, rotaAmostra, telasDaSessao, ultimaMudanca } from '../src/data/agentesFluxo.ts';
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
ok(repoDoRemoto('https://github.com/acme/loja.git') === 'acme/loja', 'https');
ok(repoDoRemoto('git@github.com:acme/loja.git') === 'acme/loja', 'ssh');
ok(repoDoRemoto('https://gitlab.com/acme/loja.git') === '', 'gitlab não é GitHub');
ok(ramoDeTrabalho('claude/checkout-pix') && !ramoDeTrabalho('main') && !ramoDeTrabalho('master') && !ramoDeTrabalho('') && !ramoDeTrabalho('a;rm -rf'), 'ramo de trabalho');
ok(rotaAmostra('/produtos/[id]') === '/produtos/1' && rotaAmostra('/') === '/' && rotaAmostra('users/:id/edit') === '/users/1/edit' && rotaAmostra('/docs/[...slug]') === '/docs/1' && rotaAmostra('/docs/[[...slug]]') === '/docs' && rotaAmostra('/files/*') === '/files' && rotaAmostra('/u/:id?') === '/u/1', 'rota de amostra: ' + [rotaAmostra('/docs/[...slug]'), rotaAmostra('/files/*'), rotaAmostra('/u/:id?')]);
ok(linkBate('/produtos/42', '/produtos/[id]') && !linkBate('/produtos', '/produtos/[id]') && linkBate('/carrinho?x=1', '/carrinho') && linkBate('/docs/a/b', '/docs/[...slug]') && !linkBate('/docs', '/docs/[...slug]') && linkBate('/docs', '/docs/[[...slug]]') && linkBate('/files/a', '/files/*') && !linkBate('/outra', '/files/*'), 'link bate');
ok(telasDaSessao([{ route: '/a', file: 'a.tsx', title: 'A', links: [] }, { route: '/a/', file: 'a2.tsx', title: 'A', links: [] }], [], 'http://localhost:3000').telas.length === 1, 'rota repetida vira uma tela só');
const telas = [
  { route: '/', file: 'app/page.tsx', title: 'Início', links: ['/produtos', '/carrinho'] },
  { route: '/produtos', file: 'app/produtos/page.tsx', title: 'Produtos', links: ['/produtos/1'] },
  { route: '/produtos/[id]', file: 'app/produtos/[id]/page.tsx', title: 'Produto', links: ['/carrinho'] },
  { route: '/carrinho', file: 'app/carrinho/page.tsx', title: 'Carrinho', links: ['/checkout'] },
  { route: '/checkout', file: 'app/checkout/page.tsx', title: 'Checkout', links: ['/'] },
  { route: '/admin/relatorios', file: 'app/admin/relatorios/page.tsx', title: 'Relatórios', links: [] },
];
const r = telasDaSessao(telas, [{ arquivo: 'app/checkout/page.tsx', criou: 1, editou: 0 }, { arquivo: 'app/carrinho/page.tsx', criou: 0, editou: 2 }, { arquivo: 'lib/pix.ts', criou: 1, editou: 0 }], 'http://localhost:3000', 4);
ok(r.telas.length === 4 && r.tocadas === 2 && r.total === 6, 'quantidade: ' + JSON.stringify(r.telas.map((t) => t.route)));
ok(r.telas[0].mexida && r.telas[1].mexida, 'mexidas primeiro: ' + r.telas.map((t) => t.route + ':' + t.mexida).join(' '));
ok(r.telas.some((t) => t.route === '/') , 'tela ligada pela mexida (checkout → /) entra');
ok(r.telas.find((t) => t.route === '/checkout')?.mexida === 'criou' && r.telas.find((t) => t.route === '/carrinho')?.mexida === 'editou', 'tipo de mexida');
ok(r.telas.find((t) => t.route === '/checkout')?.url === 'http://localhost:3000/checkout' && r.telas.find((t) => t.route === '/')?.url === 'http://localhost:3000/', 'url das telas');
const idx = (rota) => r.telas.findIndex((t) => t.route === rota);
ok(r.setas.some((s) => s.de === idx('/carrinho') && s.para === idx('/checkout')), 'seta carrinho → checkout');
ok(r.setas.some((s) => s.de === idx('/checkout') && s.para === idx('/')), 'seta checkout → início');
ok(!r.setas.some((s) => s.de === s.para), 'sem seta para si mesma');
const vazio = telasDaSessao([], [], 'http://localhost:5173');
ok(vazio.telas.length === 0 && vazio.setas.length === 0, 'sem telas');
ok(ultimaMudanca([{ quando: 5, ferramentas: [{ tipo: 'editou' }] }, { quando: 9, ferramentas: [{ tipo: 'leu' }] }, { quando: 7, ferramentas: [{ tipo: 'criou' }, { tipo: 'rodou' }] }, { quando: 11 }]) === 7, 'última mudança ignora leituras');
console.log(erros.length ? `agentes-fluxo: ${erros.length} falha(s)\n- ${erros.join('\n- ')}` : 'agentes-fluxo: sem erros');
process.exit(erros.length ? 1 : 0);
