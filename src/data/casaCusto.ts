/**
 * Quanto custa a casa, peça por peça.
 *
 * O levantamento sai da mesma geometria que se vê na tela: cada parede vira blocos, argamassa, reboco e pintura;
 * cada pilar vira concreto, aço e forma; cada cômodo vira piso, forro, pontos elétricos. Todo uso de material fica
 * preso à peça que o causou, então dá para clicar numa parede e ver o preço dela.
 *
 * Os preços são de REFERÊNCIA (reais, ordem de grandeza de 2026) e podem ser trocados um a um. A régua é pública:
 * SINAPI/IBGE e CUB/Sinduscon, nas constantes abaixo. Não substitui cotação nem o projeto de um engenheiro.
 */
import { conv } from './build';
import {
  abertosDe, acessoDosComodos, aguasDe, alturaDe, ambientes, analisar, apoioDaEmpena, areaDe, areaTelhado, areasDaCasa, areasDoNivel, alturaDaEscada, atravessado, caixaDaEscada, caixaGirada, comBeiral, compDe, contornoAcima, contornos, dentroDe, dist, divisas, emBalanco, ESP_LAJE, escadaMedidas, fechaCaminho, espDe, foraDoLote, forroDe, inserirParede, integrados, JANELAS, ladosDaAbertura, MOVEIS, naFace, naLinha, nivelDeComodos, noCaminho, noTrecho, novaAbertura, patamaresDaEscada, PAREDES, PILARES, PORTAS_DA_RUA, PRECO_MAX, recorte, seCruzam, pontasComBeiral, pontasLivres, pontasNaPlanta, PORTAS, semAba, semCobertura, semJanela, semTeto, semVao, sobraDoTelhado, subidas, TELHAS, temEstrutura, vagoEm, vaosDe, visto,
  type Abertura, type Casa, type Lado, type ModeloPilar, type ModeloPorta, type Movel, type Nivel, type Padrao, type Parede, type Pt, type Regiao, type Telhado, type TipoMovel, type Uso,
} from './casa';

/** Custo médio por m² do SINAPI (IBGE), por região. */
export const SINAPI = { mes: 'nov/2026', m2: { brasil: 2010.15, norte: 2080.97, nordeste: 1885.55, centro: 2064.44, sudeste: 2037.98, sul: 2146.61 } as Record<Regiao, number> };
/** CUB de casa térrea (R1) em out/2026: do menor (SP, desonerado) ao maior (PR). */
export const CUB: Record<Padrao, [number, number]> & { mes: string } = { mes: 'out/2026', economico: [2132.18, 2687.99], medio: [2602.34, 3371.96], alto: [3162.39, 4114.49] };

export const ETAPAS = ['Fundação', 'Estrutura', 'Alvenaria', 'Cobertura', 'Esquadrias', 'Revestimentos', 'Pisos e forros', 'Elétrica', 'Hidráulica', 'Pintura', 'Móveis', 'Geral'] as const;
export type Etapa = (typeof ETAPAS)[number];

/** `mat` e `mo` em R$ por unidade. `fino`: item de acabamento, muda com o padrão da casa. `perda`: sobra de obra já somada na quantidade. */
export type Insumo = { t: string; un: string; mat: number; mo: number; etapa: Etapa; fino?: boolean; perda?: number; nota?: string };
const I = (etapa: Etapa, t: string, un: string, mat: number, mo: number, x: Partial<Insumo> = {}): Insumo => ({ t, un, mat, mo, etapa, ...x });
const NOTA_SAPATA = 'Base de concreto embaixo do pilar', NOTA_RADIER = 'Laje no chão que serve de fundação', NOTA_REBOCO = 'Chapisco é a primeira camada, que faz o reboco grudar';
export const INSUMOS: Record<string, Insumo> = {
  baldrame: I('Fundação', 'Baldrame de concreto armado 15×30 cm', 'm', 92, 68, { nota: 'Viga de concreto no chão, embaixo das paredes, já impermeabilizada' }),
  sapata: I('Fundação', 'Sapata 60×60 cm', 'un', 235, 165, { nota: NOTA_SAPATA }), sapata_sobrado: I('Fundação', 'Sapata 90×90 cm (dois pavimentos)', 'un', 430, 270, { nota: NOTA_SAPATA }), sapata_predio: I('Fundação', 'Sapata 120×120 cm (três pavimentos ou mais)', 'un', 800, 450, { nota: NOTA_SAPATA }), estaca: I('Fundação', 'Estaca broca Ø 25 cm, 4 m', 'un', 190, 180, { nota: 'Pilar enterrado que segura a casa. Uma por pilar e por pavimento' }),
  radier: I('Fundação', 'Radier de 12 cm com tela', 'm²', 148, 52, { nota: NOTA_RADIER }), radier_sobrado: I('Fundação', 'Radier de 18 cm com tela dupla (dois pavimentos)', 'm²', 214, 66, { nota: NOTA_RADIER }), radier_predio: I('Fundação', 'Radier de 25 cm com armadura dupla (três pavimentos ou mais)', 'm²', 290, 88, { nota: NOTA_RADIER }), lastro: I('Fundação', 'Lastro e contrapiso no térreo', 'm²', 52, 34, { nota: 'Camadas de concreto e massa embaixo do piso' }),
  concreto: I('Estrutura', 'Concreto fck 25', 'm³', 540, 130, { perda: 0.05, nota: 'fck é a resistência. 25 é a comum em casa' }), aco: I('Estrutura', 'Aço CA-50 cortado e dobrado', 'kg', 8.9, 4.6, { perda: 0.1, nota: 'As barras de ferro dentro do concreto' }), forma: I('Estrutura', 'Forma de madeira', 'm²', 42, 46, { nota: 'O molde que recebe o concreto' }),
  laje_trelicada: I('Estrutura', 'Laje treliçada com capa', 'm²', 122, 58, { nota: 'Vigotas prontas com concreto por cima' }), laje_macica: I('Estrutura', 'Laje maciça de 12 cm', 'm²', 178, 92),
  degrau: I('Estrutura', 'Revestimento de degrau', 'm', 98, 52, { fino: true }), corrimao: I('Estrutura', 'Guarda-corpo e corrimão', 'm', 260, 90, { fino: true }),
  bloco14: I('Alvenaria', 'Bloco cerâmico 14×19×39', 'un', 2.93, 0, { perda: 0.05 }), bloco9: I('Alvenaria', 'Bloco cerâmico 9×19×39', 'un', 2.2, 0, { perda: 0.05 }), macico: I('Alvenaria', 'Tijolo maciço 5×10×20', 'un', 0.95, 0, { perda: 0.05 }),
  bloco_conc: I('Alvenaria', 'Bloco de concreto 14×19×39', 'un', 4.4, 0, { perda: 0.05 }), argamassa: I('Alvenaria', 'Argamassa de assentamento', 'm³', 520, 0, { perda: 0.1 }),
  assentar: I('Alvenaria', 'Assentar blocos', 'm²', 0, 58), assentar_macico: I('Alvenaria', 'Assentar tijolo maciço', 'm²', 0, 88), drywall: I('Alvenaria', 'Parede de drywall pronta', 'm²', 96, 58),
  verga: I('Alvenaria', 'Verga e contraverga', 'm', 26, 18, { nota: 'Reforço de concreto em cima da porta, e em cima e embaixo da janela' }), pano_vidro: I('Esquadrias', 'Pano de vidro temperado 10 mm', 'm²', 520, 130, { fino: true }),
  estrut_pesada: I('Cobertura', 'Madeiramento para telha pesada', 'm²', 92, 52), estrut_leve: I('Cobertura', 'Estrutura leve de telhado', 'm²', 58, 34),
  telha_ceramica: I('Cobertura', 'Telha cerâmica', 'un', 2.6, 0, { perda: 0.05 }), telha_concreto: I('Cobertura', 'Telha de concreto', 'un', 4.2, 0, { perda: 0.05 }), telha_fibrocimento: I('Cobertura', 'Telha de fibrocimento 6 mm', 'm²', 42, 0, { perda: 0.1 }),
  telha_metalica: I('Cobertura', 'Telha metálica trapezoidal', 'm²', 68, 0, { perda: 0.1 }), telha_termica: I('Cobertura', 'Telha térmica (sanduíche)', 'm²', 168, 0, { perda: 0.1 }), telha_shingle: I('Cobertura', 'Telha shingle com OSB e manta', 'm²', 178, 0, { perda: 0.1 }),
  telhar: I('Cobertura', 'Colocar telhas', 'm²', 0, 34), cumeeira: I('Cobertura', 'Cumeeira e espigão', 'm', 28, 18, { nota: 'As quinas do telhado: a do alto e as inclinadas' }), calha: I('Cobertura', 'Calha e rufo', 'm', 58, 34, { nota: 'Rufo é a chapa que veda o encontro do telhado com a parede' }), imperm: I('Cobertura', 'Impermeabilização de laje', 'm²', 72, 48), platibanda: I('Cobertura', 'Platibanda de 50 cm pronta', 'm', 92, 74, { nota: 'A mureta em volta da laje' }),
  ...Object.fromEntries((Object.keys(PORTAS) as (keyof typeof PORTAS)[]).map((k) => { const p = { interna: [560, 170], banheiro: [540, 170], externa: [1480, 260], aluminio: [890, 190], correr: [3150, 420], portao: [3900, 480], vao: [60, 40] }[k]; return [`porta_${k}`, I('Esquadrias', PORTAS[k].label, 'un', p[0], p[1], { fino: true, nota: 'Preço para a medida padrão; outra medida é proporcional' })]; })),
  ...Object.fromEntries((Object.keys(JANELAS) as (keyof typeof JANELAS)[]).map((k) => { const p = { correr2: [820, 160], correr4: [1690, 240], maximar: [430, 110], fixo: [980, 190] }[k]; return [`janela_${k}`, I('Esquadrias', JANELAS[k].label, 'un', p[0], p[1], { fino: true, nota: 'Preço para a medida padrão; outra medida é proporcional' })]; })),
  reboco: I('Revestimentos', 'Chapisco e reboco interno', 'm²', 15, 38, { nota: NOTA_REBOCO }), reboco_ext: I('Revestimentos', 'Chapisco e reboco externo', 'm²', 19, 48, { nota: NOTA_REBOCO }),
  azulejo: I('Revestimentos', 'Azulejo com argamassa e rejunte', 'm²', 72, 60, { fino: true, perda: 0.1 }),
  contrapiso: I('Pisos e forros', 'Contrapiso', 'm²', 24, 28, { nota: 'A massa que deixa o chão reto para o piso' }), rodape: I('Pisos e forros', 'Rodapé', 'm', 19, 13, { fino: true }),
  piso_ceramica: I('Pisos e forros', 'Piso cerâmico', 'm²', 62, 48, { fino: true, perda: 0.1 }), piso_porcelanato: I('Pisos e forros', 'Piso de porcelanato', 'm²', 112, 66, { fino: true, perda: 0.1 }), piso_laminado: I('Pisos e forros', 'Piso laminado', 'm²', 96, 26, { fino: true, perda: 0.1 }),
  piso_vinilico: I('Pisos e forros', 'Piso vinílico', 'm²', 128, 32, { fino: true, perda: 0.1 }), piso_madeira: I('Pisos e forros', 'Piso de madeira maciça', 'm²', 295, 88, { fino: true, perda: 0.1 }), piso_marmore: I('Pisos e forros', 'Piso de mármore ou granito', 'm²', 390, 98, { fino: true, perda: 0.1 }),
  piso_cimento: I('Pisos e forros', 'Cimento queimado', 'm²', 34, 42), piso_deck: I('Pisos e forros', 'Deck de madeira', 'm²', 265, 85, { fino: true, perda: 0.1 }),
  forro_laje: I('Pisos e forros', 'Reboco de teto', 'm²', 13, 34), forro_gesso: I('Pisos e forros', 'Forro de gesso', 'm²', 46, 36), forro_pvc: I('Pisos e forros', 'Forro de PVC', 'm²', 52, 27), forro_madeira: I('Pisos e forros', 'Forro de madeira', 'm²', 108, 58, { fino: true }),
  ponto_eletrico: I('Elétrica', 'Ponto elétrico (luz, tomada ou interruptor)', 'un', 88, 74), quadro: I('Elétrica', 'Quadro, disjuntores e entrada de energia', 'un', 1480, 980),
  ponto_agua: I('Hidráulica', 'Ponto de água', 'un', 96, 98), ponto_esgoto: I('Hidráulica', 'Ponto de esgoto', 'un', 102, 96), caixa_agua: I('Hidráulica', "Caixa d'água 1.000 L com barrilete", 'un', 940, 420),
  kit_banheiro: I('Hidráulica', 'Louças e metais do banheiro', 'un', 2150, 480, { fino: true, nota: 'Vaso, lavatório, torneira, chuveiro e acessórios' }), kit_cozinha: I('Hidráulica', 'Bancada, cuba e torneira da cozinha', 'un', 1480, 320, { fino: true }), kit_tanque: I('Hidráulica', 'Tanque e torneiras', 'un', 480, 140, { fino: true }),
  louca_vaso: I('Hidráulica', 'Vaso avulso com caixa acoplada', 'un', 690, 170, { fino: true, nota: 'Vaso fora do banheiro, ou o segundo dele' }), louca_pia: I('Hidráulica', 'Pia avulsa com torneira', 'un', 780, 220, { fino: true, nota: 'Pia fora do banheiro, da cozinha e do serviço, ou a segunda deles' }), louca_chuveiro: I('Hidráulica', 'Chuveiro avulso com registro', 'un', 480, 160, { fino: true, nota: 'Chuveiro fora do banheiro, ou o segundo dele' }),
  pintura: I('Pintura', 'Massa e pintura interna', 'm²', 13, 21), pintura_ext: I('Pintura', 'Textura e pintura externa', 'm²', 17, 24), pintura_teto: I('Pintura', 'Pintura de teto', 'm²', 9, 17),
  ...Object.fromEntries((Object.keys(MOVEIS) as (keyof typeof MOVEIS)[]).map((k) => [`movel_${k}`, I('Móveis', MOVEIS[k].label, 'un', { cama: 2400, solteiro: 1200, sofa: 2800, tv: 1300, mesa: 1900, armario: 2600, geladeira: 3400, fogao: 1500, pia: 0, vaso: 0, chuveiro: 1100, carro: 0, piscina: 42000, arvore: 280 }[k], 0, { fino: !['carro', 'arvore'].includes(k) })])),
  locacao: I('Geral', 'Limpar o terreno e marcar a obra', 'm²', 14, 16, { nota: 'Conta o terreno marcado, até 3 vezes a área da casa' }), limpeza: I('Geral', 'Limpeza final', 'm²', 5, 11), canteiro: I('Geral', 'Canteiro, andaime, ferramentas e caçambas', 'm²', 58, 26), mestre: I('Geral', 'Mestre de obras e acompanhamento', 'm²', 0, 108),
};
/** A fundação cresce com o que ela segura: um, dois, três pavimentos ou mais. */
const SAPATA = ['sapata', 'sapata_sobrado', 'sapata_predio'], RADIER = ['radier', 'radier_sobrado', 'radier_predio'];
const FINO: Record<Padrao, number> = { economico: 0.62, medio: 1, alto: 2 };
const BASE: Record<Padrao, number> = { economico: 0.9, medio: 1, alto: 1.08 };

