// Projeto de código de mentira, gravado numa pasta temporária: Next.js, Prisma e Stripe, do tamanho certo para os
// testes do modo desenvolvedor. Quem usa: devmode-0.13, devlive-0.14.
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

export const ARQUIVOS = {
  'package.json': JSON.stringify({ name: 'loja', dependencies: { next: '15', react: '19', '@prisma/client': '6', stripe: '17' }, scripts: { dev: 'next dev' } }),
  'app/page.tsx': 'import Link from "next/link";\nexport default function Inicio() {\n  return <main><h1>Loja</h1><Link href="/pedidos">Pedidos</Link></main>;\n}\n',
  'app/pedidos/page.tsx': 'export default function Pedidos() {\n  return <main><h1>Pedidos</h1><table></table><a href="/pedidos/1">Abrir</a></main>;\n}\n',
  'app/pedidos/[id]/page.tsx': 'export default function Pedido() {\n  return <main><h1>Pedido</h1><button>Pagar</button></main>;\n}\n',
  'app/api/pedidos/route.ts': 'import { prisma } from "../../../lib/db";\nexport async function GET() {\n  return Response.json(await prisma.pedido.findMany());\n}\nexport async function POST(req: Request) {\n  return Response.json(await prisma.pedido.create({ data: await req.json() }));\n}\n',
  'lib/db.ts': 'import { PrismaClient } from "@prisma/client";\nexport const prisma = new PrismaClient();\n',
  'prisma/schema.prisma': 'model Pedido {\n  id String @id\n  total Decimal\n  clienteId String\n}\nmodel Cliente {\n  id String @id\n  nome String\n}\n',
};

/** Grava os arquivos e devolve a pasta. */
export function gravarProjeto(arquivos = ARQUIVOS) {
  const raiz = mkdtempSync(join(tmpdir(), 'trama-loja-'));
  for (const [f, t] of Object.entries(arquivos)) { mkdirSync(dirname(join(raiz, f)), { recursive: true }); writeFileSync(join(raiz, f), t); }
  return raiz;
}
/** O mapa que o app faria desta pasta (electron/devmap.cjs). */
export const lerProjeto = (raiz) => createRequire(import.meta.url)('../electron/devmap.cjs').scan(raiz);
