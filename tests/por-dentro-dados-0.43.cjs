// Por dentro (0.43): o leitor que explica como um sistema funciona (electron/sistema.cjs), sem app e sem IA.
// Projetos de mentira, em memória, no formato dos de verdade. Confere que toda ligação tem prova (arquivo e
// linha certos), que nada é inventado e que o que não dá para saber aparece como lacuna.
// Uso: node tests/por-dentro-dados-0.43.cjs
const { analisar, mascara, rotaNormal, comparar } = require('../electron/sistema.cjs');
let ok = 0; const erros = [];
const certo = (v, nome, extra) => { if (v) ok++; else erros.push(`FALHOU: ${nome}${extra === undefined ? '' : `\n   veio: ${typeof extra === 'string' ? extra : JSON.stringify(extra)}`}`); };
const igual = (a, b, nome) => certo(JSON.stringify(a) === JSON.stringify(b), nome, a);
const M = (o) => new Map(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? v.join('\n') : v]));
/** "tela:/checkout -chama-> api:POST /api/pagamento" */
const fios = (s) => s.fios.map((f) => `${f.de} -${f.tipo}-> ${f.para}`).sort();
const fio = (s, de, tipo, para) => s.fios.find((f) => f.de === de && f.tipo === tipo && f.para === para);
/** A prova aponta para uma linha que existe e que tem o trecho. */
function provasBatem(s, arqs, nome) {
  const ruins = [];
  for (const f of s.fios) for (const p of f.provas) {
    const l = (arqs.get(p.arquivo) ?? '').split('\n')[p.linha - 1];
    if (l === undefined || !l.includes(p.trecho.replace(/…$/, '').slice(0, 40))) ruins.push(`${f.de} -> ${f.para}: ${p.arquivo}:${p.linha} "${p.trecho}" x "${l}"`);
    for (const v of p.via ?? []) if ((arqs.get(v.arquivo) ?? '').split('\n')[v.linha - 1] === undefined) ruins.push(`via ${v.arquivo}:${v.linha}`);
  }
  for (const p of s.pecas) if (p.arquivo && (arqs.get(p.arquivo) ?? '').split('\n')[(p.linha || 1) - 1] === undefined) ruins.push(`peça ${p.id} ${p.arquivo}:${p.linha}`);
  certo(!ruins.length, `${nome}: toda prova existe no arquivo e na linha`, ruins.slice(0, 5));
}

/* ---------- 1. máscara: comentário e texto não viram código ---------- */
{
  const src = "const a = 'fetch(\"/x\")'; // fetch('/y')\nconst b = `oi ${chama(`dentro ${c}`)} fim`; /* { */\nconst r = /['\"]{/g; const d = 1;";
  const m = mascara(src);
  certo(m.cod.length === src.length && m.esq.length === src.length, 'a máscara não muda o tamanho do texto', [m.cod.length, m.esq.length, src.length]);
  certo(!m.cod.includes("fetch('/y')") && m.cod.includes('fetch("/x")'), 'comentário some, texto fica no "cod"', m.cod);
  certo(!m.esq.includes('fetch'), 'no "esq" o texto também some', m.esq);
  certo(m.esq.includes('chama(') && m.esq.includes('${c}') && !m.esq.includes('dentro'), 'o que está em ${ } continua código, mesmo um texto dentro do outro', m.esq);
  certo((m.esq.match(/\{/g) || []).length === (m.esq.match(/\}/g) || []).length, 'chaves de comentário e de expressão regular não contam', m.esq);
  const jsx = mascara("const X = () => <p>Não dá p'ra ver https://a.com</p>;\nexport function Y() { return 1; }");
  certo(jsx.esq.includes('export function Y()'), 'apóstrofo e endereço soltos no texto da tela não engolem o resto do arquivo', jsx.esq);
}

/* ---------- 2. endereço de rota ---------- */
igual(['/api/pedidos/[id]', '/api/pedidos/:id', '/api/pedidos/${id}', '/api/pedidos/{id}', '/api/pedidos/<int:id>', '/api/pedidos/*?x=1#y'].map(rotaNormal), Array(6).fill('/api/pedidos/*'), 'jeitos diferentes de escrever a mesma rota dão no mesmo');
igual([rotaNormal('/'), rotaNormal('/A/b/'), rotaNormal('/docs/[...slug]')], ['/', '/a/b', '/docs/**'], 'raiz, barra no fim e rota que pega tudo');

/* ---------- 3. Next.js + Supabase + Stripe (o formato mais comum de SaaS) ---------- */
{
  const arqs = M({
    'package.json': JSON.stringify({ name: 'loja', dependencies: { next: '15', react: '19', stripe: '17', '@supabase/supabase-js': '2', resend: '4' } }),
    'tsconfig.json': '{\n  // comentário no meio\n  "compilerOptions": { "baseUrl": ".", "paths": { "@/*": ["./src/*"], },\n  }\n}',
    'vercel.json': JSON.stringify({ crons: [{ path: '/api/cron/cobrar', schedule: '0 3 * * *' }] }),
    'src/app/page.tsx': ["import Link from 'next/link';", "import { Vitrine } from '@/components/Vitrine';", 'export default function Inicio() {', '  return <main><Vitrine /><Link href="/checkout">Comprar</Link></main>;', '}'],
    'src/app/checkout/page.tsx': ["import { Pagar } from '@/components/Pagar';", 'export default function Checkout() {', '  return <Pagar />;', '}'],
    'src/components/Vitrine.tsx': ["'use client';", "import { useProdutos } from '@/hooks/useProdutos';", 'export function Vitrine() {', '  const { data } = useProdutos();', '  return <ul>{data?.map((p) => <li key={p.id}>{p.nome}</li>)}</ul>;', '}'],
    'src/hooks/useProdutos.ts': ["import useSWR from 'swr';", "import { pegar } from '@/lib/http';", 'export function useProdutos() {', "  return useSWR('/api/produtos', pegar);", '}', 'export function useNaoUsado() {', "  return useSWR('/api/segredo', pegar);", '}'],
    'src/lib/http.ts': ['export const pegar = (u: string) => fetch(u).then((r) => r.json());', 'export async function enviar(caminho: string, corpo: unknown) {', "  return fetch(`/api${caminho}`, { method: 'POST', body: JSON.stringify(corpo) });", '}'],
    'src/components/Pagar.tsx': ["'use client';", "import { enviar } from '@/lib/http';", 'export function Pagar() {', '  const pagar = async () => {', "    await enviar('/pagamento', { total: 10 });", '  };', '  return <button className="b" onClick={pagar}>Pagar agora</button>;', '}'],
    'src/lib/supabase.ts': ["import { createClient } from '@supabase/supabase-js';", 'export const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_KEY!);'],
    'src/lib/stripe.ts': ["import Stripe from 'stripe';", 'export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);'],
    'src/app/api/produtos/route.ts': ["import { supabase } from '@/lib/supabase';", 'export async function GET() {', "  const { data } = await supabase.from('produtos').select('*');", '  return Response.json(data);', '}', 'export async function POST(req: Request) {', '  const corpo = await req.json();', "  await supabase.from('produtos').insert(corpo).select();", '  return Response.json({ ok: true });', '}'],
    'src/app/api/pagamento/route.ts': ["import { supabase } from '@/lib/supabase';", "import { stripe } from '@/lib/stripe';", 'export async function POST(req: Request) {', '  const { data: { user } } = await supabase.auth.getUser();', "  if (!user) return new Response('', { status: 401 });", '  const s = await stripe.checkout.sessions.create({ mode: "payment" });', '  await supabase', "    .from('pedidos')", '    .insert({ total: 10, cliente_id: user.id });', '  return Response.json({ url: s.url });', '}'],
    'src/app/api/webhooks/stripe/route.ts': ["import { supabase } from '@/lib/supabase';", "import { stripe } from '@/lib/stripe';", "import { Resend } from 'resend';", 'const resend = new Resend(process.env.RESEND_API_KEY);', 'export async function POST(req: Request) {', '  const ev = stripe.webhooks.constructEvent(await req.text(), "", "");', "  await supabase.from('pedidos').update({ pago: true }).eq('id', ev.id);", "  await resend.emails.send({ to: 'x' });", '  return new Response("ok");', '}'],
    'src/app/api/cron/cobrar/route.ts': ["import { supabase } from '@/lib/supabase';", 'export async function GET() {', "  const { data } = await supabase.from('pedidos').select('id').eq('pago', false);", '  return Response.json(data);', '}'],
    'supabase/migrations/001.sql': ['-- tabelas', 'create table public.clientes (', '  id uuid primary key,', '  nome text not null', ');', 'create table if not exists public.pedidos (', '  id uuid primary key,', '  cliente_id uuid references public.clientes(id),', '  total numeric,', '  pago boolean', ');', 'create table produtos (id uuid primary key, nome text);', 'alter table public.pedidos enable row level security;', 'create policy "dono vê" on public.pedidos for select using (auth.uid() = cliente_id);'],
    'src/app/api/produtos/route.test.ts': "fetch('/api/fantasma'); supabase.from('fantasma').select()",
  });
  const s = analisar(arqs);
  igual(s.pecas.filter((p) => p.tipo === 'tela').map((p) => p.id).sort(), ['tela:/', 'tela:/checkout'], 'Next: acha as telas');
  igual(s.pecas.filter((p) => p.tipo === 'api').map((p) => p.id).sort(), ['api:GET /api/cron/cobrar', 'api:GET /api/produtos', 'api:POST /api/pagamento', 'api:POST /api/produtos', 'api:POST /api/webhooks/stripe'], 'Next: uma peça por método de cada API');
  igual(s.pecas.filter((p) => p.tipo === 'tabela').map((p) => p.id).sort(), ['tabela:clientes', 'tabela:pedidos', 'tabela:produtos'], 'acha as tabelas das migrações');
  igual(fios(s), [
    'api:GET /api/cron/cobrar -le-> tabela:pedidos',
    'api:GET /api/produtos -le-> tabela:produtos',
    'api:POST /api/pagamento -grava-> tabela:pedidos',
    'api:POST /api/pagamento -usa-> externo:stripe',
    'api:POST /api/produtos -grava-> tabela:produtos',
    'api:POST /api/webhooks/stripe -grava-> tabela:pedidos',
    'api:POST /api/webhooks/stripe -usa-> externo:resend',
    'externo:stripe -avisa-> api:POST /api/webhooks/stripe',
    'tabela:pedidos -aponta-> tabela:clientes',
    'tarefa:/api/cron/cobrar -chama-> api:GET /api/cron/cobrar',
    'tela:/ -abre-> tela:/checkout',
    'tela:/ -chama-> api:GET /api/produtos',
    'tela:/checkout -chama-> api:POST /api/pagamento',
  ], 'Next: as ligações são estas, nem a mais nem a menos');
  provasBatem(s, arqs, 'Next');
  const c = fio(s, 'tela:/checkout', 'chama', 'api:POST /api/pagamento');
  igual([c?.provas[0].arquivo, c?.provas[0].linha], ['src/components/Pagar.tsx', 5], 'a prova é a linha que chama, não a função que embrulha o fetch');
  igual(c?.provas[0].via?.map((v) => `${v.arquivo}:${v.linha}`), ['src/app/checkout/page.tsx:3'], 'a prova conta por onde passou até chegar lá');
  igual(c?.gatilho, { t: 'clicar', x: 'Pagar agora' }, 'sabe que é o clique em "Pagar agora" que dispara');
  igual(fio(s, 'tela:/', 'chama', 'api:GET /api/produtos')?.gatilho, { t: 'abrir' }, 'dado buscado por gancho de leitura: ao abrir a tela');
  const p = fio(s, 'api:POST /api/pagamento', 'grava', 'tabela:pedidos');
  igual([p?.provas[0].arquivo, p?.provas[0].linha, p?.provas[0].trecho], ['src/app/api/pagamento/route.ts', 8, ".from('pedidos')"], 'chamada quebrada em várias linhas aponta para a linha da tabela');
  const api = s.pecas.find((x) => x.id === 'api:POST /api/pagamento');
  igual([api?.guarda?.arquivo, api?.guarda?.linha], ['src/app/api/pagamento/route.ts', 4], 'acha onde a API confere quem está pedindo');
  certo(!s.pecas.find((x) => x.id === 'api:GET /api/produtos')?.guarda, 'sem conferência no caminho, não diz que tem');
  const ped = s.pecas.find((x) => x.id === 'tabela:pedidos');
  igual([ped?.arquivo, ped?.linha, ped?.regras, ped?.rls, ped?.campos?.map((x) => x.nome)], ['supabase/migrations/001.sql', 6, 1, true, ['id', 'cliente_id', 'total', 'pago']], 'a tabela traz linha, campos e as regras de acesso (RLS)');
  certo(!s.pecas.find((x) => x.id === 'tabela:clientes')?.rls, 'tabela sem RLS não aparece como protegida');
  igual(s.pecas.find((x) => x.id === 'externo:stripe')?.env, ['STRIPE_SECRET_KEY'], 'serviço de fora mostra o NOME da chave que precisa');
  certo(!JSON.stringify(s).includes('fantasma'), 'arquivo de teste não conta');
  certo(!s.pecas.some((x) => /segredo/.test(x.id)) && !s.lacunas.some((l) => /segredo/.test(l.trecho)), 'função que ninguém usa não vira ligação de quem importa o arquivo');
  igual(s.pecas.find((x) => x.tipo === 'tarefa')?.nome, 'Todo dia às 3h', 'horário do agendamento em português');
  igual(s.lacunas, [], 'nada sem explicação neste projeto', );
}