/** Nome de fábrica do pavimento aceita artigo ("do térreo"); o que a pessoa escreveu, não ("de Edícula"). */
const deFabrica = (n: Pick<Nivel, 'nome'>) => /^(térreo|superior|subsolo|sótão|mezanino|\d+º andar)$/i.test(n.nome.trim());
const doNivel = (n: Pick<Nivel, 'nome'>) => (deFabrica(n) ? `do ${n.nome.toLowerCase()}` : `de ${n.nome}`), noNivel = (n: Pick<Nivel, 'nome'>) => (deFabrica(n) ? `no ${n.nome.toLowerCase()}` : `em ${n.nome}`);

/** Peças que não se desenham à mão, mas custam: a laje de cada pavimento, o radier e o que é da obra toda. */
export const nomeDerivado = (id: string, casa: Casa) => (id === 'radier' ? 'Radier' : id === 'geral' ? 'Obra toda' : id.startsWith('laje:') ? ((n) => (n ? `Laje sobre ${deFabrica(n) ? n.nome.toLowerCase() : n.nome}` : 'Laje'))(casa.niveis.find((n) => 'laje:' + n.id === id)) : id.startsWith('extra:') ? 'Item extra' : '');

/* ================= levantamento ================= */

export type UsoInsumo = { peca: string; insumo: string; qtd: number; /** quantas são, quando a quantidade é proporcional ao tamanho */ pecas?: number };
const cacheLev = new WeakMap<Casa, UsoInsumo[]>();
const BLOCO: Partial<Record<Parede['tipo'], { id: string; m2: number; arg: number; mo: string }>> = {
  bloco14: { id: 'bloco14', m2: 12.5, arg: 0.0135, mo: 'assentar' }, bloco9: { id: 'bloco9', m2: 12.5, arg: 0.009, mo: 'assentar' },
  macico: { id: 'macico', m2: 79.4, arg: 0.025, mo: 'assentar_macico' }, muro: { id: 'bloco_conc', m2: 12.5, arg: 0.0135, mo: 'assentar' },
};
const uni = (a: Pt, b: Pt): Pt => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
type Reta = { a: Pt; b: Pt };
/** Trecho de uma reta, em metros a partir de `a`. */
type Faixa = [number, number];
const trecho = (r: Reta, q: Reta): Faixa => { const [[a], [b]] = [q.a, q.b].map(visto(r)); return a < b ? [a, b] : [b, a]; };
const soma = (fs: Faixa[]) => fs.reduce((s, [a, b]) => s + b - a, 0);
const tira = (fs: Faixa[], menos: Faixa[]): Faixa[] => menos.reduce((s, [x, y]) => s.flatMap(([a, b]): Faixa[] => [[a, Math.min(b, x)], [Math.max(a, y), b]]).filter(([a, b]) => b - a > 1e-6), fs);
/** Onde a reta, afastada `k` metros, passa por dentro de um contorno. */
function passaPor(r: Reta, k: number, poly: Pt[]): Faixa[] {
  const q = poly.map(visto(r)), ts = q.flatMap(([t, d], i) => { const [t2, d2] = q[(i + 1) % q.length]; return d > k !== d2 > k ? [t + ((t2 - t) * (k - d)) / (d2 - d)] : []; }).sort((x, y) => x - y);
  return ts.flatMap((t, i): Faixa[] => (i % 2 ? [] : [[t, ts[i + 1]]]));
}
/** Área dos vãos da parede num trecho, do chão até `alto`. Vão em cima de vão conta uma vez só. */
function vazio(vs: Abertura[], [x0, x1]: Faixa, alto: number) {
  const r = vs.map((o) => ({ a: Math.max(x0, o.pos - o.w / 2), b: Math.min(x1, o.pos + o.w / 2), y: [Math.max(0, o.peit), Math.min(alto, o.peit + o.h)] as Faixa })).filter((v) => v.b > v.a && v.y[1] > v.y[0]);
  const xs = [...new Set(r.flatMap((v) => [v.a, v.b]))].sort((a, b) => a - b);
  return xs.slice(1).reduce((s, x, i) => s + (x - xs[i]) * (alto - soma(tira([[0, alto]], r.filter((v) => v.a <= xs[i] && v.b >= x).map((v) => v.y)))), 0);
}

