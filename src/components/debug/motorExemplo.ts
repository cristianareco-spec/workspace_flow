/**
 * O motor de exemplo: responde como o de verdade (electron/debug.cjs), com o que ele trouxe de uma loja inventada
 * (public/debug-exemplo, feito por tests/apoio/debug-exemplo.cjs). Serve à versão web, que não abre janela escondida, e ao
 * "Ver um exemplo" do app. Nada sai daqui e nada é guardado: fechou, o exemplo recomeça.
 */
import { rotaDe } from '../../data/debug/saude';
import type { ConfigDebug, MotorDebug, Prova, Sistema } from '../../data/debug/tipos';

export const EXEMPLO = 'exemplo';
type Pacote = { casa: string; antes: Record<string, Prova>; depois: Record<string, Prova> };
/** Os arquivos ficam ao lado da página: na raiz do site, e na pasta do app instalado (file://). */
export const arquivoDoExemplo = (f: string) => (window.location.protocol === 'file:' ? new URL(`debug-exemplo/${f}`, window.location.href.split('#')[0]) : new URL(`/debug-exemplo/${f}`, window.location.origin)).href;
let pacote: Promise<Pacote> | null = null;
const abre = () => (pacote ??= fetch(arquivoDoExemplo('provas.json')).then((r) => { if (!r.ok) throw new Error('O exemplo não abriu.'); return r.json() as Promise<Pacote>; }).catch((e) => { pacote = null; throw e; }));
const foto = async (k: string, qual: 'mini' | 'inteira') => { const r = await fetch(arquivoDoExemplo(`${k}${qual === 'mini' ? '-p' : ''}.jpg`)); return r.ok ? new Uint8Array(await r.arrayBuffer()) : null; };
const dorme = (ms: number) => new Promise((r) => { setTimeout(r, ms); });

let sistema: Sistema = { id: EXEMPLO, nome: 'Loja de exemplo', url: 'http://staging.loja.test/', ambiente: 'teste', liberados: [], limite: 60, lembrar: false }, resultado: string | null = null, config: ConfigDebug = { guardar: 'cifrado', fotos: true };
const valendo = new Set<string>(), consertadas = new Set<string>();
/** No exemplo o conserto já existe: pedir faz a próxima visita a estes endereços (o da tela, e não a chave dela) trazer a versão consertada. */
export async function consertarExemplo(urls: string[]) { const p = await abre(); for (const u of urls) { const c = rotaDe({ url: u }); if (p.depois[c]) consertadas.add(c); } }
export const recomecarExemplo = () => { consertadas.clear(); resultado = null; };

export const motorExemplo: MotorDebug = {
  estado: async () => ({ protegido: true, config, sistemas: [sistema] }),
  config: async (c) => (config = c),
  guardar: async (s) => (sistema = { ...s, url: sistema.url, visto: sistema.visto }),
  apagar: async () => { recomecarExemplo(); }, esvaziar: async () => { recomecarExemplo(); },
  entrada: async () => ({ particao: '', url: sistema.url }), entradaOlhar: async () => ({ pede: '', url: sistema.url, recusou: false }), entrou: async () => undefined, porteiro: async () => undefined, sair: async () => undefined,
  comecar: async () => { await abre(); const vez = crypto.randomUUID(); valendo.add(vez); return { vez, vias: 2, limite: sistema.limite }; },
  visitar: async (vez, url) => {
    const p = await abre(), c = rotaDe({ url }), x = (consertadas.has(c) && p.depois[c]) || p.antes[c]; await dorme(Math.min(1500, Math.max(650, x?.ms ?? 700)));
    if (!valendo.has(vez)) throw new Error('A visita parou.'); if (!x) return { url, quando: Date.now(), ms: 300, status: 404, foi: url, links: [], erros: [], avisos: [], pedidos: [], arquivos: [], segurados: [], chaves: [] };
    const mini = x.foto && config.fotos ? await foto(x.foto, 'mini') : null; return { ...x, quando: Date.now(), ...(mini ? { mini } : { foto: undefined }) };
  },
  parar: async (vez) => { valendo.delete(vez); },
  foto: async (_id, k, qual) => foto(k, qual),
  resultado: async () => resultado,
  apiLer: async () => ({ olhei: 0 }), apiChave: async () => '', apiChamar: async () => { throw new Error('A visita parou.'); },
  guardarResultado: async (_id, json) => { resultado = json; const visto = Date.now(); sistema = { ...sistema, visto }; return { onde: 'memoria', visto }; },
};