/* ---------- 4. não inventar: o que não dá para saber vira lacuna ---------- */
{
  const arqs = M({
    'package.json': JSON.stringify({ name: 'x', dependencies: { next: '15' } }),
    'app/page.tsx': ['export default function P() {', '  const url = montar();', '  fetch(url);', "  fetch('/api/nao-existe');", '  const m = new Map(); m.get("/api/ok"); Array.from("abc"); headers.get("/api/ok");', '  return <p>fetch("/api/ok")</p>;', '}'],
    'app/api/ok/route.ts': 'export const GET = async () => new Response("");',
  });
  const s = analisar(arqs);
  igual(fios(s), [], 'mapa, cabeçalho e texto na tela não viram chamada');
  igual(s.lacunas.map((l) => [l.tipo, l.arquivo, l.linha]), [['endereco', 'app/page.tsx', 3], ['sem-destino', 'app/page.tsx', 4]], 'endereço montado na hora e endereço sem dono aparecem como lacuna, com a linha');
  provasBatem(s, arqs, 'lacunas');
}

/* ---------- 5. Express + Prisma, rotas montadas em arquivos separados ---------- */
{
  const arqs = M({
    'package.json': JSON.stringify({ name: 'api', dependencies: { express: '5', '@prisma/client': '6' } }),
    'prisma/schema.prisma': ['model Pedido {', '  id String @id', '  total Decimal', '  cliente Cliente @relation(fields: [clienteId], references: [id])', '  clienteId String', '}', 'model Cliente {', '  id String @id', '  pedidos Pedido[]', '}'],
    'src/server.ts': ["import express from 'express';", "import { rotas } from './rotas';", 'const app = express();', "app.use('/api', rotas);", "app.get('/saude', (_req, res) => res.send('ok'));", 'app.listen(3000);'],
    'src/rotas/index.ts': ["import { Router } from 'express';", "import pedidos from './pedidos';", 'export const rotas = Router();', "rotas.use('/pedidos', exigirLogin, pedidos);"],
    'src/rotas/pedidos.ts': ["import { Router } from 'express';", "import { pedidosService } from '../services/pedidos';", 'const r = Router();', "r.get('/', async (_req, res) => {", '  res.json(await pedidosService.listar());', '});', "r.post('/:id/itens', async (req, res) => {", '  res.json(await pedidosService.criar(req.body));', '});', 'export default r;'],
    'src/services/pedidos.ts': ["import { prisma } from '../db';", 'export const pedidosService = {', '  async listar() {', '    return prisma.pedido.findMany();', '  },', '  async criar(dados: any) {', '    await prisma.cliente.findUnique({ where: { id: dados.id } });', '    return prisma.pedido.create({ data: dados });', '  },', '};'],
    'src/db.ts': ["import { PrismaClient } from '@prisma/client';", 'export const prisma = new PrismaClient();'],
  });
  const s = analisar(arqs);
  igual(s.pecas.filter((p) => p.tipo === 'api').map((p) => p.id).sort(), ['api:GET /api/pedidos', 'api:GET /saude', 'api:POST /api/pedidos/:id/itens'], 'Express: monta o endereço com os prefixos dos arquivos de cima');
  igual(fios(s), ['api:GET /api/pedidos -le-> tabela:Pedido', 'api:POST /api/pedidos/:id/itens -grava-> tabela:Pedido', 'api:POST /api/pedidos/:id/itens -le-> tabela:Cliente', 'tabela:Pedido -aponta-> tabela:Cliente'], 'Express: cada rota só leva o que ELA usa do serviço (listar não grava)');
  provasBatem(s, arqs, 'Express');
  igual(fio(s, 'api:POST /api/pedidos/:id/itens', 'grava', 'tabela:Pedido')?.provas[0].via?.map((v) => `${v.arquivo}:${v.linha}`), ['src/rotas/pedidos.ts:8'], 'a prova passa pela linha da rota');
}

/* ---------- 6. React Router + axios com base própria, chamando uma API de outra pasta ---------- */
{
  const arqs = M({
    'web/package.json': JSON.stringify({ name: 'web', dependencies: { react: '19', 'react-router-dom': '7', axios: '1' } }),
    'web/src/App.tsx': ["import { BrowserRouter, Routes, Route } from 'react-router-dom';", "import { Protegida } from './Protegida';", "import Clientes from './telas/Clientes';", "import Cliente from './telas/Cliente';", 'export default function App() {', '  return (', '    <BrowserRouter><Routes>', '      <Route path="/painel" element={<Protegida />}>', '        <Route path="clientes" element={<Protegida><Clientes /></Protegida>} />', '        <Route path="clientes/:id" element={<Cliente />} />', '      </Route>', '    </Routes></BrowserRouter>', '  );', '}'],
    'web/src/Protegida.tsx': 'export function Protegida({ children }: any) { return children ?? null; }',
    'web/src/api.ts': ["import axios from 'axios';", 'export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL });'],
    'web/src/telas/Clientes.tsx': ["import { useEffect } from 'react';", "import { useNavigate } from 'react-router-dom';", "import { api } from '../api';", 'export default function Clientes() {', '  const navigate = useNavigate();', "  useEffect(() => { api.get('/clientes').then(console.log); }, []);", '  const excluir = (id: string) => api.delete(`/clientes/${id}`);', '  return <div><button onClick={() => excluir("1")}>Excluir</button><button onClick={() => navigate("/painel/clientes/1")}>Abrir</button></div>;', '}'],
    'web/src/telas/Cliente.tsx': ["import { api } from '../api';", 'export default function Cliente() {', '  function salvar(e: any) { e.preventDefault(); api.put("/clientes/" + e.id, {}); }', '  return <form onSubmit={salvar}><input name="nome" /><button type="submit">Salvar cliente</button></form>;', '}'],
    'api/requirements.txt': 'fastapi\nsqlalchemy\nrequests\n',
    'api/app/main.py': ['from fastapi import FastAPI', 'from app.rotas import clientes', 'app = FastAPI()', 'app.include_router(clientes.router, prefix="/api")'],
    'api/app/rotas/clientes.py': ['from fastapi import APIRouter, Depends', 'from app.models import Cliente', 'from app.servicos import avisar', 'router = APIRouter(prefix="/clientes")', '', '@router.get("/")', 'def listar(db=Depends(get_db)):', '    return db.query(Cliente).all()', '', '@router.put("/{cliente_id}")', 'def salvar(cliente_id: str, db=Depends(get_db), user=Depends(get_current_user)):', '    c = Cliente(id=cliente_id)', '    db.add(c)', '    avisar(c)', '    return c', '', '@router.delete("/{cliente_id}")', 'def excluir(cliente_id: str):', '    # db.query(Fantasma)', '    return {"ok": True}'],
    'api/app/models.py': ['from sqlalchemy import Column, String', 'class Cliente(Base):', '    __tablename__ = "clientes"', '    id = Column(String, primary_key=True)', '    nome = Column(String)'],
    'api/app/servicos.py': ['import requests', 'def avisar(c):', '    requests.post("https://hooks.slack.com/services/x", json={"text": c.nome})'],
  });
  const s = analisar(arqs);
  igual(s.pecas.filter((p) => p.tipo === 'tela').map((p) => [p.id, p.arquivo]).sort(), [['tela:/painel/clientes', 'web/src/telas/Clientes.tsx'], ['tela:/painel/clientes/:id', 'web/src/telas/Cliente.tsx']], 'React Router: junta os caminhos e abre a tela, não a proteção em volta dela');
  igual(s.pecas.filter((p) => p.tipo === 'api').map((p) => p.id).sort(), ['api:DELETE /api/clientes/{cliente_id}', 'api:GET /api/clientes', 'api:PUT /api/clientes/{cliente_id}'], 'FastAPI: junta o prefixo do roteador com o do app');
  igual(fios(s), [
    'api:GET /api/clientes -le-> tabela:clientes',
    'api:PUT /api/clientes/{cliente_id} -grava-> tabela:clientes',
    'api:PUT /api/clientes/{cliente_id} -usa-> externo:slack',
    'tela:/painel/clientes -abre-> tela:/painel/clientes/:id',
    'tela:/painel/clientes -chama-> api:DELETE /api/clientes/{cliente_id}',
    'tela:/painel/clientes -chama-> api:GET /api/clientes',
    'tela:/painel/clientes/:id -chama-> api:PUT /api/clientes/{cliente_id}',
  ], 'tela em React fala com a API em Python');
  igual([...new Set(s.fios.filter((f) => f.tipo === 'chama').map((f) => f.selo))], ['suposicao'], 'a base do endereço vem de fora do código: a ligação sai marcada como suposição');
  igual(s.fios.find((f) => f.tipo === 'le')?.selo, 'certo', 'a leitura da tabela está escrita no código: certa');
  igual([fio(s, 'tela:/painel/clientes', 'chama', 'api:DELETE /api/clientes/{cliente_id}')?.gatilho, fio(s, 'tela:/painel/clientes', 'chama', 'api:GET /api/clientes')?.gatilho, fio(s, 'tela:/painel/clientes/:id', 'chama', 'api:PUT /api/clientes/{cliente_id}')?.gatilho],
    [{ t: 'clicar', x: 'Excluir' }, { t: 'abrir' }, { t: 'enviar', x: 'Salvar cliente' }], 'clique, abrir a tela e enviar o formulário');
  certo(!!s.pecas.find((p) => p.id === 'api:PUT /api/clientes/{cliente_id}')?.guarda && !s.pecas.find((p) => p.id === 'api:GET /api/clientes')?.guarda, 'FastAPI: Depends(get_current_user) é conferência de login; Depends(get_db) não é');
  provasBatem(s, arqs, 'React + FastAPI');
}