/** Altura média de alvenaria: a da parede, menos a viga onde há uma no caminho. */
export function alturaAlvenaria(n: Nivel, p: Parede) {
  const L = compDe(p), H = alturaDe(n, p), teto = n.h + ESP_LAJE[n.laje]; let resto: Faixa[] = [[0, L]], falta = 0;
  for (const v of n.vigas.filter(naLinha(p)).sort((a, b) => b.h - a.h)) { const r = tira(resto, [trecho(p, v)]); falta += (soma(resto) - soma(r)) * Math.max(0, Math.min(H, teto) - (teto - v.h)); resto = r; }
  return H - falta / L;
}
/** Duas peças do telhado se cruzam: esta cede para a outra? Cede a que entra na outra; se nenhuma entra, a que vem depois. */
function cede(t: Telhado, x: Telhado, ts: Telhado[]) { const [a, b] = [pontasNaPlanta(t, [x]), pontasNaPlanta(x, [t])].map((p) => p.includes(false)); return a === b ? ts.indexOf(x) < ts.indexOf(t) : a; }
/** Borda do telhado, já com o beiral, que não entra em outra peça nem encosta no pavimento de cima (com `naParede`, o trecho encostado também vale): os trechos de cada lado (n, l, s, o), na volta. O 3D levanta a mureta da laje nos mesmos trechos. */
export function bordasLivres(t: Telhado, ts: Telhado[], acima: Pt[][] = [], naParede = false): [Pt, Pt][][] {
  const borda = (x: Telhado): Pt[] => { const r = comBeiral(x, acima); return [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.d], [r.x, r.y + r.d]]; }, q = borda(t), e = 0.05;
  return q.map((a, i) => {
    const lado = { a, b: q[(i + 1) % 4] };
    // Some onde há outra peça do lado de fora. Peças rentes têm a mesma borda: ela fica na que não cede.
    const some = ts.flatMap((x) => (x === t ? [] : [...passaPor(lado, -e, borda(x)), ...(cede(t, x, ts) ? passaPor(lado, e, borda(x)) : [])]));
    return tira([[0, compDe(lado)]], [...some, ...(naParede ? [] : acima.flatMap((c) => passaPor(lado, -e, c)))]).map((f) => f.map((k): Pt => { const u = uni(lado.a, lado.b); return [lado.a[0] + u[0] * k, lado.a[1] + u[1] * k]; }) as [Pt, Pt]);
  });
}
const ladosLivres = (...x: Parameters<typeof bordasLivres>) => { const [n, l, s, o] = bordasLivres(...x).map((ts) => ts.reduce((m, [a, b]) => m + Math.hypot(b[0] - a[0], b[1] - a[1]), 0)); return { n, s, o, l }; };
/** Lado de uma peça do telhado: eixo do ponto (0 é x, 1 é y), linha do beiral, sentido em que a água sobe e quanto sobe por metro. */
type Agua = [number, number, number, number];
/** Linha do telhado: as duas pontas e a altura de cada uma. */
type Quina = { a: Pt; b: Pt; za: number; zb: number };
/** Subida de um lado sem água: oitão ou ponta que entra em outra peça. */
const PRUMO = 1e6;
/** A peça como o 3D a desenha: altura do beiral e da cumeeira, os quatro lados e as quinas (cumeeira e espigões). */
function desenhoDe(t: Telhado, ts: Telhado[], acima: Pt[][]) {
  const i = t.eixo === 'x' ? 0 : 1, em = [[t.x, t.x + t.w], [t.y, t.y + t.d]], b = t.beiral, k = Math.max(t.incl, 0.1) / 100, livre = pontasLivres(t, ts, acima).map(Number), aba = pontasComBeiral(t, ts, acima).map(Number), P = (x: number, y: number): Pt => (i ? [y, x] : [x, y]);
  const s = [em[i][0] - aba[0] * b, em[i][1] + aba[1] * b], v = [em[1 - i][0] - b, em[1 - i][1] + b], q = (v[1] - v[0]) / 2, base = -b * k, topo = base + q * k;
  // Quatro águas: em cada ponta livre a cumeeira recua e dela descem dois espigões até os cantos.
  const recuo = livre.map((l) => (t.tipo === 'quatro' ? l * Math.min(q, (s[1] - s[0]) / 2) : 0)), cume = [P(s[0] + recuo[0], v[0] + q), P(s[1] - recuo[1], v[0] + q)];
  const lados = [0, 1].flatMap((j): Agua[] => { const d = 1 - 2 * j; return [[i, s[j], d, recuo[j] ? (q * k) / recuo[j] : PRUMO], [1 - i, v[j], d, k]]; });
  const quinas: Quina[] = [{ a: cume[0], b: cume[1], za: topo, zb: topo }, ...[0, 1].flatMap((j) => (recuo[j] ? v.map((w) => ({ a: P(s[j], w), b: cume[j], za: base, zb: topo })) : []))];
  return { t, base, topo, lados, quinas };
}
type Desenho = ReturnType<typeof desenhoDe>;
/** Quanto a linha está para dentro de cada lado da peça, na altura dela: em metros na planta, nas duas pontas. */
const folgas = ({ base, lados }: Desenho, { a, b, za, zb }: Quina) => lados.map(([e, l, d, k]) => [d * (a[e] - l) - (za - base) / k, d * (b[e] - l) - (zb - base) / k]);
const empates = (fs: number[][]) => fs.filter((f) => f.every((m) => Math.abs(m) < 0.01)).length;
/** Trecho da linha, de 0 a 1, em que todas as folgas passam de `min`. */
function acimaDe(fs: number[][], min: number): Faixa {
  let de = 0, ate = 1;
  for (const [f, g] of fs) { const q = (min - f) / (g - f); if (f <= min) de = g <= min ? 1 : Math.max(de, q); else if (g <= min) ate = Math.min(ate, q); }
  return de < ate ? [de, ate] : [0, 0];
}
/** O que se vê das linhas do telhado, em metros: cumeeira com espigões, e rincão, que é a calha onde as águas de duas peças se encontram. `capas` traz o trecho à vista de cada linha, de 0 a 1: o 3D desenha exatamente o que a conta cobra. */
export function linhasDe(t: Telhado, ts: Telhado[], acima: Pt[][]) {
  const so = (x: Telhado) => x.tipo === 'uma' || x.tipo === 'laje', ds = (so(t) ? [t] : ts.filter((x) => !so(x))).map((x) => desenhoDe(x, ts, acima)), eu = ds.find((d) => d.t === t)!, onde = (d: Desenho, [, l, s, k]: Agua, z: number) => l + (s * (z - d.base)) / k;
  // A linha some onde a água de outra peça está mais alta ou rente a ela. A mesma linha em duas peças (`iguais` lados empatados) conta na primeira da lista.
  const trechos = (l: Quina, em: Faixa, iguais: number, ...suas: Desenho[]) => tira([em], ds.flatMap((x, i) => { if (suas.includes(x)) return []; const fs = folgas(x, l), e = empates(fs); return [acimaDe(fs, e > iguais || (e === iguais && suas.some((d) => i > ds.indexOf(d))) ? 0.01 : -0.01)]; }));
  const metros = (l: Quina, fs: Faixa[]) => Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1], l.zb - l.za) * soma(fs), capas = eu.quinas.map((l) => ({ a: l.a, b: l.b, trechos: trechos(l, [0, 1], 2, eu) }));
  // Em uma água a capa fica na ponta do beiral alto, e acaba onde a aba acaba.
  if (t.tipo === 'uma') { const [{ a, b, trechos: ts0 }] = capas, i = t.eixo === 'x' ? 0 : 1, L = b[i] - a[i]; capas[0].trechos = tira(ts0, semAba(t, ts, 1).map(([p, q]): Faixa => [(p - a[i]) / L, (q - a[i]) / L])); }
  let rincao = 0;
  for (const x of ds) if (x !== eu && cede(t, x.t, ts)) for (const p of eu.lados) for (const q of x.lados) {
    const lado = p[0] === q[0], abre = p[2] / p[3] - q[2] / q[3], z = (onde(x, q, 0) - onde(eu, p, 0)) / abre, min = Math.max(eu.base, x.base), max = Math.min(eu.topo, x.topo), [za, zb] = lado ? [z, z] : [min, max];
    // Beirais a até 5 cm um do outro dividem a mesma calha. Duas águas que nascem juntas e sobem para o mesmo lado não se encontram mais.
    if (p[3] === PRUMO || q[3] === PRUMO || (lado && Math.abs(abre) < 0.01) || za < min + (lado && p[2] === q[2] ? 0.01 : -0.026 * p[3]) || za > max) continue;
    // No mesmo eixo o encontro é uma linha deitada, na largura da peça; atravessadas, uma que sobe do canto dos beirais.
    const [a, b] = [za, zb].map((h, j): Pt => { const c = lado ? eu.lados.filter((l) => l[0] !== p[0])[j][1] : onde(x, q, h); return p[0] ? [c, onde(eu, p, h)] : [onde(eu, p, h), c]; }), l = { a, b, za, zb }, fs = [...folgas(eu, l), ...folgas(x, l)];
    if (empates(fs) < 3) rincao += metros(l, trechos(l, acimaDe(fs, -0.01), 1, eu, x));
  }
  return { cumeeira: eu.quinas.reduce((s, l, i) => s + metros(l, capas[i].trechos), 0), rincao, capas };
}
/** Pontos elétricos de um cômodo: uma tomada a cada 5 m de parede (3,5 m em cozinha e serviço), luz e interruptor. O padrão alto leva metade a mais de tomadas. */
export function pontosEletricos(uso: string, per: number, area: number, padrao: Padrao = 'medio') {
  const tom = uso === 'banheiro' ? 2 : uso === 'cozinha' || uso === 'servico' ? Math.max(2, Math.ceil(per / 3.5 - 1e-6)) : uso === 'varanda' || uso === 'garagem' || uso === 'circulacao' ? Math.max(1, Math.floor(per / 10)) : Math.max(2, Math.ceil(per / 5 - 1e-6));
  return { tomadas: padrao === 'alto' ? Math.ceil(tom * 1.5) : tom, luz: Math.max(1, Math.ceil(area / 12 - 1e-6)), interruptor: 1 };
}
/** Altura do rodapé (m): todo vão que começa abaixo dela o interrompe. */
const RODAPE = 0.07;
/** Louça que a hidráulica do cômodo já inclui: uma de cada. */
const NO_KIT: Partial<Record<Uso, TipoMovel[]>> = { banheiro: ['vaso', 'pia', 'chuveiro'], cozinha: ['pia'], servico: ['pia'] };
const LOUCA: Partial<Record<TipoMovel, string>> = { vaso: 'louca_vaso', pia: 'louca_pia', chuveiro: 'louca_chuveiro' };
/** A segunda pia do banheiro, o vaso num cômodo de outro uso, a ducha perto da piscina: cada um tem louça e pontos próprios. Cômodos que se juntam por limite aberto contam como um lugar só. */
function loucasSoltas(n: Nivel): Movel[] {
  const ls = n.moveis.filter((m) => LOUCA[m.tipo]); if (!ls.length) return ls;
  // Sem casa não há rede para ligar a louça.
  const amb = ambientes(n); if (!amb.length) return [];
  const usos = new Map(amb.map((a) => [a.c.id, a.c.uso])), grupos = new Map<string, Set<string>>(), feitas = new Map<string, number>();
  const grupo = (id: string): Set<string> => { const ja = grupos.get(id); if (ja) return ja; const g = integrados(n, id); g.forEach((x) => grupos.set(x, g)); return g; };
  return ls.filter((m) => {
    const c = amb.find((a) => naFace(m.p, a.f))?.c; if (!c) return true;
    const g = grupo(c.id), k = `${[...g][0]}:${m.tipo}`, ja = feitas.get(k) ?? 0; feitas.set(k, ja + 1);
    return ja >= [...g].filter((id) => NO_KIT[usos.get(id)!]?.includes(m.tipo)).length;
  });
}
const HIDRA: Record<string, { agua: number; esgoto: number; kit: string }> = { banheiro: { agua: 3, esgoto: 4, kit: 'kit_banheiro' }, cozinha: { agua: 1, esgoto: 1, kit: 'kit_cozinha' }, servico: { agua: 2, esgoto: 2, kit: 'kit_tanque' } };