/* ---------- 7. Ações do servidor (Next), função do banco e função na nuvem ---------- */
{
  const arqs = M({
    'package.json': JSON.stringify({ name: 'y', dependencies: { next: '15', '@supabase/supabase-js': '2', openai: '5' } }),
    'app/notas/page.tsx': ["import { criarNota } from './acoes';", "import { createClient } from '@/lib/server';", 'export default async function Notas() {', '  const supabase = await createClient();', "  const { data } = await supabase.from('notas').select();", '  return <form action={criarNota}><button>Guardar</button></form>;', '}'],
    'app/notas/acoes.ts': ["'use server';", "import { createClient } from '@/lib/server';", 'export async function criarNota(f: FormData) {', '  const supabase = await createClient();', "  await supabase.from('notas').insert({ t: f.get('t') });", "  await supabase.functions.invoke('resumir', { body: {} });", "  await supabase.rpc('contar_notas');", "  await supabase.storage.from('anexos').upload('a', f);", '}'],
    'lib/server.ts': ["import { createServerClient } from '@supabase/ssr';", 'export async function createClient() { return createServerClient(process.env.A!, process.env.B!, {}); }'],
    'supabase/functions/resumir/index.ts': ["import OpenAI from 'npm:openai@5';", 'const ia = new OpenAI();', 'Deno.serve(async () => {', "  const r = await ia.responses.create({ model: 'x' });", '  return new Response(r.output_text);', '});'],
    'supabase/migrations/1.sql': ['create table notas (id int primary key, t text);', 'create or replace function contar_notas() returns int as $$', '  select count(*) from notas;', '$$ language sql;'],
  });
  const s = analisar(arqs);
  igual(fios(s), [
    'acao:criarNota -chama-> api:resumir',
    'acao:criarNota -chama-> rotina:contar_notas',
    'acao:criarNota -grava-> armazem:anexos',
    'acao:criarNota -grava-> tabela:notas',
    'api:resumir -usa-> externo:openai',
    'rotina:contar_notas -le-> tabela:notas',
    'tela:/notas -chama-> acao:criarNota',
    'tela:/notas -le-> tabela:notas',
  ], 'ação do servidor, função na nuvem, função do banco e arquivos guardados');
  igual(fio(s, 'tela:/notas', 'chama', 'acao:criarNota')?.gatilho, { t: 'enviar', x: 'Guardar' }, 'formulário com action: enviar "Guardar"');
  provasBatem(s, arqs, 'ações do servidor');
}

/* ---------- 8. Electron: a tela fala com o computador por canais ---------- */
{
  const arqs = M({
    'package.json': JSON.stringify({ name: 'app', dependencies: { react: '19' }, devDependencies: { electron: '45', vite: '8' } }),
    'electron/main.cjs': ["const { ipcMain } = require('electron');", "const fs = require('node:fs');", "ipcMain.handle('notas:salvar', (e, t) => {", "  fs.writeFileSync('notas.txt', t);", '});', "ipcMain.handle('notas:ler', () => fs.readFileSync('notas.txt', 'utf8'));"],
    'electron/preload.cjs': ["const { contextBridge, ipcRenderer } = require('electron');", "contextBridge.exposeInMainWorld('ponte', {", '  notas: {', "    salvar: (t) => ipcRenderer.invoke('notas:salvar', t),", "    ler: () => ipcRenderer.invoke('notas:ler'),", '  },', '});'],
    'src/pages/Notas.tsx': ['const ponte = (window as any).ponte;', 'export default function Notas() {', "  const salvar = () => ponte.notas.salvar('oi');", "  localStorage.setItem('ultima', '1');", '  return <button onClick={salvar}>Salvar nota</button>;', '}'],
  });
  const s = analisar(arqs);
  igual(fios(s), ['api:notas:ler -le-> armazem:disco', 'api:notas:salvar -grava-> armazem:disco', 'tela:/notas -chama-> api:notas:salvar', 'tela:/notas -grava-> armazem:navegador'], 'Electron: tela, canal e disco');
  igual(fio(s, 'tela:/notas', 'chama', 'api:notas:salvar')?.gatilho, { t: 'clicar', x: 'Salvar nota' }, 'Electron: sabe o botão');
  provasBatem(s, arqs, 'Electron');
}

/* ---------- 9. quem importa um arquivo de rotas não herda as telas dos outros ---------- */
{
  const arqs = M({
    'package.json': JSON.stringify({ name: 'z', dependencies: { react: '19', 'react-router-dom': '7' } }),
    'src/rotas.tsx': ["import A from './A';", "import B from './B';", "export const rotas = [{ path: '/a', element: <A /> }, { path: '/b', element: <B /> }];"],
    'src/Menu.tsx': ["import { rotas } from './rotas';", 'export const Menu = () => <nav>{rotas.map((r) => <a key={r.path} href={r.path}>{r.path}</a>)}</nav>;'],
    'src/A.tsx': ["import { Menu } from './Menu';", "export default function A() { fetch('https://viacep.com.br/ws/1/json'); return <Menu />; }"],
    'src/B.tsx': ["import { Menu } from './Menu';", 'export default function B() { return <Menu />; }'],
  });
  const s = analisar(arqs);
  igual(fios(s), ['tela:/a -usa-> externo:viacep'], 'o menu que conhece todas as rotas não espalha o que cada tela usa');
}

/* ---------- 10. comparar dois momentos ---------- */
{
  const base = { 'package.json': JSON.stringify({ name: 'c', dependencies: { next: '15', '@prisma/client': '6' } }), 'prisma/schema.prisma': 'model Pedido {\n  id String @id\n}\n', 'db.ts': "import { PrismaClient } from '@prisma/client';\nexport const db = new PrismaClient();",
    'app/api/pedidos/route.ts': "import { db } from '../../../db';\nexport async function GET() {\n  return Response.json(await db.pedido.findMany());\n}" };
  const antes = analisar(M(base));
  const depois = analisar(M({ ...base, 'app/api/pedidos/route.ts': `${base['app/api/pedidos/route.ts']}\nexport async function DELETE() {\n  await db.pedido.deleteMany();\n  return new Response('');\n}`, 'app/page.tsx': "export default function P() { fetch('/api/pedidos'); return null; }" }));
  const d = comparar(antes, depois);
  igual(d.pecas, { entrou: ['tela:/', 'api:DELETE /api/pedidos'], saiu: [], mudou: [] }, 'o que entrou e o que saiu do sistema');
  igual(d.fios.entrou.map((f) => `${f.de} -${f.tipo}-> ${f.para}`).sort(), ['api:DELETE /api/pedidos -grava-> tabela:Pedido', 'tela:/ -chama-> api:GET /api/pedidos'], 'ligações novas');
  igual(comparar(antes, antes), { pecas: { entrou: [], saiu: [], mudou: [] }, fios: { entrou: [], saiu: [] }, semDestino: [] }, 'nada mudou: nada para mostrar');
  const mexeuLinha = analisar(M({ ...base, 'app/api/pedidos/route.ts': `// uma linha a mais\n${base['app/api/pedidos/route.ts']}` }));
  igual(comparar(antes, mexeuLinha).fios, { entrou: [], saiu: [] }, 'mudar de linha não é mudança no sistema');
}

/* ---------- 11. sem telas nem APIs: mostra as pastas e quem usa quem ---------- */
{
  const s = analisar(M({ 'package.json': '{"name":"lib"}', 'src/nucleo/a.ts': 'export const a = 1;', 'src/cli/b.ts': "import { a } from '../nucleo/a';\nconsole.log(a);" }));
  igual(fios(s), ['modulo:src/cli -usa-> modulo:src/nucleo'], 'biblioteca: vira mapa de pastas');
  igual(s.modo, 'pastas', 'e avisa que é esse o mapa');
  const vazio = analisar(new Map());
  igual([vazio.pecas, vazio.fios, vazio.lacunas], [[], [], []], 'pasta vazia não quebra');
}

/* ---------- 12. não travar com arquivo estranho ---------- */
{
  const t0 = Date.now();
  const s = analisar(M({ 'package.json': '{"dependencies":{"next":"15"}}', 'app/page.tsx': `export default function P() { return <p>${'{"a'.repeat(4000)}</p>; }`, 'lib/x.ts': '('.repeat(60000), 'lib/y.ts': `const s = \`${'a'.repeat(300000)}`, 'lib/z.ts': 'fetch('.repeat(5000) }));
  certo(Date.now() - t0 < 4000, 'arquivo malformado não trava', `${Date.now() - t0} ms`);
  certo(s.pecas.some((p) => p.id === 'tela:/'), 'e o resto do projeto continua lido');
}

/* ---------- 13. o que apareceu lendo sistemas de verdade ---------- */
{
  const pkg = JSON.stringify({ name: 'v', dependencies: { next: '15', '@prisma/client': '6' } });
  // Tentar de novo: a função chama a si mesma (no arquivo e dentro de outra função).
  const t0 = Date.now();
  const s = analisar(M({
    'package.json': pkg,
    'app/api/a/route.ts': 'export async function GET() { return new Response(); }', 'app/api/b/route.ts': 'export async function POST() { return new Response(); }',
    'lib/tenta.ts': 'export async function pede(url: string, op: any = {}, n = 3): Promise<any> {\n  const r = await fetch(url, op);\n  if (!r.ok && n) return pede(url, op, n - 1);\n  if (r.status === 429) return pede(url + "?x=1", op, n - 1);\n  return r.json();\n}',
    'app/page.tsx': "'use client';\nimport { pede } from '@/lib/tenta';\nexport default function P() {\n  const manda = async (u, n = 2) => { try { return await fetch(u, { method: 'POST' }); } catch { return manda(u, n - 1); } };\n  return <><button onClick={() => pede('/api/a')}>Ver</button><button onClick={() => manda('/api/b')}>Mandar</button></>;\n}",
  }));
  certo(Date.now() - t0 < 3000, 'função que chama a si mesma não trava', `${Date.now() - t0} ms`);
  igual(fios(s), ['tela:/ -chama-> api:GET /api/a', 'tela:/ -chama-> api:POST /api/b'], 'quem tenta de novo continua achando a API');

  // Funções dentro de funções: o ajudante mora ao lado da rota, e a fábrica devolve os métodos.
  const f = analisar(M({
    'package.json': JSON.stringify({ dependencies: { fastify: '5', '@prisma/client': '6' } }),
    'src/server.ts': "import Fastify from 'fastify';\nimport rotas from './rotas';\nconst app = Fastify();\napp.register(rotas, { prefix: '/v1' });\napp.listen({ port: 3000 });",
    'src/rotas.ts': "import { PrismaClient } from '@prisma/client';\nimport { criaCorreio } from './correio';\nexport default async function rotas(app) {\n  const db = new PrismaClient();\n  const correio = criaCorreio();\n  async function grava(dados) { return db.pedido.create({ data: dados }); }\n  app.get('/pedidos', async () => db.pedido.findMany());\n  app.post('/pedidos', async (req) => { const p = await grava(req.body); await correio.avisa(p); return p; });\n}",
    'src/correio.ts': "const API = 'https://api.resend.com';\nexport function criaCorreio() {\n  const pede = (c, b) => fetch(API + c, { method: 'POST', body: JSON.stringify(b) });\n  return { avisa: (p) => pede('/emails', p), lista: () => fetch('https://outro.exemplo.com/x') };\n}",
  }));
  igual(fios(f), ['api:GET /v1/pedidos -le-> tabela:Pedido', 'api:POST /v1/pedidos -grava-> tabela:Pedido', 'api:POST /v1/pedidos -usa-> externo:resend'], 'função de dentro: cada rota só leva o que ela mesma alcança');

  // import() na hora: componente preguiçoso, .then e await.
  const p = analisar(M({
    'package.json': JSON.stringify({ dependencies: { react: '19', 'react-router-dom': '7' } }),
    'src/App.tsx': "import { lazy } from 'react';\nimport { Routes, Route } from 'react-router-dom';\nconst Painel = lazy(() => import('./Painel'));\nexport default () => <Routes><Route path=\"/\" element={<Painel />} /></Routes>;",
    'src/Painel.tsx': "import { lazy } from 'react';\nconst Grafico = lazy(() => import('./Grafico').then((m) => ({ default: m.Grafico })));\nexport default function Painel() {\n  const baixa = async () => { const { exporta } = await import('./exporta'); exporta(); };\n  const abre = () => import('./outro').then((m) => m.liga());\n  const usa = async () => (await import('./outro')).desliga();\n  return <div><Grafico /><button onClick={baixa}>Baixar</button><button onClick={abre}>Ligar</button><button onClick={usa}>Desligar</button></div>;\n}",
    'src/Grafico.tsx': "export function Grafico() { fetch('https://api.graficos.com/v1'); return null; }\nexport function Nada() { fetch('https://nunca.exemplo.org'); return null; }",
    'src/exporta.ts': "export function exporta() { return fetch('https://api.planilhas.com/x'); }",
    'src/outro.ts': "export const liga = () => fetch('https://api.liga.io/x');\nexport const desliga = () => fetch('https://api.desliga.io/x');\nexport const nunca = () => fetch('https://nunca.exemplo.org');",
  }));
  igual(fios(p), ['tela:/ -usa-> externo:desliga', 'tela:/ -usa-> externo:graficos', 'tela:/ -usa-> externo:liga', 'tela:/ -usa-> externo:planilhas'], 'import() na hora: segue só o que é usado');
  igual(fio(p, 'tela:/', 'usa', 'externo:planilhas')?.gatilho, { t: 'clicar', x: 'Baixar' }, 'e ainda sabe o botão');

  // Electron: o canal usa um ajudante de dentro do setup, por um embrulho da rede do sistema.
  const e = analisar(M({
    'package.json': JSON.stringify({ main: 'main.cjs', dependencies: { react: '19', electron: '45' } }),
    'main.cjs': "const { ipcMain } = require('electron');\nrequire('./notion.cjs').setup();\nipcMain.handle('x:y', () => require('./disco.cjs').salva('a'));",
    'disco.cjs': "const fs = require('fs');\nmodule.exports = { salva: (t) => fs.writeFileSync('a', t), le: () => fs.readFileSync('a') };",
    'rede.cjs': "const { net } = require('electron');\nasync function busca(url, init) { return net.fetch(String(url), { credentials: 'omit', ...init }); }\nmodule.exports = { busca };",
    'notion.cjs': "const { ipcMain } = require('electron');\nconst { busca } = require('./rede.cjs');\nconst API = 'https://api.notion.com/v1';\nfunction setup() {\n  async function api(caminho, corpo) { const r = await busca(API + caminho, { method: corpo ? 'POST' : 'GET' }); return r.json(); }\n  ipcMain.handle('notion:base', (_e, id) => api(`/databases/${id}`));\n  ipcMain.handle('notion:nada', () => 1);\n}\nmodule.exports = { setup };",
    'preload.cjs': "const { contextBridge, ipcRenderer } = require('electron');\ncontextBridge.exposeInMainWorld('app', { base: (id) => ipcRenderer.invoke('notion:base', id), salva: () => ipcRenderer.invoke('x:y') });",
    'src/platform.ts': 'export const ponte: any = (window as unknown as { app?: any }).app;',
    'src/App.tsx': "import { ponte } from './platform';\nexport default function App() { return <button onClick={() => ponte!.base('1')}>Abrir base</button>; }",
  }));
  const n = analisar(M({ 'package.json': JSON.stringify({ dependencies: { next: '15' } }), 'app/api/ia/route.ts': "export async function POST() {\n  const Anthropic = require('@anthropic-ai/sdk');\n  const c = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });\n  await c.messages.create({});\n  const { default: Stripe } = await import('stripe');\n  const s = new Stripe(process.env.STRIPE_SECRET_KEY!);\n  await s.customers.create({});\n  await fetch('https://googleads.googleapis.com/v1/x');\n  return new Response();\n}" }));
  igual(fios(n), ['api:POST /api/ia -usa-> externo:anthropic', 'api:POST /api/ia -usa-> externo:google ads', 'api:POST /api/ia -usa-> externo:stripe'], 'pacote carregado na hora também conta');
  const q = analisar(M({ 'package.json': JSON.stringify({ dependencies: { next: '15' } }), 'app/api/r/route.ts': "export async function GET() { return fetch('https://googleads.googleapis.com/v1/x', { method: 'POST', body: JSON.stringify({ query: 'SELECT campaign.name FROM campaign' }) }); }" }));
  igual(fios(q), ['api:GET /api/r -usa-> externo:google ads'], 'consulta de outro serviço não vira tabela do banco');
  igual(n.pecas.find((x) => x.id === 'externo:anthropic')?.env, ['ANTHROPIC_API_KEY'], 'e diz o nome da chave que ele usa, nunca o valor');
  igual(fios(e), ['api:notion:base -usa-> externo:notion', 'api:x:y -grava-> armazem:disco', 'tela:/ -chama-> api:notion:base'], 'Electron: da tela ao serviço de fora');
}