export function levantar(casa: Casa): UsoInsumo[] {
  const pronto = cacheLev.get(casa);
  if (pronto) return pronto;
  const out: UsoInsumo[] = [];
  const poe = (peca: string, insumo: string, qtd: number, pecas?: number) => { if (qtd > 1e-6) out.push({ peca, insumo, qtd: qtd * (1 + (INSUMOS[insumo]?.perda ?? 0)), ...(pecas ? { pecas } : {}) }); };
  const conc = (peca: string, vol: number, kgM3: number, forma: number) => { poe(peca, 'concreto', vol); poe(peca, 'aco', vol * kgM3); poe(peca, 'forma', forma); };
  const porte = Math.min(casa.niveis.length, 3) - 1;
  let molhado = 0, luz = 0;
  casa.niveis.forEach((n, ni) => {
    const terreo = ni === 0, cont = contornos(n.paredes), amb = ambientes(n), an = analisar(n.paredes), por = new Map(n.paredes.map((p) => [p.id, p]));
    // Vãos que cortam cada parede: os dela e os de outra na mesma linha, emendada ou desenhada em cima.
    const vaos = new Map(n.paredes.map((p) => [p.id, vaosDe(n, p)]));
    const pinta = (peca: string, dentro: boolean, m2: number) => { if (casa.incl.pintura) poe(peca, dentro ? 'pintura' : 'pintura_ext', m2); };
    const seco = (p: Parede) => p.tipo === 'drywall' || p.tipo === 'vidro' || p.tipo === 'aberto';
    // Trechos já atribuídos a um cômodo ou à rua, nos dois lados de cada parede.
    const coberto = new Map(n.paredes.map((p): [string, [Faixa[], Faixa[]]] => [p.id, [[], []]]));
    const cobre = (p: Parede, l: Lado) => { const f = trecho(p, l); coberto.get(p.id)![visto(p)(l.a)[0] === f[0] ? 0 : 1].push(f); return f; };
    /** Buraco que as escadas do pavimento `k` abrem num contorno. Com uma parede em cima do vão, cada cômodo perde só a parte dele; duas escadas que se cruzam contam uma vez. */
    const furo = (k: number, poly: Pt[], furos: Pt[][] = []) => (casa.niveis[k]?.escadas ?? []).map((e) => caixaDaEscada(e, alturaDaEscada(casa, k))).reduce((s, q, i, qs) => s + qs.slice(0, i).reduce((r, x) => semVao(r, x), [q]).reduce((r, p) => r + areaDe(recorte(poly, p)) - furos.reduce((m, x) => m + areaDe(recorte(x, p)), 0), 0), 0);

    /* acabamento: lado de dentro, cômodo por cômodo */
    for (const { c, f } of amb) {
      let rod = 0;
      for (const l of f.lados) {
        const p = por.get(l.parede)!, x = cobre(p, l), vs = vaos.get(p.id)!;
        if (p.tipo === 'aberto' || p.tipo === 'vidro') continue;
        const H = Math.min(n.h, p.h ?? n.h), ate = c.parede === 'azulejo' ? H : c.parede === 'meia' ? Math.min(1.5, H) : 0, m2 = l.len * H - vazio(vs, x, H), az = l.len * ate - vazio(vs, x, ate);
        if (!seco(p)) poe(p.id, 'reboco', m2);
        poe(c.id, 'azulejo', az);
        pinta(p.id, true, m2 - az);
        rod += l.len - vazio(vs, x, RODAPE) / RODAPE;
      }
      const forro = forroDe(n, c), externo = c.uso === 'garagem' || c.uso === 'varanda';
      const chao = f.area - furo(ni - 1, f.poly, f.furos), teto = f.area - furo(ni, f.poly, f.furos);
      poe(c.id, terreo && casa.fundacao !== 'radier' ? 'lastro' : 'contrapiso', chao);
      if (c.piso !== 'nenhum') { poe(c.id, `piso_${c.piso}`, chao); if (c.parede === 'pintura' && !externo) poe(c.id, 'rodape', rod); }
      if (forro !== 'nenhum') { poe(c.id, `forro_${forro}`, teto); if (casa.incl.pintura && (forro === 'laje' || forro === 'gesso')) poe(c.id, 'pintura_teto', teto); }
      if (casa.incl.eletrica) { const e = pontosEletricos(c.uso, f.per, f.area, casa.padrao); poe(c.id, 'ponto_eletrico', e.tomadas + e.luz + e.interruptor); luz++; }
      const h = HIDRA[c.uso];
      if (casa.incl.hidraulica && h) { poe(c.id, 'ponto_agua', h.agua); poe(c.id, 'ponto_esgoto', h.esgoto); poe(c.id, h.kit, 1); molhado++; }
    }
    /* acabamento: lado da rua */
    for (const f of an.fora) for (const l of f.lados) {
      const p = por.get(l.parede)!, x = cobre(p, l);
      if (seco(p) && p.tipo !== 'drywall') continue;
      const H = p.h ?? n.h + ESP_LAJE[n.laje], m2 = l.len * H - vazio(vaos.get(p.id)!, x, H);
      if (p.tipo !== 'drywall') poe(p.id, 'reboco_ext', m2);
      pinta(p.id, false, m2);
    }
    /* o corpo de cada parede: muro por último, porque em cima de uma parede da casa vale a parede */
    const firmes = n.paredes.filter((p) => cont.has(p.id)).sort((p, q) => Number(p.tipo === 'muro') - Number(q.tipo === 'muro'));
    firmes.forEach((p, i) => {
      const poly = cont.get(p.id)!, e = espDe(p), H = alturaAlvenaria(n, p), vs = vaos.get(p.id)!, b = BLOCO[p.tipo], junto = naLinha(p), onde = (q: Parede, k: number) => passaPor(p, k * e, cont.get(q.id)!);
      const cheia = (fs: Faixa[]) => fs.reduce((s, f) => s + (f[1] - f[0]) * H - vazio(vs, f, H), 0);
      // Parede desenhada em cima de outra: o trecho repetido já está na primeira.
      const eixo = onde(p, 0), rep = firmes.slice(0, i).filter(junto).flatMap((q) => onde(q, 0)), corpo = tira(eixo, rep);
      const comp = areaDe(poly) / e - soma(eixo) + soma(corpo), m2 = cheia(corpo) + (comp - soma(corpo)) * H;
      if (b) { poe(p.id, b.id, m2 * b.m2); poe(p.id, 'argamassa', m2 * b.arg); poe(p.id, b.mo, m2); }
      else if (p.tipo === 'drywall') poe(p.id, 'drywall', m2);
      else if (p.tipo === 'vidro') poe(p.id, 'pano_vidro', m2);
      // Lado que não é de cômodo nem da rua: muro, parede solta e a ponta que passa do cômodo. Sobra de até 8 cm é só a quina.
      if (p.tipo !== 'vidro') {
        const sobra = ([a, b]: Faixa) => b - a > 0.08, dentro = p.tipo !== 'muro', solto = cheia([0.5, -0.5].flatMap((k, lado) => {
          const f = tira(onde(p, k * 0.98), [...coberto.get(p.id)![lado], ...rep]).filter(sobra);
          return f.length ? tira(f, firmes.filter((q) => !junto(q)).flatMap((q) => onde(q, k * 1.1))).filter(sobra) : f;
        }));
        if (p.tipo !== 'drywall') poe(p.id, dentro ? 'reboco' : 'reboco_ext', solto);
        pinta(p.id, dentro, solto);
      }
      if (terreo && p.tipo !== 'drywall' && (casa.fundacao === 'baldrame' || casa.fundacao === 'estacas' || (p.tipo === 'muro' && casa.fundacao !== 'nenhuma'))) poe(p.id, 'baldrame', comp);
      for (const o of n.aberturas) if (o.parede === p.id) {
        const m = o.tipo === 'janela' ? JANELAS[o.modelo as keyof typeof JANELAS] : PORTAS[o.modelo as keyof typeof PORTAS];
        poe(o.id, `${o.tipo}_${o.modelo}`, o.modelo === 'vao' ? 1 : (o.w * o.h) / (m.w * m.h), 1);
        if (b) poe(o.id, 'verga', (o.w + 0.3) * (o.tipo === 'janela' ? 2 : 1));
      }
    });
    /* estrutura */
    for (const p of n.pilares) {
      const H = n.h + ESP_LAJE[n.laje];
      conc(p.id, p.w * p.d * H, 110, 2 * (p.w + p.d) * H);
      if (terreo && casa.fundacao === 'baldrame') poe(p.id, SAPATA[porte], 1);
      if (terreo && casa.fundacao === 'estacas') poe(p.id, 'estaca', casa.niveis.length);
    }
    for (const v of n.vigas) { const L = Math.hypot(v.a[0] - v.b[0], v.a[1] - v.b[1]); conc(v.id, 0.14 * v.h * L, 85, (2 * v.h + 0.14) * L); }
    const area = areasDoNivel(n).construida;
    if (terreo && casa.fundacao === 'radier') poe('radier', RADIER[porte], area);
    if (n.laje !== 'nenhuma') poe(`laje:${n.id}`, `laje_${n.laje}`, area - an.fora.reduce((s, f) => s + furo(ni, f.poly), 0) + emBalanco(casa, ni));
    for (const e of n.escadas) {
      // O último espelho é a borda da laje de cima; na escada em U, o patamar faz a vez de um degrau.
      const m = escadaMedidas(e, alturaDaEscada(casa, ni)), U = e.tipo === 'U', passos = m.degraus - (U ? 2 : 1), inc = passos * Math.hypot(m.piso, m.espelho), patamar = U ? e.w * m.larg : 0;
      conc(e.id, (inc * 0.12 + (passos * m.espelho * m.piso) / 2) * e.w + patamar * 0.12, 80, inc * (e.w + 0.36) + (m.degraus - 1) * m.espelho * e.w + patamar);
      poe(e.id, 'degrau', m.degraus * e.w); poe(e.id, 'corrimao', inc);
    }
    /* cobertura */
    if (n.telhados.length) {
      const acima = contornoAcima(casa, ni), at = areaTelhado(n.telhados, acima), sobe = subidas(n, acima);
      for (const t of n.telhados) {
        const a = at.porPeca.get(t.id)!, lv = ladosLivres(t, n.telhados, acima), volta = lv.n + lv.s + lv.o + lv.l, [vao, comp] = t.eixo === 'x' ? [t.d, t.w] : [t.w, t.d];
        if (t.tipo === 'laje') { if (n.laje === 'nenhuma') poe(t.id, 'laje_trelicada', a.planta); poe(t.id, 'imperm', a.planta); poe(t.id, 'platibanda', volta); continue; }
        const pesada = t.telha === 'ceramica' || t.telha === 'concreto';
        poe(t.id, pesada ? 'estrut_pesada' : 'estrut_leve', a.inclinada);
        poe(t.id, `telha_${t.telha}`, a.inclinada * (t.telha === 'ceramica' ? 16 : t.telha === 'concreto' ? 10.4 : 1));
        poe(t.id, 'telhar', a.inclinada);
        // A água que desce contra a parede de cima também pede calha; a ponta encostada nela, não.
        const ag = ladosLivres(t, n.telhados, acima, true), [alta, baixa, fim] = t.eixo === 'x' ? [ag.n, ag.s, lv.o + lv.l] : [ag.o, ag.l, lv.n + lv.s], ls = linhasDe(t, n.telhados, acima);
        poe(t.id, 'cumeeira', ls.cumeeira);
        poe(t.id, 'calha', ls.rincao + (t.tipo === 'uma' ? baixa : alta + baixa + (t.tipo === 'quatro' ? fim : 0)));
        // Alvenaria até a telha: a parede que sobe embaixo dela e os oitões, o triângulo que fecha as pontas.
        let tri = sobe.reduce((s, q) => s + (q.id === t.id ? (Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]) * (q.ha + q.hb)) / 2 : 0), 0);
        if (t.tipo !== 'quatro') {
          const x = t.eixo === 'x', uma = t.tipo === 'uma', [s, c] = x ? [t.x, t.y] : [t.y, t.x], h = (uma ? vao : vao / 2) * (t.incl / 100), livre = pontasLivres(t, n.telhados, acima);
          // Área do triângulo até a distância v do lado alto (uma água) ou da borda (duas).
          const ate = (v: number) => (uma ? h * v - (h * v * v) / (2 * vao) : v <= vao / 2 ? (h * v * v) / vao : (vao * h) / 2 - (h * (vao - v) ** 2) / vao);
          tri += [s, s + comp].reduce((m, em, i) => m + (livre[i] ? soma(apoioDaEmpena(n, x ? 0 : 1, em, c, c + vao).map(([a, b]): Faixa => [ate(a - c), ate(b - c)])) : 0), 0) + (uma ? h * soma(apoioDaEmpena(n, x ? 1 : 0, c, s, s + comp)) : 0);
        }
        poe(t.id, 'bloco14', tri * 12.5); poe(t.id, 'argamassa', tri * 0.0135); poe(t.id, 'assentar', tri); poe(t.id, 'reboco_ext', tri); pinta(t.id, false, tri);
      }
    }
    if (casa.incl.hidraulica) for (const m of loucasSoltas(n)) { poe(m.id, 'ponto_agua', 1); poe(m.id, 'ponto_esgoto', 1); poe(m.id, LOUCA[m.tipo]!, 1); molhado++; }
    if (casa.incl.moveis) for (const m of n.moveis) poe(m.id, `movel_${m.tipo}`, m.tipo === 'piscina' ? (m.w * m.d) / 18 : 1, 1);
  });
  const ar = areasDaCasa(casa);
  if (ar.construida > 0) {
    poe('geral', 'locacao', Math.max(ar.chao, Math.min(ar.lote || 0, ar.chao * 3))); poe('geral', 'canteiro', ar.construida); poe('geral', 'mestre', ar.construida); poe('geral', 'limpeza', ar.construida);
    if (casa.incl.eletrica && luz) poe('geral', 'quadro', 1);
    if (casa.incl.hidraulica && molhado) poe('geral', 'caixa_agua', 1);
  }
  cacheLev.set(casa, out);
  return out;
}