/* ---------- 14. serviços recebidos por tipo, fábrica de rotas e tRPC ---------- */
{
  const s = analisar(M({
    'package.json': JSON.stringify({ dependencies: { hono: '4', '@prisma/client': '6' } }),
    'prisma/schema.prisma': 'model Projeto {\n  id String @id\n}\nmodel Nota {\n  id String @id\n}\n',
    'src/tipos.ts': "import type { Projetos } from './projetos';\nimport type { Avisos } from './avisos';\nexport interface Notas { cria(texto: string): Promise<void>; }\ninterface Base { avisos: Avisos }\nexport interface Deps extends Base {\n  projetos: Projetos;\n  notas?: Notas;\n  limite: number;\n}\nexport type Todas = Deps;",
    'src/projetos.ts': "import { PrismaClient } from '@prisma/client';\nexport class Projetos {\n  constructor(private readonly db: PrismaClient) {}\n  async pega(id: string) { return this.db.projeto.findUnique({ where: { id } }); }\n  async apaga(id: string) { return this.db.projeto.delete({ where: { id } }); }\n}",
    'src/notas.ts': "import { PrismaClient } from '@prisma/client';\nimport type { Notas } from './tipos';\nexport class NotasNoBanco implements Notas {\n  private db = new PrismaClient();\n  async cria(texto: string) { await this.db.nota.create({ data: { texto } }); }\n}\nexport class NotasFake implements Notas { async cria() {} }",
    'src/avisos.ts': "export type Avisos = ReturnType<typeof criaAvisos>;\nexport function criaAvisos(chave: string) { return { async manda(t: string) { await fetch('https://api.resend.com/emails', { method: 'POST' }); } }; }",
    'src/rotas.ts': "import { Hono } from 'hono';\nimport type { Todas } from './tipos';\nexport function rotasDeProjeto({ projetos, avisos }: Todas, op: { x: number }) {\n  const r = new Hono();\n  r.get('/:id', async (c) => c.json(await projetos.pega(c.req.param('id'))));\n  r.delete('/:id', async (c) => { await projetos.apaga(c.req.param('id')); await avisos.manda('foi'); return c.body(null); });\n  return r;\n}\nexport function rotasDeNota(app: Hono, deps: Todas) { app.post('/notas', async (c) => { await deps.notas!.cria('x'); return c.body(null); }); }",
    'src/index.ts': "import { Hono } from 'hono';\nimport { rotasDeProjeto, rotasDeNota } from './rotas';\nconst app = new Hono();\napp.route('/api/projetos', rotasDeProjeto({ projetos: criar(), avisos: criaAvisos(process.env.X!) }, { x: 1 }));\nrotasDeNota(app, {} as any);\nexport default app;",
  }));
  igual(fios(s), ['api:DELETE /api/projetos/:id -grava-> tabela:Projeto', 'api:DELETE /api/projetos/:id -usa-> externo:resend', 'api:GET /api/projetos/:id -le-> tabela:Projeto', 'api:POST /notas -grava-> tabela:Nota'], 'serviço recebido por tipo: segue a classe, a interface e o que a fábrica devolve');

  const t = analisar(M({
    'package.json': JSON.stringify({ dependencies: { next: '15', '@trpc/server': '11', '@trpc/react-query': '11', '@prisma/client': '6' } }),
    'tsconfig.json': '{ "compilerOptions": { "baseUrl": ".", "paths": { "~/*": ["./src/*"] } } }',
    'prisma/schema.prisma': 'model Post {\n  id String @id\n}\n',
    'src/server/db.ts': "import { PrismaClient } from '@prisma/client';\nexport const db = new PrismaClient();",
    'src/server/api/trpc.ts': "import { initTRPC } from '@trpc/server';\nimport { db } from '~/server/db';\nexport const createTRPCContext = async () => ({ db });\nconst t = initTRPC.context<typeof createTRPCContext>().create();\nexport const createTRPCRouter = t.router;\nexport const publicProcedure = t.procedure;\nexport const protectedProcedure = t.procedure.use(({ next }) => next());",
    'src/server/api/routers/post.ts': "import { createTRPCRouter, publicProcedure, protectedProcedure } from '~/server/api/trpc';\nexport const postRouter = createTRPCRouter({\n  ola: publicProcedure.query(() => 'oi'),\n  ultimo: protectedProcedure.input(z.object({ a: z.string() })).query(async ({ ctx }) => ctx.db.post.findFirst()),\n  cria: protectedProcedure\n    .input(z.object({ nome: z.string() }))\n    .mutation(async ({ ctx, input }) => ctx.db.post.create({ data: input })),\n});",
    'src/server/api/root.ts': "import { postRouter } from '~/server/api/routers/post';\nimport { createTRPCRouter } from '~/server/api/trpc';\nexport const appRouter = createTRPCRouter({ post: postRouter });\nexport type AppRouter = typeof appRouter;",
    'src/trpc/react.tsx': "'use client';\nimport { createTRPCReact } from '@trpc/react-query';\nimport type { AppRouter } from '~/server/api/root';\nexport const api = createTRPCReact<AppRouter>();",
    'src/trpc/server.ts': "import { createHydrationHelpers } from '@trpc/react-query/rsc';\nexport const { trpc: api, HydrateClient } = createHydrationHelpers<AppRouter>(caller, q);",
    'src/app/page.tsx': "import { api } from '~/trpc/server';\nimport { Novo } from './novo';\nexport default async function Home() { const u = await api.post.ultimo({ a: '1' }); return <Novo />; }",
    'src/app/novo.tsx': "'use client';\nimport { api } from '~/trpc/react';\nexport function Novo() {\n  const utils = api.useUtils();\n  const cria = api.post.cria.useMutation({ onSuccess: async () => { await utils.post.invalidate(); } });\n  return <form onSubmit={(e) => { e.preventDefault(); cria.mutate({ nome: 'x' }); }}><button type=\"submit\">Publicar</button></form>;\n}",
  }));
  igual(fios(t), ['api:post.cria -grava-> tabela:Post', 'api:post.ultimo -le-> tabela:Post', 'tela:/ -chama-> api:post.cria', 'tela:/ -chama-> api:post.ultimo'], 'tRPC: da tela ao banco');
  igual([t.pecas.find((p) => p.id === 'api:post.cria')?.guarda?.jeito, t.pecas.find((p) => p.id === 'api:post.ola')?.guarda], ['login', undefined], 'tRPC: protectedProcedure confere quem pede; publicProcedure não');
  igual(fio(t, 'tela:/', 'chama', 'api:post.cria')?.gatilho, { t: 'enviar', x: 'Publicar' }, 'tRPC: sabe o que dispara');
}

/* ---------- 15. o valor vale mais que o tipo escrito ao lado dele ---------- */
{
  const s = analisar(M({
    'package.json': JSON.stringify({ dependencies: { react: '19', electron: '40' } }),
    'electron/main.cjs': "const { ipcMain } = require('electron');\nconst fs = require('fs');\nipcMain.handle('notas:salvar', (_e, t) => { fs.writeFileSync('n.txt', t); });\nipcMain.handle('notas:ler', () => fs.readFileSync('n.txt'));",
    'electron/preload.cjs': "const { contextBridge, ipcRenderer } = require('electron');\ncontextBridge.exposeInMainWorld('ponte', { notas: { salvar: (t) => ipcRenderer.invoke('notas:salvar', t), ler: () => ipcRenderer.invoke('notas:ler') } });",
    'src/ponte.ts': "export interface Ponte { notas: { salvar(t: string): Promise<void>; ler: () => Promise<string> } }\ndeclare global { interface Window { ponte?: Ponte } }\nexport const ponte: Ponte | undefined = window.ponte;\nexport const notas: Ponte['notas'] = ponte!.notas;",
    'src/App.tsx': "import { ponte, type Ponte } from './ponte';\nexport default function App() {\n  const p: Ponte = ponte!;\n  const abre = async () => { await p.notas.ler(); };\n  return <div><button onClick={() => ponte?.notas.salvar('x')}>Salvar</button><button onClick={abre}>Abrir</button></div>;\n}",
  }));
  igual(fios(s).filter((f) => f.startsWith('tela:')), ['tela:/ -chama-> api:notas:ler', 'tela:/ -chama-> api:notas:salvar'], 'nome com tipo escrito: segue o que ele vale de verdade');
  const r = analisar(M({
    'package.json': JSON.stringify({ dependencies: { hono: '4' } }),
    'src/tipos.ts': "export interface Envio { manda(t: string): Promise<void> }",
    'src/a.ts': "import type { Envio } from './tipos';\nexport class PorEmail implements Envio { async manda(t: string) { await fetch('https://api.resend.com/emails', { method: 'POST' }); } }",
    'src/b.ts': "import type { Envio } from './tipos';\nexport class PorZap implements Envio { async manda(t: string) { await fetch('https://graph.facebook.com/v20/messages', { method: 'POST' }); } }",
    'src/c.ts': "import type { Envio } from './tipos';\nexport class EnvioFake implements Envio { async manda() { await fetch('https://api.stripe.com/v1/x'); } }",
    'src/index.ts': "import { Hono } from 'hono';\nimport type { Envio } from './tipos';\nexport function monta(app: Hono, envio: Envio) { app.post('/avisar', async (c) => { await envio.manda('oi'); return c.text('ok'); }); }",
  }));
  igual(r.fios.map((f) => `${f.para} ${f.selo}`).sort(), ['externo:facebook suposicao', 'externo:resend suposicao'], 'duas classes cumprem a interface: as duas aparecem como suposição, e a de mentira não');
}

/* ---------- 16. serviço com o banco guardado: getter, tipo do Drizzle, transação e Kysely ---------- */
{
  const s = analisar(M({
    'package.json': JSON.stringify({ dependencies: { hono: '4', 'drizzle-orm': '1', pg: '8', kysely: '1' } }),
    'src/db/schema.ts': "import { pgTable, uuid } from 'drizzle-orm/pg-core';\nexport const pedidos = pgTable('pedidos', { id: uuid() });\nexport const itens = pgTable('itens', { id: uuid() });\nexport const avisos = pgTable('avisos', { id: uuid() });",
    'src/db/client.ts': "import type { NodePgDatabase } from 'drizzle-orm/node-postgres';\nimport type pg from 'pg';\nimport * as schema from './schema';\nexport type Banco = NodePgDatabase<typeof schema> & { $client: pg.Pool };\nexport type Tx = Parameters<Parameters<Banco['transaction']>[0]>[0];",
    'src/pedidos.ts': "import { pedidos, itens, avisos } from './db/schema';\nimport type { Banco, Tx } from './db/client';\nasync function anota(tx: Banco | Tx, t: string) { await tx.insert(avisos).values({ t }); }\nexport class Pedidos {\n  constructor(private readonly deps: { banco: Banco }) {}\n  private get db(): Banco { return this.deps.banco; }\n  async lista() { return this.db.select().from(pedidos); }\n  async cria(x: unknown) { return this.db.transaction(async (tx) => { await tx.insert(itens).values(x); await anota(tx, 'novo'); }); }\n}",
    'src/rotas.ts': "import { Hono } from 'hono';\nimport { Kysely } from 'kysely';\nimport type { Pedidos } from './pedidos';\nconst k = new Kysely<any>({});\nexport function rotas(app: Hono, deps: { pedidos: Pedidos }) {\n  app.get('/pedidos', async (c) => c.json(await deps.pedidos.lista()));\n  app.post('/pedidos', async (c) => c.json(await deps.pedidos.cria({})));\n  app.get('/k', async (c) => c.json(await k.selectFrom('clientes as c').innerJoin('cidades', 'a', 'b').selectAll().execute()));\n  app.delete('/k', async (c) => c.json(await k.deleteFrom('clientes').execute()));\n}",
  }));
  igual(fios(s), ['api:DELETE /k -grava-> tabela:clientes', 'api:GET /k -le-> tabela:cidades', 'api:GET /k -le-> tabela:clientes', 'api:GET /pedidos -le-> tabela:pedidos', 'api:POST /pedidos -grava-> tabela:avisos', 'api:POST /pedidos -grava-> tabela:itens'], 'classe com o banco num getter, transação e Kysely');
}

/* ---------- 17. a rota aponta para uma função pelo nome; campo só com o tipo; o mesmo endereço em dois lugares ---------- */
{
  const s = analisar(M({
    'package.json': JSON.stringify({ dependencies: { hono: '4', 'drizzle-orm': '1', pg: '8' } }),
    'src/schema.ts': "import { pgTable, uuid } from 'drizzle-orm/pg-core';\nexport const pedidos = pgTable('pedidos', { id: uuid() });\nexport const sinais = pgTable('sinais', { id: uuid() });\nexport const clientes = pgTable('clientes', { id: uuid() });",
    'src/servico.ts': "import { pedidos, sinais } from './schema';\nimport type { NodePgDatabase } from 'drizzle-orm/node-postgres';\nexport class Pedidos {\n  private readonly db: NodePgDatabase;\n  private readonly chave?: string;\n  constructor(deps: { db: NodePgDatabase }) { this.db = deps.db; }\n  async cancela(id: string) { await this.db.delete(pedidos).where(id); }\n  async lista() { return this.db.select().from(pedidos); }\n  async sinal() { return this.db.insert(sinais).values({}); }\n}",
    'src/rotas.ts': "import { Hono, type Context } from 'hono';\nimport type { Pedidos } from './servico';\nimport { limite } from './limite';\nexport function rotas(app: Hono, servico: Pedidos, soVe: boolean) {\n  const cancela = async (c: Context) => { await servico.cancela(c.req.param('id')!); return c.body(null); };\n  app.post('/pedidos/:id/cancelar', cancela);\n  if (!soVe) app.post('/p/:id/cancelar', cancela);\n  app.post('/sinal', limite({ max: 1 }));\n  app.on(['GET', 'POST'], '/sinal', async (c) => { await servico.sinal(); return c.text('ok'); });\n}\nexport function lista(c: Context) { return c.text('x'); }",
    'src/limite.ts': "export const limite = (o: { max: number }) => async (c: any, next: any) => next();",
    'src/solto.js': "const express = require('express');\nconst { Pool } = require('pg');\nconst db = new Pool();\nconst app = express();\nasync function clientes(req, res) { res.json(await db.query('select * from clientes')); }\napp.get('/clientes', clientes);\nmodule.exports = app;",
  }));
  igual(fios(s), ['api:GET /clientes -le-> tabela:clientes', 'api:GET /sinal -grava-> tabela:sinais', 'api:POST /p/:id/cancelar -grava-> tabela:pedidos', 'api:POST /pedidos/:id/cancelar -grava-> tabela:pedidos', 'api:POST /sinal -grava-> tabela:sinais'], 'rota que aponta para uma função pelo nome');
}

/* ---------- 18. SQL que só está escrito, botão sem texto, mais de um botão e rotas encadeadas ---------- */
{
  const s = analisar(M({
    'package.json': JSON.stringify({ dependencies: { react: '19', 'react-router-dom': '7', express: '5', pg: '8' } }),
    'server/index.js': "const express = require('express');\nconst { Pool } = require('pg');\nconst db = new Pool();\nconst app = express();\nconst ads = async (path, body) => (await fetch(`https://googleads.googleapis.com/v21${path}`, { method: 'POST', body: JSON.stringify(body) })).json();\napp.get('/api/anuncios', async (req, res) => res.json(await ads('/search', { query: 'SELECT campaign.name FROM campaign WHERE x = 1' })));\napp.get('/api/clientes', async (req, res) => res.json(await db.query({ text: 'select * from clientes' })));\napp.get('/api/ver/:t', async (req, res) => res.json(await db.query(`select * from ${req.params.t}`)));\napp.post('/api/chave', async (req, res) => { const sql = 'insert into chaves (x) values ($1)'; await db.query(sql, [1]); res.end(); });",
    'src/main.tsx': "import { BrowserRouter, Routes, Route } from 'react-router-dom';\nimport { Consulta } from './Consulta';\nexport const App = () => <BrowserRouter><Routes><Route path=\"/consulta\" element={<Consulta />} /></Routes></BrowserRouter>;",
    'src/Consulta.tsx': "import { useEffect, useState } from 'react';\nexport function Consulta() {\n  const [sql, setSql] = useState('select * from exemplo');\n  const abre = (t) => setSql(`select * from ${t.nome}`);\n  const guarda = async (x) => { await fetch('/api/chave', { method: 'POST', body: x }); };\n  const carrega = () => fetch('/api/clientes').then((r) => r.json());\n  useEffect(() => { carrega(); }, []);\n  return <div>\n    <textarea value={sql} onChange={(e) => setSql(e.target.value)} placeholder=\"select * from pedidos where 1\" />\n    <button onClick={() => abre({ nome: 'x' })}>Abrir</button>\n    <button aria-label=\"Fechar\" onClick={() => guarda('')}>× ·</button>\n    <button onClick={() => guarda('1')}>Salvar chave</button>\n    <button onClick={() => guarda('1')}>{sql ? '›' : '}'}</button>\n    <button onClick={carrega}>Atualizar</button>\n  </div>;\n}",
  }));
  igual(s.pecas.filter((p) => p.tipo === 'tabela').map((p) => p.nome).sort(), ['chaves', 'clientes'], 'SQL só escrito na tela ou mandado a outro serviço não vira tabela');
  igual(s.lacunas.filter((l) => l.tipo === 'tabela').map((l) => `${l.arquivo}:${l.linha}`), ['server/index.js:8'], 'nome de tabela montado na hora vira "não deu para saber"');
  const g = (para) => { const f = s.fios.find((x) => x.para === para); return (f?.gatilhos ?? [f?.gatilho]).map((x) => `${x?.t} ${x?.x ?? ''}`.trim()); };
  igual(g('api:POST /api/chave'), ['clicar Fechar', 'clicar Salvar chave', 'clicar'], 'a mesma ligação guarda até três botões, e botão só com símbolo usa o nome de leitura');
  igual(g('api:GET /api/clientes'), ['abrir', 'clicar Atualizar'], 'ao abrir a tela e também no botão');
  const h = analisar(M({
    'package.json': JSON.stringify({ dependencies: { hono: '4', '@prisma/client': '6', elysia: '1' } }),
    'prisma/schema.prisma': 'model Pedido {\n  id Int @id\n}\nmodel Item {\n  id Int @id\n}',
    'src/db.ts': "import { PrismaClient } from '@prisma/client';\nexport const db = new PrismaClient();",
    'src/pedidos.ts': "import { Hono } from 'hono';\nimport { db } from './db';\nconst rotas = new Hono()\n  .get('/', async (c) => c.json(await db.pedido.findMany()))\n  .post('/', async (c) => c.json(await db.pedido.create({ data: {} })))\n  .get('/:id', async (c) => c.json(await db.pedido.findUnique({ where: { id: 1 } })));\nexport default rotas;",
    'src/itens.ts': "import { Hono } from 'hono';\nimport { db } from './db';\nexport const itens = () => new Hono().get('/', async (c) => c.json(await db.item.findMany())).delete('/:id', async (c) => c.json(await db.item.delete({ where: { id: 1 } })));",
    'src/index.ts': "import { Hono } from 'hono';\nimport pedidos from './pedidos';\nimport { itens } from './itens';\nimport { db } from './db';\nconst app = new Hono().basePath('/api');\nconst rotas = app.get('/saude', (c) => c.text('ok')).route('/pedidos', pedidos).route('/itens', itens()).get('/soma', async (c) => c.json(await db.item.count()));\nexport type Rotas = typeof rotas;\nexport default app;",
    'src/elysia.ts': "import { Elysia } from 'elysia';\nimport { db } from './db';\nnew Elysia().get('/e', () => db.item.findMany()).listen(3000);",
  }));
  igual(h.pecas.filter((p) => p.tipo === 'api').map((p) => p.nome).sort(), ['DELETE /api/itens/:id', 'GET /api/itens', 'GET /api/pedidos', 'GET /api/pedidos/:id', 'GET /api/saude', 'GET /api/soma', 'GET /e', 'POST /api/pedidos'], 'rotas encadeadas (Hono, Elysia)');
  igual(fios(h), ['api:DELETE /api/itens/:id -grava-> tabela:Item', 'api:GET /api/itens -le-> tabela:Item', 'api:GET /api/pedidos -le-> tabela:Pedido', 'api:GET /api/pedidos/:id -le-> tabela:Pedido', 'api:GET /api/soma -le-> tabela:Item', 'api:GET /e -le-> tabela:Item', 'api:POST /api/pedidos -grava-> tabela:Pedido'], 'cada rota encadeada com o banco dela');
}

/* ---------- 19. Python: o serviço que chega pelo tipo escrito ---------- */
{
  const s = analisar(M({
    'app/modelos.py': "from sqlalchemy.orm import DeclarativeBase\nclass Base(DeclarativeBase):\n    pass\nclass Pedido(Base):\n    __tablename__ = 'pedidos'\nclass Aviso(Base):\n    __tablename__ = 'avisos'",
    'app/servico.py': "from sqlalchemy import select\nfrom .modelos import Pedido, Aviso\nclass Pedidos:\n    def __init__(self, sessao):\n        self.sessao = sessao\n    def lista(self):\n        return self.sessao.execute(select(Pedido)).all()\n    def avisa(self, t):\n        self.sessao.add(Aviso(texto=t))",
    'app/main.py': "from fastapi import FastAPI, Depends\nfrom typing import Annotated, Optional\nfrom .servico import Pedidos\napp = FastAPI()\ndef fecha(servico: Pedidos, t: str):\n    servico.avisa(t)\n@app.get('/pedidos')\ndef lista(servico: Annotated[Pedidos, Depends()]):\n    return servico.lista()\n@app.post('/fechar')\ndef fechar(servico: Pedidos = Depends()):\n    fecha(servico, 'x')\n@app.post('/talvez')\ndef talvez(servico: Optional[Pedidos] = None):\n    servico.avisa('y')\n@app.post('/ou')\ndef ou(servico: 'Pedidos | None' = None):\n    servico.avisa('y')",
  }));
  igual(fios(s), ['api:GET /pedidos -le-> tabela:pedidos', 'api:POST /fechar -grava-> tabela:avisos', 'api:POST /ou -grava-> tabela:avisos', 'api:POST /talvez -grava-> tabela:avisos'], 'Python: parâmetro com o tipo da classe');
}