/* ================= preço ================= */

/** Preço de um insumo para esta casa: o digitado vale como está; o de referência muda com região e padrão. */
export function precoDe(casa: Pick<Casa, 'prices' | 'regiao' | 'padrao' | 'labor'>, id: string) {
  const i = INSUMOS[id], k = SINAPI.m2[casa.regiao] / SINAPI.m2.brasil, f = i.fino ? FINO[casa.padrao] : BASE[casa.padrao], r = (v: number) => Math.round(v * 100) / 100;
  const pm = casa.prices?.[id], po = casa.prices?.[`${id}:mo`];
  return { mat: pm ?? r(i.mat * k * f), mo: casa.labor ? po ?? r(i.mo * k * (i.fino ? 1 + (FINO[casa.padrao] - 1) * 0.3 : BASE[casa.padrao])) : 0, manual: pm != null || (casa.labor && po != null) };
}
/** Quantidade para ler: o que se compra por peça aparece inteiro, para cima; porta, janela e piscina, quantas são. A conta segue com o valor exato. */
export const qtdTexto = (l: Pick<Linha, 'id' | 'qtd' | 'un' | 'pecas'>) => (l.pecas ?? (l.un === 'un' && !l.id.startsWith('extra:') ? Math.ceil(l.qtd - 1e-4) : l.qtd)).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
export type Linha = { id: string; etapa: Etapa; t: string; nota?: string; qtd: number; /** quantas são: a janela com o dobro da medida padrão custa por duas, mas é uma */ pecas?: number; un: string; mat: number; mo: number; total: number; manual: boolean; perda?: number };
export type CustoPeca = { mat: number; mo: number; total: number; linhas: Linha[] };
export type Orcamento = {
  linhas: Linha[]; etapas: { etapa: Etapa; mat: number; mo: number; total: number }[]; porPeca: Map<string, CustoPeca>;
  mat: number; mo: number; /** sem a margem */ subtotal: number; margem: number; total: number; /** total por m² construído */ m2: number; area: number; /** por m² equivalente (varanda e garagem pela metade): o número que se compara com o CUB */ m2eq: number;
};
const cacheOrc = new WeakMap<Casa, Orcamento>();
const NADA: CustoPeca = { mat: 0, mo: 0, total: 0, linhas: [] };