/* ---------- 20. Drizzle com nome próprio de tabela, Prisma gerado dentro do projeto ---------- */
{
  const s = analisar(M({
    'package.json': JSON.stringify({ dependencies: { next: '15', 'drizzle-orm': '1', postgres: '3' } }),
    'tsconfig.json': JSON.stringify({ compilerOptions: { paths: { '~/*': ['./src/*'] } } }),
    'src/db/base.ts': "import { pgTableCreator, pgSchema } from 'drizzle-orm/pg-core';\nexport const createTable = pgTableCreator((nome) => `loja_${nome}`);\nexport const interno = pgSchema('interno');",
    'src/db/schema.ts': "import { createTable, interno } from './base';\nexport const pedidos = createTable(\n  'pedido',\n  (d) => ({\n    id: d.integer().primaryKey(),\n    dono: d.varchar({ length: 9 }).references(() => pessoas.id),\n  }),\n  (t) => [t.id],\n);\nexport const pessoas = createTable('pessoa', (d) => ({ id: d.integer(), nome: d.text() }));\nexport const logs = interno.table('log', { id: 1 });",
    'src/db/index.ts': "import { drizzle } from 'drizzle-orm/postgres-js';\nimport postgres from 'postgres';\nimport * as schema from './schema';\nexport const db = drizzle(postgres('x'), { schema });",
    'app/api/p/route.ts': "import { db } from '~/db';\nimport { pedidos, logs } from '~/db/schema';\nexport async function GET() { return Response.json(await db.query.pedidos.findMany()); }\nexport async function POST() { await db.insert(pedidos).values({}); await db.insert(logs).values({}); return new Response(); }",
  }));
  igual(s.pecas.filter((p) => p.tipo === 'tabela').map((p) => `${p.nome} ${(p.campos ?? []).map((c) => c.nome).join(',')}`).sort(), ['interno.log id', 'loja_pedido id,dono', 'loja_pessoa id,nome'], 'Drizzle: o nome que a tabela tem no banco');
  igual(fios(s), ['api:GET /api/p -le-> tabela:loja_pedido', 'api:POST /api/p -grava-> tabela:interno.log', 'api:POST /api/p -grava-> tabela:loja_pedido', 'tabela:loja_pedido -aponta-> tabela:loja_pessoa'], 'Drizzle: ligações com o nome do banco');
  const p = analisar(M({
    'package.json': JSON.stringify({ dependencies: { next: '15', '@prisma/client': '6' } }),
    'prisma/schema.prisma': 'model Pedido {\n  id Int @id\n}',
    'src/lib/db.ts': "import { PrismaClient } from '../../generated/prisma';\nconst cria = () => new PrismaClient({ log: ['error'] });\nconst g = globalThis as unknown as { prisma: ReturnType<typeof cria> | undefined };\nexport const db = g.prisma ?? cria();",
    'app/api/p/route.ts': "import { db } from '@/lib/db';\nexport async function GET() { return Response.json(await db.pedido.findMany()); }",
  }));
  igual(fios(p), ['api:GET /api/p -le-> tabela:Pedido'], 'Prisma gerado numa pasta do projeto');
}

/* ---------- 21. o que mudou dentro de uma peça: conferência de login, colunas, regras da tabela ---------- */
{
  const base = {
    'package.json': JSON.stringify({ dependencies: { next: '15', '@supabase/supabase-js': '2', '@clerk/nextjs': '6' } }),
    'lib/db.ts': "import { createClient } from '@supabase/supabase-js';\nexport const db = createClient('a', 'b');",
    'supabase/migrations/1.sql': 'create table pedidos (id uuid primary key, total numeric, velho text);\ncreate table abertos (id int);',
    'app/api/p/route.ts': "import { auth } from '@clerk/nextjs/server';\nimport { db } from '@/lib/db';\nexport async function POST() { const { userId } = await auth(); if (!userId) return new Response('', { status: 401 }); await db.from('pedidos').insert({}); return new Response(); }\nexport async function GET() { return Response.json(await db.from('pedidos').select()); }",
  };
  const depois = { ...base,
    'supabase/migrations/1.sql': 'create table pedidos (id uuid primary key, total numeric, desconto numeric);\ncreate table abertos (id int);\nalter table abertos enable row level security;',
    'app/api/p/route.ts': "import { auth } from '@clerk/nextjs/server';\nimport { db } from '@/lib/db';\n\nexport async function POST() { await db.from('pedidos').insert({}); return new Response(); }\nexport async function GET() { const { userId } = await auth(); if (!userId) return new Response('', { status: 401 }); return Response.json(await db.from('pedidos').select()); }" };
  const a = analisar(M(base)), b = analisar(M(depois)), d = comparar(a, b);
  igual([d.pecas.entrou, d.pecas.saiu, d.fios], [[], [], { entrou: [], saiu: [] }], 'nenhuma peça nem ligação mudou');
  igual(d.pecas.mudou, [{ id: 'api:POST /api/p', guarda: 'saiu' }, { id: 'api:GET /api/p', guarda: 'entrou' }, { id: 'tabela:pedidos', campos: { entrou: ['desconto'], saiu: ['velho'] } }, { id: 'tabela:abertos', rls: 'entrou' }], 'o que mudou dentro de cada peça');
  igual(comparar(a, a).pecas.mudou, [], 'igual a si mesmo');
}

/* ---------- 22. a chamada que ficou sem destino: quem chama, em que momento, e se já era assim ---------- */
{
  const tela = (corpo) => `'use client';\nexport default function Pedidos() {\n${corpo}\n}`, vazio = 'export async function GET() { return new Response(); }', posta = vazio.replace('GET', 'POST');
  const base = {
    'package.json': JSON.stringify({ dependencies: { next: '15' } }),
    'app/pedidos/page.tsx': tela("  const salvar = () => fetch('/api/pedidos', { method: 'POST' });\n  return <button onClick={salvar}>Salvar</button>;"),
    'app/api/pedidos/route.ts': posta, 'app/api/outra/route.ts': vazio,
  };
  const le = (o) => analisar(M(o)), sem = (o, ...l) => Object.fromEntries(Object.entries(o).filter(([k]) => !l.includes(k)));
  const compara = (a, b) => comparar(le(a), le(b)), curto = (d) => d.semDestino.map((x) => `${x.de} ${x.nova ? 'nova' : 'era'} ${x.para ?? '-'} ${x.endereco} ${x.prova.arquivo}:${x.prova.linha}`);

  const semApi = sem(base, 'app/api/pedidos/route.ts'), s = le(semApi);
  igual(s.lacunas.map((l) => [l.tipo, l.endereco, l.quem]), [['sem-destino', 'POST /api/pedidos', [{ id: 'tela:/pedidos', gatilhos: [{ t: 'clicar', x: 'Salvar' }] }]]], 'a lacuna diz que tela chama e em que momento');
  const d = compara(base, semApi);
  igual(curto(d), ['tela:/pedidos era api:POST /api/pedidos POST /api/pedidos app/pedidos/page.tsx:3'], 'a API saiu e a tela ainda chama, com o lugar de agora');
  igual(d.semDestino[0].prova.trecho, "const salvar = () => fetch('/api/pedidos', { method: 'POST' });", 'e a linha escrita');
  igual(d.semDestino[0].gatilhos, [{ t: 'clicar', x: 'Salvar' }], 'e o momento');

  igual(curto(compara(base, { ...semApi, 'app/pedidos/page.tsx': tela('  return null;') })), [], 'a chamada saiu junto com a API: nada ficou solto');
  igual(curto(compara(semApi, { ...semApi, 'app/pedidos/page.tsx': `// uma linha\n${semApi['app/pedidos/page.tsx']}` })), [], 'já não tinha destino antes: não é novidade');
  igual(curto(compara(base, { ...base, 'app/api/pedidos/route.ts': vazio.replace('GET', 'PUT') })), ['tela:/pedidos era api:POST /api/pedidos POST /api/pedidos app/pedidos/page.tsx:3'], 'a API trocou de método e a tela não');
  igual(curto(compara(base, { ...sem(base, 'app/api/pedidos/route.ts'), 'app/api/compras/route.ts': posta })), ['tela:/pedidos era api:POST /api/pedidos POST /api/pedidos app/pedidos/page.tsx:3'], 'a API trocou de endereço e a tela não');
  igual(curto(compara(base, { ...sem(base, 'app/api/pedidos/route.ts'), 'app/api/compras/route.ts': posta, 'app/pedidos/page.tsx': base['app/pedidos/page.tsx'].replace('/api/pedidos', '/api/compras') })), [], 'as duas trocaram juntas');
  igual(curto(compara(base, { ...base, 'app/pedidos/page.tsx': tela("  const salvar = () => { fetch('/api/pedidos', { method: 'POST' }); fetch('/api/frete'); };\n  return <button onClick={salvar}>Salvar</button>;") })), ['tela:/pedidos nova - GET /api/frete app/pedidos/page.tsx:3'], 'chamada nova para um endereço que não existe');

  // O componente continua no projeto, mas a tela não usa mais: o texto da chamada ainda está lá, e ninguém chama.
  const botao = { ...base, 'app/pedidos/Botao.tsx': base['app/pedidos/page.tsx'].replace('Pedidos', 'Botao'), 'app/pedidos/page.tsx': "import Botao from './Botao';\nexport default function Pedidos() { return <Botao />; }" };
  igual(curto(compara(botao, sem(botao, 'app/api/pedidos/route.ts'))), ['tela:/pedidos era api:POST /api/pedidos POST /api/pedidos app/pedidos/Botao.tsx:3'], 'a chamada mora num componente da tela');
  igual(curto(compara(botao, { ...sem(botao, 'app/api/pedidos/route.ts'), 'app/pedidos/page.tsx': 'export default function Pedidos() { return null; }' })), [], 'componente que a tela deixou de usar não conta como chamada dela');

  // Com pedaço variável no endereço, e duas chamadas na mesma linha.
  const varia = { ...base, 'app/pedidos/page.tsx': tela("  const abrir = (id) => Promise.all([fetch(`/api/pedidos/${id}`), fetch(`/api/pedidos/${id}/itens`)]);\n  return <button onClick={() => abrir(1)}>Abrir</button>;"), 'app/api/pedidos/[id]/route.ts': vazio, 'app/api/pedidos/[id]/itens/route.ts': vazio };
  igual(curto(compara(varia, sem(varia, 'app/api/pedidos/[id]/route.ts', 'app/api/pedidos/[id]/itens/route.ts'))), ['tela:/pedidos era api:GET /api/pedidos/[id] GET /api/pedidos/* app/pedidos/page.tsx:4', 'tela:/pedidos era api:GET /api/pedidos/[id]/itens GET /api/pedidos/*/itens app/pedidos/page.tsx:4'], 'endereço com pedaço variável, e duas chamadas na mesma linha (a prova é onde o valor é dado, como nas ligações)');

  // A tela trocou de endereço e a API saiu no mesmo trabalho.
  igual(curto(compara(base, { ...sem(base, 'app/api/pedidos/route.ts', 'app/pedidos/page.tsx'), 'app/compras/page.tsx': base['app/pedidos/page.tsx'] })), ['tela:/compras nova api:POST /api/pedidos POST /api/pedidos app/compras/page.tsx:3'], 'tela nova que chama o que acabou de sair');

  // O link para uma tela que saiu.
  const link = { ...base, 'app/page.tsx': "import Link from 'next/link';\nexport default function Inicio() { return <Link href=\"/pedidos\">Pedidos</Link>; }" };
  igual(compara(link, sem(link, 'app/pedidos/page.tsx')).semDestino.map((x) => [x.de, x.para, x.endereco, x.tela]), [['tela:/', 'tela:/pedidos', '/pedidos', true]], 'o link continua na tela, e o destino saiu');

  // A moldura (o que está em volta de todas as telas) só aparece quando chama alguma coisa: uma chamada sem destino conta.
  const mold = { ...base, 'app/layout.tsx': "'use client';\nexport default function Layout({ children }) { fetch('/api/outra'); return <div>{children}</div>; }" }, dm = compara(mold, sem(mold, 'app/api/outra/route.ts'));
  igual([dm.pecas.saiu, curto(dm)], [['api:GET /api/outra'], ['moldura:/ era api:GET /api/outra GET /api/outra app/layout.tsx:2']], 'a moldura não some porque a API que ela chama saiu');

  // Electron: o canal que saiu; e o canal que nunca existiu.
  const el = { 'package.json': JSON.stringify({ main: 'main.cjs', dependencies: { react: '19', 'react-router-dom': '7', electron: '45' } }),
    'main.cjs': "const { ipcMain } = require('electron');\nipcMain.handle('notas:ler', () => 1);\nipcMain.handle('notas:salvar', () => 2);",
    'preload.cjs': "const { contextBridge, ipcRenderer } = require('electron');\ncontextBridge.exposeInMainWorld('ponte', { ler: () => ipcRenderer.invoke('notas:ler'), salvar: (t) => ipcRenderer.invoke('notas:salvar', t) });",
    'src/App.tsx': "import { Routes, Route } from 'react-router-dom';\nimport Notas from './Notas';\nexport default function App() { return <Routes><Route path=\"/notas\" element={<Notas />} /></Routes>; }",
    'src/Notas.tsx': "export default function Notas() { return <button onClick={() => window.ponte.salvar('a')}>Guardar</button>; }" };
  const de = compara(el, { ...el, 'main.cjs': el['main.cjs'].replace("\nipcMain.handle('notas:salvar', () => 2);", '') });
  igual(de.semDestino.map((x) => [x.de, x.para, x.endereco, x.gatilhos]), [['tela:/notas', 'api:notas:salvar', 'notas:salvar', [{ t: 'clicar', x: 'Guardar' }]]], 'Electron: o canal saiu do processo principal e a tela ainda chama');

  // Horário marcado que chama uma API que saiu.
  const cron = { ...base, 'vercel.json': JSON.stringify({ crons: [{ path: '/api/outra', schedule: '0 3 * * *' }] }) };
  igual(compara(cron, sem(cron, 'app/api/outra/route.ts')).semDestino.map((x) => [x.de.split(':')[0], x.para, x.endereco]), [['tarefa', 'api:GET /api/outra', '/api/outra']], 'a tarefa com hora marcada também conta');

  // Endereço que começa com algo de fora: só conta quando antes havia destino aqui.
  const fora = { ...base, 'app/pedidos/page.tsx': tela("  const salvar = () => fetch(`${process.env.NEXT_PUBLIC_API}/api/pedidos`, { method: 'POST' });\n  return <button onClick={salvar}>Salvar</button>;") };
  igual([curto(compara(fora, sem(fora, 'app/api/pedidos/route.ts'))).length, curto(compara(sem(base, 'app/api/pedidos/route.ts', 'app/pedidos/page.tsx'), sem(fora, 'app/api/pedidos/route.ts'))).length], [1, 0], 'começo do endereço que vem de fora: só quando antes tinha destino');
}

/* ---------- 22b. canal do Electron com começo fixo: h('ler', …) registra `notas:ler` ---------- */
{
  const el = (main) => fios(analisar(M({ 'package.json': JSON.stringify({ main: 'main.cjs', dependencies: { react: '19', 'react-router-dom': '7', electron: '45' } }), 'main.cjs': main,
    'preload.cjs': "const { contextBridge, ipcRenderer } = require('electron');\ncontextBridge.exposeInMainWorld('ponte', { ler: () => ipcRenderer.invoke('notas:ler') });",
    'src/App.tsx': "import { Routes, Route } from 'react-router-dom';\nimport Notas from './Notas';\nexport default function App() { return <Routes><Route path=\"/notas\" element={<Notas />} /></Routes>; }",
    'src/Notas.tsx': "export default function Notas() { return <button onClick={() => window.ponte.ler()}>Ler</button>; }" })));
  const com = (nome) => `const { ipcMain } = require('electron');\nconst fs = require('node:fs');\nfunction setup() {\n  const h = (nome, fn) => ipcMain.handle(${nome}, (e, ...a) => { confere(e); return fn(...a); });\n  h('ler', () => fs.readFileSync('notas.txt', 'utf8'));\n}\nsetup();`;
  const quer = ['api:notas:ler -le-> armazem:disco', 'tela:/notas -chama-> api:notas:ler'];
  igual(el(com('`notas:${nome}`')), quer, 'com crase');
  igual(el(com("'notas:' + nome")), quer, 'com soma');
  igual(el(com("nome.replace('x', 'y')")).length, 0, 'nome que passa por uma conta não é adivinhado');
  const laco = (o) => el(`const { ipcMain } = require('electron');\nconst fs = require('node:fs');\n${o}`);
  igual(laco("for (const nome of ['notas:ler', 'notas:apagar']) ipcMain.handle(nome, () => fs.readFileSync('notas.txt', 'utf8'));"), ['api:notas:apagar -le-> armazem:disco', ...quer], 'nomes escritos numa lista e registrados num laço');
  igual(laco("const h = (n, f) => ipcMain.handle(`notas:${n}`, f);\nfor (const nome of ['ler', 'apagar']) { h(nome, () => fs.readFileSync('notas.txt', 'utf8')); }"), ['api:notas:apagar -le-> armazem:disco', ...quer], 'laço com chaves e começo fixo');
  igual(laco("for (const nome of ['notas:ler']) { console.log(nome); }\nfunction outra(nome) { ipcMain.handle(nome, () => 1); }"), [], 'o mesmo nome fora do laço não é a mesma coisa');
}

/* ---------- 23. a definição de uma tabela saiu ou entrou, e o código continua usando ---------- */
{
  const base = { 'package.json': JSON.stringify({ dependencies: { next: '15', '@supabase/supabase-js': '2' } }), 'lib/db.ts': "import { createClient } from '@supabase/supabase-js';\nexport const db = createClient('a', 'b');",
    'supabase/migrations/1.sql': 'create table pedidos (id int);', 'supabase/migrations/2.sql': 'create table cupons (id int, codigo text);',
    'app/api/cupons/route.ts': "import { db } from '@/lib/db';\nexport async function GET() { return Response.json(await db.from('cupons').select()); }" };
  const sem = { ...base }; delete sem['supabase/migrations/2.sql'];
  const a = analisar(M(base)), b = analisar(M(sem)), solta = analisar(M({ ...base, 'supabase/migrations/3.sql': 'drop table cupons;' }));
  igual([comparar(a, b).pecas, comparar(b, a).pecas], [{ entrou: [], saiu: [], mudou: [{ id: 'tabela:cupons', definicao: 'saiu' }] }, { entrou: [], saiu: [], mudou: [{ id: 'tabela:cupons', definicao: 'entrou' }] }], 'a tabela continua sendo usada, e a definição saiu (ou entrou)');
  igual(comparar(a, solta).pecas.mudou, [{ id: 'tabela:cupons', definicao: 'saiu' }], 'uma migração que apaga a tabela também conta');
}

/* ---------- import que começa com "/" (a pasta public, ou a raiz do Vite) não é um pacote de fora ---------- */
{
  const pk = (d) => JSON.stringify({ name: 'vite-project', dependencies: d, devDependencies: { vite: '6' } });
  const lido = (o) => { try { return analisar(M(o)).pecas.map((p) => `${p.tipo} ${p.rota ?? p.nome}`).sort(); } catch (e) { return `quebrou: ${e.message}`; } };
  // o projeto React que o create-vite criava até a versão 8: o desenho do Vite vem de "/vite.svg"
  igual(lido({ 'package.json': pk({ react: '19', 'react-dom': '19' }), 'src/main.jsx': "import { createRoot } from 'react-dom/client'\nimport App from './App.jsx'\ncreateRoot(document.getElementById('root')).render(<App />)",
    'src/App.jsx': "import { useState } from 'react'\nimport reactLogo from './assets/react.svg'\nimport viteLogo from '/vite.svg'\nfunction App() { const [n, setN] = useState(0)\n return (<><img src={viteLogo} /><img src={reactLogo} /><button onClick={() => setN((c) => c + 1)}>{n}</button></>) }\nexport default App" }), ['tela /'], 'o projeto React de fábrica do Vite é lido');
  igual(lido({ 'package.json': pk({ vue: '3' }), 'src/App.vue': "<script setup>\nimport Ola from './components/Ola.vue'\nimport logo from '/vite.svg'\n</script>\n<template><img :src=\"logo\" /><Ola /></template>", 'src/components/Ola.vue': '<template><h1>Oi</h1></template>' }), ['tela /'], 'e um projeto Vue que importa do mesmo jeito também');
  // o que a tela usa de lá não é achado, e o resto dela continua sendo lido
  const usa = (corpo, topo) => lido({ 'package.json': pk({ react: '19', 'react-router-dom': '7' }), 'src/App.tsx': `${topo}\nimport { Routes, Route } from 'react-router-dom';\nfunction A() { ${corpo} }\nexport default function App() { return <Routes><Route path="/a" element={<A />} /></Routes>; }` });
  for (const [topo, corpo] of [["import Logo from '/logo.svg?react';", 'return <Logo />;'], ["import { Botao } from '/src/ui/Botao';", 'return <Botao />;'], ["import { api } from '/lib/api';", 'const [d] = [api.get()]; return <p>{d}</p>;'], ["import { carrega } from '/lib/api';", 'useEffect(() => { carrega(); }, []); return <p>a</p>;'], ["import { salvar } from '/lib/salvar';", 'return <button onClick={salvar}>Salvar</button>;'], ["import x from '';", 'return <button onClick={x}>{x()}</button>;'], ["import * as tudo from '/';", 'return <tudo.A b={tudo.c()} />;']]) igual(usa(corpo, topo), ['tela /a'], `${topo} não derruba a leitura`);
}

for (const e of erros) console.log(e);
console.log(`por-dentro-dados: ${ok} ok, ${erros.length} falha(s)`);
process.exit(erros.length ? 1 : 0);