/** O orçamento inteiro. A soma de `porPeca` e a soma de `etapas` dão sempre o `total` (já com a margem). */
export function orcar(casa: Casa): Orcamento {
  const pronto = cacheOrc.get(casa);
  if (pronto) return pronto;
  const k = 1 + casa.margin / 100, preco = new Map<string, ReturnType<typeof precoDe>>();
  const P = (id: string) => { let p = preco.get(id); if (!p) { p = precoDe(casa, id); preco.set(id, p); } return p; };
  const porIns = new Map<string, [qtd: number, pecas: number]>(), porPeca = new Map<string, CustoPeca>();
  const linha = (id: string, qtd: number, pecas = 0, f = 1): Linha => { const i = INSUMOS[id], p = P(id); return { id, etapa: i.etapa, t: i.t, ...(i.nota ? { nota: i.nota } : {}), qtd, ...(pecas ? { pecas } : {}), un: i.un, mat: p.mat, mo: p.mo, total: qtd * (p.mat + p.mo) * f, manual: p.manual, ...(i.perda ? { perda: i.perda } : {}) }; };
  const naPeca = (id: string, l: Linha) => { let c = porPeca.get(id); if (!c) { c = { mat: 0, mo: 0, total: 0, linhas: [] }; porPeca.set(id, c); } const j = c.linhas.find((x) => x.id === l.id); if (j) { j.qtd += l.qtd; j.total += l.total; if (l.pecas) j.pecas = (j.pecas ?? 0) + l.pecas; } else c.linhas.push(l); c.mat += l.qtd * l.mat * k; c.mo += l.qtd * l.mo * k; c.total += l.total; };
  for (const u of levantar(casa)) { const [q, n] = porIns.get(u.insumo) ?? [0, 0]; porIns.set(u.insumo, [q + u.qtd, n + (u.pecas ?? 0)]); naPeca(u.peca, linha(u.insumo, u.qtd, u.pecas, k)); }
  const linhas = [...porIns].map(([id, [q, n]]) => linha(id, q, n));
  (casa.extras ?? []).forEach((x, i) => { const et = (ETAPAS as readonly string[]).includes(x.cat ?? '') ? (x.cat as Etapa) : 'Geral', l: Linha = { id: `extra:${i}`, etapa: et, t: x.t, qtd: x.qty, un: x.unit, mat: x.price, mo: 0, total: x.qty * x.price, manual: true }; if (l.total > 0 || l.t) { linhas.push(l); naPeca(l.id, { ...l, total: l.total * k }); } });
  linhas.sort((a, b) => ETAPAS.indexOf(a.etapa) - ETAPAS.indexOf(b.etapa) || b.total - a.total);
  const mat = linhas.reduce((s, l) => s + l.qtd * l.mat, 0), mo = linhas.reduce((s, l) => s + l.qtd * l.mo, 0), subtotal = mat + mo, ar = areasDaCasa(casa), area = ar.construida;
  const etapas = ETAPAS.flatMap((e) => { const ls = linhas.filter((l) => l.etapa === e); return ls.length ? [{ etapa: e, mat: ls.reduce((s, l) => s + l.qtd * l.mat, 0) * k, mo: ls.reduce((s, l) => s + l.qtd * l.mo, 0) * k, total: ls.reduce((s, l) => s + l.total, 0) * k }] : []; });
  const o: Orcamento = { linhas, etapas, porPeca, mat, mo, subtotal, margem: subtotal * (k - 1), total: subtotal * k, area, m2: area > 0 ? (subtotal * k) / area : 0, m2eq: ar.equivalente > 0 ? (subtotal * k) / ar.equivalente : 0 };
  cacheOrc.set(casa, o);
  return o;
}
export const custoDaPeca = (o: Orcamento, id: string): CustoPeca => o.porPeca.get(id) ?? NADA;

/* ================= catálogo ================= */

export type GrupoPeca = 'parede' | 'porta' | 'janela' | 'movel' | 'escada' | 'telhado' | 'pilar';
const cacheCat = new WeakMap<Casa, Map<string, { v: number; un: string }>>();
/** Quanto custa uma peça do catálogo com os preços desta casa, no pavimento aberto: monta uma casa de prova com ela e lê o custo. */
export function precoPeca(casa: Casa, grupo: GrupoPeca, modelo: string, ni = 0): { v: number; un: string } {
  let m = cacheCat.get(casa);
  if (!m) { m = new Map(); cacheCat.set(casa, m); }
  const onde = grupo === 'telhado' ? casa.niveis.length - 1 : Math.min(ni, casa.niveis.length - 1), k = `${grupo}:${modelo}:${onde}`, pronto = m.get(k);
  if (pronto) return pronto;
  // A casa de prova tem os pavimentos desta, e a peça fica no andar dela: em cima, parede não tem baldrame nem pilar tem sapata.
  const n = nivelDeComodos([{ nome: 'Prova', x: 0, y: 0, w: 8, d: 6 }]), { h, laje } = casa.niveis[onde];
  const mede = (x: Nivel, id: string) => custoDaPeca(orcar({ ...casa, extras: [], incl: { ...casa.incl, moveis: true }, niveis: casa.niveis.map((_, i) => (i === onde ? { ...x, h, laje } : nivelDeComodos([]))) }), id).total;
  const r = (() => {
    if (grupo === 'parede') { const x = inserirParede(n, [4, 0], [4, 6], modelo as Parede['tipo']), p = x.paredes.find((q) => !n.paredes.some((w) => w.id === q.id)); return { v: p ? mede(x, p.id) / (6 * alturaDe({ h }, p)) : 0, un: 'm²' }; }
    if (grupo === 'porta' || grupo === 'janela') { const o = novaAbertura(n.paredes[0].id, 4, modelo as ModeloPorta); return { v: mede({ ...n, aberturas: [o] }, o.id), un: 'un.' }; }
    // Num banheiro, para pia e vaso saírem como a hidráulica conta: já incluídos.
    if (grupo === 'movel') { const t = modelo as TipoMovel; return { v: mede({ ...n, comodos: n.comodos.map((c) => ({ ...c, uso: 'banheiro' as const })), moveis: [{ id: 'x', tipo: t, p: [4, 3], w: MOVEIS[t].w, d: MOVEIS[t].d, rot: 0 }] }, 'x'), un: 'un.' }; }
    if (grupo === 'escada') return { v: mede({ ...n, escadas: [{ id: 'x', p: [4, 3], w: 0.9, tipo: modelo === 'U' ? 'U' : 'reta', rot: 0 }] }, 'x'), un: 'un.' };
    if (grupo === 'pilar') { const { w, d } = PILARES[modelo as ModeloPilar] ?? PILARES.p14x26; return { v: mede({ ...n, pilares: [{ id: 'x', p: [4, 3], w, d }] }, 'x'), un: 'un.' }; }
    const plano = modelo === 'laje', telha = (plano ? 'ceramica' : modelo) as Telhado['telha'];
    return { v: mede({ ...n, telhados: [{ id: 'x', x: 0, y: 0, w: 8, d: 6, tipo: plano ? 'laje' : 'duas', eixo: 'x', incl: plano ? 2 : Math.max(TELHAS[telha].min, 10), beiral: 0, telha }] }, 'x') / 48, un: 'm²' };
  })();
  m.set(k, r);
  return r;
}

/* ================= conferência ================= */

export type AvisoCasa = { id: string; t: string; ni: number; acao?: 'abrir' | 'telhado' | 'estrutura' | 'laje' | 'telha' | 'escada' | 'ver'; /** a peça de que o aviso fala */ peca?: string; /** a frase já diz o pavimento */ jaDiz?: true };
/** Sacada e beiral de laje vão até aqui sem apoio; daí em diante pede pilar embaixo (m). */
const BALANCO = 1.2;
/** Até onde o pavimento de cima passa deste sem parede nem pilar perto, e o cômodo que vai mais longe. */
function semApoio(casa: Casa, ni: number): { d: number; id: string } | null {
  if (!emBalanco(casa, ni)) return null;
  const n = casa.niveis[ni], baixo = analisar(n.paredes).fora.map((f) => f.poly), lados = (r: Pt[]) => r.map((a, i): [Pt, Pt] => [a, r[(i + 1) % r.length]]), bordas = baixo.flatMap(lados), longe = (p: Pt, ts: [Pt, Pt][]) => Math.min(Infinity, ...ts.map(([a, b]) => noTrecho(p, a, b).d));
  // Do pilar solto sai viga até a casa e até o outro pilar, em vãos de até 6 m.
  const pilares = n.pilares.map((p) => p.p).filter((p) => !baixo.some((r) => dentroDe(p, r))), vigas = pilares.flatMap((p, i): [Pt, Pt][] => {
    const casaPerto = bordas.map(([a, b]) => noTrecho(p, a, b)).sort((x, y) => x.d - y.d)[0];
    return [[p, p], ...(casaPerto && casaPerto.d <= 6 ? [[p, casaPerto.q] as [Pt, Pt]] : []), ...pilares.slice(i + 1).filter((q) => dist(p, q) <= 6).map((q): [Pt, Pt] => [p, q])];
  });
  let pior: { d: number; p: Pt } | null = null;
  for (const [a, b] of contornoAcima(casa, ni).flatMap(lados)) for (const k of [0, 0.25, 0.5, 0.75]) {
    const p: Pt = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; if (baixo.some((r) => dentroDe(p, r))) continue;
    const d = longe(p, bordas); if (d > (pior?.d ?? BALANCO + 0.005) && longe(p, vigas) > BALANCO + 0.005) pior = { d, p };
  }
  const dono = pior && ambientes(casa.niveis[ni + 1]).map((x) => ({ id: x.c.id, d: longe(pior!.p, lados(x.f.poly)) })).sort((x, y) => x.d - y.d)[0];
  return pior && dono ? { d: pior.d, id: dono.id } : null;
}
/** Paredes mais altas que o teto que atravessam o que há em cima: o piso do andar de cima ou o telhado. A que sobe na borda do telhado, para esconder a telha, pode. */
function furamEmCima(casa: Casa, ni: number): { ps: Parede[]; telhado: boolean } {
  const n = casa.niveis[ni], acima = contornoAcima(casa, ni), altas = n.paredes.filter((w) => w.h != null && w.h > n.h + 0.05 && w.tipo !== 'muro' && w.tipo !== 'aberto'); if (!altas.length) return { ps: [], telhado: false };
  const pontos = (w: Parede) => [0.1, 0.3, 0.5, 0.7, 0.9].map((k): Pt => [w.a[0] + (w.b[0] - w.a[0]) * k, w.a[1] + (w.b[1] - w.a[1]) * k]), piso = altas.filter((w) => w.h! > n.h + ESP_LAJE[n.laje] + 0.02 && pontos(w).some((p) => acima.some((c) => dentroDe(p, c))));
  const tetos = n.telhados.map((t) => { const r = comBeiral(t, acima), laje = ESP_LAJE[n.laje], hs = t.tipo === 'laje' ? [() => laje || 0.12] : aguasDe(t, n.telhados, acima).map((h) => (p: Pt) => laje + Math.max(0, h(p))); return (p: Pt) => p[0] > r.x + 0.2 && p[0] < r.x + r.w - 0.2 && p[1] > r.y + 0.2 && p[1] < r.y + r.d - 0.2 ? Math.max(0, Math.min(...hs.map((h) => h(p)))) : Infinity; });
  const telha = altas.filter((w) => !piso.includes(w) && pontos(w).some((p) => tetos.some((h) => h(p) + 0.05 < w.h! - n.h)));
  return { ps: piso.length ? piso : telha, telhado: !piso.length };
}
const eLista = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}` : xs[0] ?? '');
/** Em casa de mais de um pavimento: em qual deles está o que falta, quando a frase ainda não diz. */
export const ondeDoAviso = (casa: Casa, a: AvisoCasa) => { const n = casa.niveis[a.ni]?.nome ?? ''; return casa.niveis.length > 1 && !a.jaDiz && !/^(A casa|Parte da casa)\b/.test(a.t) ? n : ''; };
/** Peças iguais no mesmo ponto: uma esconde a outra na planta e no 3D, e a conta soma todas. */
function dobradas(n: Nivel): { nome: string; ids: string[] } | null {
  const grupos: { nome: string; ps: { id: string; p: Pt }[] }[] = [{ nome: 'Pilar', ps: n.pilares }, { nome: 'Escada', ps: n.escadas }, ...(Object.keys(MOVEIS) as TipoMovel[]).map((k) => ({ nome: MOVEIS[k].label, ps: n.moveis.filter((m) => m.tipo === k) }))];
  for (const { nome, ps } of grupos) for (const o of ps) { const ids = ps.filter((x) => dist(x.p, o.p) < 0.05).map((x) => x.id); if (ids.length > 1) return { nome, ids }; }
  return null;
}
/** O que está faltando e deixaria o custo menor do que a obra real. */
export function avisosDaCasa(casa: Casa): AvisoCasa[] {
  const out: AvisoCasa[] = [];
  casa.niveis.forEach((n, ni) => {
    const amb = ambientes(n), topo = ni === casa.niveis.length - 1;
    const pedeEscada = () => { if (!topo && !n.escadas.length) out.push({ id: 'sem-escada', ni, acao: 'escada', jaDiz: true, t: `Falta a escada para subir ${doNivel(n)}.` }); };
    const emDobro = () => { const d = dobradas(n); if (d) { const q = d.ids.length, conta = custoDaPeca(orcar(casa), d.ids[q - 1]).total > 0; out.push({ id: 'peca-dobrada', ni, acao: 'ver', peca: d.ids[q - 1], t: `${d.nome}: há ${['duas', 'três', 'quatro'][q - 2] ?? q} peças no mesmo lugar${conta ? `, e ${q === 2 ? 'as duas' : 'todas'} entram na conta` : ''}.` }); } };
    if (!amb.length) {
      if (n.paredes.some((p) => p.tipo !== 'muro' && p.tipo !== 'aberto')) out.push({ id: 'sem-comodo', ni, jaDiz: true, t: `${n.nome}: as paredes ainda não fecham nenhum cômodo.` });
      if (!topo && ambientes(casa.niveis[ni + 1]).length) pedeEscada();
      emDobro(); return;
    }
    const abertos = abertosDe(n, amb);
    if (abertos.length) out.push({ id: 'comodo-aberto', ni, t: `${eLista(abertos.map((c) => c.nome))} ${abertos.length > 1 ? 'perderam uma parede e saíram' : 'perdeu uma parede e saiu'} da conta.` });
    const { entrada, presos, ilha, atras } = acessoDosComodos(casa, ni);
    // Sem escada ninguém chega ao pavimento: o aviso dela vem antes, e é ela que diz para onde a porta abre.
    const semEscada = ni > 0 && !casa.niveis[ni - 1].escadas.length;
    if (presos.length && !semEscada) out.push({ id: 'sem-porta', ni, acao: 'abrir', t: ilha ? `${presos.length} cômodos não têm porta para o resto da casa.` : presos.length === 1 ? `${presos[0].nome} está sem porta.` : `${presos.length} cômodos estão sem porta.` });
    else if (!entrada) out.push({ id: 'sem-entrada', ni, acao: 'abrir', t: 'A casa está sem porta para a rua.' });
    else {
      const escuros = semJanela(n), cabem = escuros.filter((x) => x.cabe);
      if (cabem.length) out.push({ id: 'sem-janela', ni, acao: 'abrir', t: cabem.length === 1 ? `${cabem[0].c.nome} está sem janela.` : `${cabem.length} cômodos estão sem janela.` });
      else if (escuros.length) out.push({ id: 'sem-janela', ni, acao: 'ver', peca: escuros[0].c.id, t: `${escuros[0].c.nome} está sem janela: nenhuma parede dá para fora.` });
    }
    if (atras.length) out.push({ id: 'passagem', ni, acao: 'ver', peca: atras[0].c.id, t: atras.length === 1 ? `${atras[0].c.nome} só tem entrada por dentro de ${atras[0].por.nome}.` : `${atras.length} cômodos só têm entrada por dentro de um quarto.` });
    emDobro();
    // Um cômodo entrou na frente da janela do outro: ela fica, porque foi posta de propósito, mas a pessoa precisa saber.
    const dentro = n.aberturas.filter((o) => o.tipo === 'janela' && ladosDaAbertura(n, o).every((q) => q !== 'fora' && !['varanda', 'garagem'].includes(amb.find((a) => a.c.id === q)?.c.uso ?? '')));
    if (dentro.length) out.push({ id: 'janela-interna', ni, acao: 'ver', peca: dentro[0].id, t: dentro.length === 1 ? '1 janela dá para dentro de outro cômodo.' : `${dentro.length} janelas dão para dentro de outro cômodo.` });
    const cima = casa.niveis[ni + 1], degraus = n.escadas.map((e) => caixaDaEscada(e, alturaDaEscada(casa, ni))), embaixo = n.moveis.find((m) => m.tipo !== 'arvore' && degraus.some((q) => seCruzam(q, caixaGirada(m.p, m.w, m.d, m.rot))));
    if (embaixo) out.push({ id: 'movel-escada', ni, acao: 'ver', peca: embaixo.id, t: `${MOVEIS[embaixo.tipo].label}: a escada passa por cima.` });
    if (topo && n.escadas.length) out.push({ id: 'escada-solta', ni, acao: 'ver', peca: n.escadas[0].id, t: 'A escada não leva a nenhum pavimento.' });
    // Parede baixa cabe debaixo da escada, como a do armário; a que vai até o teto, não.
    const cheias = { paredes: n.paredes.filter((w) => alturaDe(n, w) > n.h - 0.1) };
    for (const e of n.escadas) {
      const m = escadaMedidas(e, alturaDaEscada(casa, ni));
      if (atravessado(cheias, { id: '', tipo: 'mesa', p: e.p, w: m.larg, d: m.comp, rot: e.rot })) { out.push({ id: 'escada-parede', ni, acao: 'ver', peca: e.id, t: 'A escada atravessa uma parede.' }); break; }
      const H = alturaDaEscada(casa, ni), { pe, chega } = patamaresDaEscada(e, H, 0.6), semPe = !vagoEm(n, pe), naRua = !amb.some((a) => dentroDe(e.p, a.f.poly));
      if (semPe || (cima && ambientes(cima).length > 0 && (!vagoEm(cima, caixaDaEscada(e, H)) || !vagoEm(cima, chega)))) { out.push({ id: 'escada-presa', ni, acao: 'ver', peca: e.id, t: naRua ? 'A escada está fora da casa.' : semPe ? 'A escada começa colada numa parede.' : `A escada não tem onde chegar ${noNivel(cima!)}.` }); break; }
      const emCima = !!cima && ambientes(cima).length > 0 && fechaCaminho(cima, caixaDaEscada(e, H), chega);
      if (emCima || fechaCaminho(n, caixaDaEscada(e, H), pe)) { out.push({ id: 'escada-fecha', ni, acao: 'ver', peca: e.id, t: emCima ? `O vão da escada fecha o caminho até uma porta ${noNivel(cima!)}.` : 'A escada fecha o caminho até uma porta.' }); break; }
    }
    if (!n.telhados.length && semTeto(n, casa.niveis[ni + 1]).some((r) => r.w > 1 && r.d > 1)) out.push({ id: 'sem-telhado', ni, acao: 'telhado', jaDiz: true, t: topo ? 'A casa está sem telhado.' : `Parte ${doNivel(n)} está sem cobertura.` });
    else if (n.telhados.length && semCobertura(n, casa.niveis[ni + 1]).length) out.push({ id: 'sem-telhado', ni, acao: 'telhado', jaDiz: true, t: topo ? 'Parte da casa está sem telhado.' : `Parte ${doNivel(n)} está sem cobertura.` });
    // O telhado é reto na planta: em volta de uma casa inclinada ele cobre o retângulo inteiro, e a conta vai junto.
    const contorno = analisar(n.paredes).fora, torta = contorno.some((f) => f.poly.some((a, i) => { const b = f.poly[(i + 1) % f.poly.length]; return Math.min(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) > 0.3; })), sobra = torta && n.telhados.length ? sobraDoTelhado(n, contornoAcima(casa, ni)) : 0;
    if (sobra > 0.25 * contorno.reduce((s, f) => s + areaDe(f.poly), 0)) out.push({ id: 'telhado-sobra', ni, acao: 'ver', peca: [...n.telhados].sort((a, b) => b.w * b.d - a.w * a.d)[0].id, t: `O telhado passa ${Math.round(sobra)} m² da casa: ele é reto e não acompanha parede inclinada.` });
    const portas = n.aberturas.filter((o) => o.tipo === 'porta').map((o) => ({ o, w: n.paredes.find((p) => p.id === o.parede)! })), presa = n.moveis.filter((m) => atravessado(n, m));
    // Menos de 45 cm livres diante da porta: ela não abre, ou ninguém passa.
    const tampa = n.moveis.filter((m) => m.tipo !== 'arvore' && !presa.includes(m) && portas.some(({ o, w }) => !(m.tipo === 'carro' && o.modelo === 'portao') && noCaminho(w, o.pos, o.w, caixaGirada(m.p, m.w, m.d, m.rot), 0.45)));
    if (tampa.length) out.push({ id: 'movel-porta', ni, acao: 'ver', peca: tampa[0].id, t: tampa.length === 1 ? `${MOVEIS[tampa[0].tipo].label}: está na frente de uma porta.` : `${tampa.length} móveis estão na frente de uma porta.` });
    const naRua = abertos.length ? [] : portas.filter(({ o }) => o.modelo !== 'vao' && !PORTAS_DA_RUA.includes(o.modelo as ModeloPorta) && ladosDaAbertura(n, o).includes('fora'));
    if (naRua.length) out.push({ id: 'porta-rua', ni, acao: 'ver', peca: naRua[0].o.id, t: naRua.length === 1 ? '1 porta interna dá para a rua. Troque por uma de entrada ou de alumínio.' : `${naRua.length} portas internas dão para a rua. Troque por portas de entrada ou de alumínio.` });
    // A parede baixou, ou a abertura foi levada para um muro: ela fica com a medida, porque a parede pode subir de novo.
    const altas = n.aberturas.filter((o) => { const w = n.paredes.find((p) => p.id === o.parede); return !!w && o.peit + o.h > alturaDe(n, w) + 0.01; }), nome = (o: Abertura) => (o.tipo === 'janela' ? 'janela' : 'porta');
    if (altas.length) out.push({ id: 'abertura-alta', ni, acao: 'ver', peca: altas[0].id, t: altas.length === 1 ? `1 ${nome(altas[0])} passa do alto da parede.` : `${altas.length} ${altas.every((o) => nome(o) === nome(altas[0])) ? `${nome(altas[0])}s` : 'portas e janelas'} passam do alto da parede.` });
    const furam = furamEmCima(casa, ni);
    if (furam.ps.length) out.push({ id: 'parede-alta', ni, acao: 'ver', peca: furam.ps[0].id, t: `${furam.ps.length === 1 ? '1 parede passa do teto e atravessa' : `${furam.ps.length} paredes passam do teto e atravessam`} ${furam.telhado ? 'o telhado' : 'o piso de cima'}.` });
    const semParede = divisas(n).filter((d) => d.w.tipo === 'aberto' && d.x !== 'fora' && d.y !== 'fora').flatMap((d) => [d.x, d.y].map((q, i) => ({ c: amb.find((a) => a.c.id === q)?.c, por: amb.find((a) => a.c.id === [d.y, d.x][i])?.c, w: d.w }))).find((x) => x.c?.uso === 'banheiro' && x.por?.uso !== 'banheiro');
    if (semParede) out.push({ id: 'banheiro-aberto', ni, acao: 'ver', peca: semParede.w.id, t: `${semParede.c!.nome} está aberto para ${semParede.por?.nome ?? 'outro cômodo'}: falta uma parede.` });
    const finas = portas.filter(({ o }) => o.w < 0.595 && !['vao', 'portao'].includes(o.modelo));
    if (finas.length) out.push({ id: 'porta-estreita', ni, acao: 'ver', peca: finas[0].o.id, t: finas.length === 1 ? `1 porta tem só ${Math.round(finas[0].o.w * 100)} cm de largura.` : `${finas.length} portas têm menos de 60 cm de largura.` });
    if (presa.length) out.push({ id: 'movel-parede', ni, acao: 'ver', peca: presa[0].id, t: presa.length === 1 ? `${MOVEIS[presa[0].tipo].label}: há uma parede passando pelo meio.` : `${presa.length} móveis estão com uma parede passando pelo meio.` });
    const soltos = n.pilares.length;
    if ((!soltos || !temEstrutura(n)) && n.paredes.some((p) => PAREDES[p.tipo].esp > 0.1 && p.tipo !== 'muro')) out.push({ id: 'sem-estrutura', ni, acao: 'estrutura', jaDiz: true, t: soltos ? `${n.nome} tem ${soltos === 1 ? '1 pilar' : `${soltos} pilares`} e nenhuma viga.` : `${n.nome} está sem pilares${n.vigas.length ? '' : ' e vigas'}.` });
    if (n.laje === 'nenhuma' && cima && areasDoNivel(cima).construida > 0) out.push({ id: 'sem-laje', ni, acao: 'laje', jaDiz: true, t: `Falta a laje entre ${n.nome} e ${cima.nome}.` });
    const solto = semApoio(casa, ni);
    if (solto && cima) out.push({ id: 'sem-apoio', ni: ni + 1, acao: 'ver', peca: solto.id, jaDiz: true, t: `${cima.nome} passa ${dec(solto.d)} m para fora ${doNivel(n)}, sem pilar embaixo.` });
    pedeEscada();
    for (const t of n.telhados) if (t.tipo !== 'laje' && t.incl < TELHAS[t.telha].min) { out.push({ id: 'telha-rasa', ni, acao: 'telha', t: `${TELHAS[t.telha].label} pede inclinação de ${TELHAS[t.telha].min}% ou mais.` }); break; }
  });
  const passa = foraDoLote(casa);
  if (passa > 0.1) out.push({ id: 'fora-do-terreno', ni: 0, t: `A casa passa ${dec(passa)} m do terreno.` });
  return out;
}

/* ================= planilhas ================= */

/** Texto que o Excel leria como fórmula ganha um apóstrofo; número fica como está. */
const cel = (c: string) => { const x = /^[=+\-@\t\r]/.test(c) && !/^-\d+(,\d+)?$/.test(c) ? `'${c}` : c; return /[;"\n\r\t]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; };
const csv = (rows: string[][]) => rows.map((r) => r.map(cel).join(';')).join('\n');
const dec = (n: number, d = 2) => n.toFixed(d).replace('.', ',');
const margemTexto = (casa: Pick<Casa, 'margin'>) => casa.margin.toLocaleString('pt-BR', { maximumFractionDigits: 2, useGrouping: false });
export function orcamentoCSV(casa: Casa): string {
  const o = orcar(casa), f = (n: number) => dec(conv(casa, n)), m = casa.currency;
  const rows = [['Etapa', 'Item', 'Qtd', 'Unidade', `Material un. (${m})`, `Mão de obra un. (${m})`, `Total (${m})`]];
  // Porta e janela saem contadas, com o preço médio de cada uma: quantidade × preço fecha com o total da linha.
  for (const l of o.linhas) { const n = l.pecas ?? l.qtd, k = l.qtd / n; rows.push([l.etapa, l.t, dec(n), l.un, f(l.mat * k), f(l.mo * k), f(l.total)]); }
  rows.push([], ['', 'Material', '', '', '', '', f(o.mat)], ['', 'Mão de obra', '', '', '', '', f(o.mo)], ['', `Margem (${margemTexto(casa)}%)`, '', '', '', '', f(o.margem)], ['', 'Total', '', '', '', '', f(o.total)], ['', 'Por m² construído', dec(o.area), 'm²', '', '', f(o.m2)]);
  return csv(rows);
}
/** O orçamento que vai para o quadro. Os números saem à brasileira em qualquer moeda, como as quantidades. */
export function orcamentoNoQuadro(casa: Casa): string {
  const o = orcar(casa), f = (v: number) => conv(casa, v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), cel = (t: string) => t.replace(/;/g, ',');
  return ['Etapa;Item;Qtd;Unid.;Total', ...o.linhas.map((l) => `${l.etapa};${cel(l.t)};${qtdTexto(l)};${l.un};${f(l.total)}`), ...(o.margem > 0 ? [`;Margem ${margemTexto(casa)}%;;;${f(o.margem)}`] : []), `*Total (${casa.currency});;;;*${f(o.total)}`].join('\n');
}
/** Tabela de preços para editar fora e trazer de volta (sempre em reais). */
export function precosCSV(casa: Casa): string {
  return csv([['codigo', 'item', 'unidade', 'material', 'mao_de_obra'], ...Object.entries(INSUMOS).map(([id, i]) => { const p = precoDe({ ...casa, labor: true }, id); return [id, i.t, i.un, dec(p.mat), dec(p.mo)]; })]);
}
/** Número escrito à brasileira. Só com ponto, um grupo de três algarismos é milhar (1.500) e o resto é decimal (15.5). */
const numero = (s = '') => { const x = s.replace(/R\$|\s/gi, ''); return /^([1-9]\d{0,2}(\.\d{3})+|\d+)(,\d+)?$/.test(x) ? Number(x.replace(/\./g, '').replace(',', '.')) : /^\d+\.\d+$/.test(x) ? Number(x) : null; };
/** As células de uma planilha em texto. Aspas protegem o separador e a quebra de linha. */
function celulas(texto: string, sep: string) {
  const rows: string[][] = [[]];
  for (const [, c, fim] of texto.matchAll(new RegExp(`("(?:[^"]|"")*"|[^${sep}\\n]*)(${sep}|\\n|$)`, 'g'))) { rows[rows.length - 1].push(c.trim().replace(/^"([^]*)"$/, '$1').replace(/""/g, '"').trim()); if (fim === '\n') rows.push([]); }
  return rows;
}
/** Lê a tabela de volta, separada por ponto e vírgula, tabulação ou vírgula: só vira preço próprio o que ficou diferente do que já valia. */
export function lerPrecosCSV(texto: string, casa: Casa): { prices: Record<string, number>; mudou: number; /** linhas da tabela que o arquivo tinha */ lidos: number } {
  const prices = { ...(casa.prices ?? {}) }, limpo = texto.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'), titulo = (r: string[]) => r.some((c) => /^c[oó]digo$/i.test(c));
  const rows = [';', '\t', ','].map((s) => celulas(limpo, s)).find((x) => x.some((r) => titulo(r) || Object.hasOwn(INSUMOS, r[0]))) ?? [], cab = rows.find(titulo);
  const [ci, cm, co] = ([[/^c[oó]digo$/i, 0], [/^material/i, 3], [/^m[aã]o/i, 4]] as const).map(([re, sem]) => (cab ? cab.findIndex((c) => re.test(c)) : sem));
  let mudou = 0, lidos = 0;
  for (const c of rows) {
    const id = c[ci];
    if (!Object.hasOwn(INSUMOS, id ?? '')) continue;
    lidos++;
    const p = precoDe({ ...casa, labor: true }, id), [m, o] = [c[cm], c[co]].map((v) => { const x = numero(v); return x != null && x <= PRECO_MAX ? x : null; });
    if (m != null && Math.abs(m - p.mat) > 0.004) { prices[id] = m; mudou++; }
    if (o != null && Math.abs(o - p.mo) > 0.004) { prices[`${id}:mo`] = o; mudou++; }
  }
  return { prices, mudou, lidos };
}
