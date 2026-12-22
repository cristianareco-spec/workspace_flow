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
  ambientes, analisar, areaDe, areaTelhado, areasDaCasa, areasDoNivel, alturaDaEscada, compDe, contornos, ESP_LAJE, escadaMedidas, espDe, forroDe, inserirParede, JANELAS, ladosDaAbertura, MOVEIS, nivelDeComodos, noTrecho, novaAbertura, PAREDES, PISOS, pontasLivres, PORTAS, semTeto, TELHAS,
  type Abertura, type Casa, type ModeloPorta, type Nivel, type Padrao, type Parede, type Pt, type Regiao, type Telhado, type TipoMovel,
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
export const INSUMOS: Record<string, Insumo> = {
  baldrame: I('Fundação', 'Baldrame de concreto armado 15×30 cm', 'm', 92, 68, { nota: 'Com impermeabilização' }),
  sapata: I('Fundação', 'Sapata 60×60 cm', 'un', 235, 165), sapata_sobrado: I('Fundação', 'Sapata 90×90 cm (dois pavimentos ou mais)', 'un', 430, 270), estaca: I('Fundação', 'Estaca broca Ø 25 cm, 4 m', 'un', 190, 180),
  radier: I('Fundação', 'Radier de 12 cm com tela', 'm²', 148, 52), lastro: I('Fundação', 'Lastro e contrapiso no térreo', 'm²', 52, 34),
  concreto: I('Estrutura', 'Concreto fck 25', 'm³', 540, 130, { perda: 0.05 }), aco: I('Estrutura', 'Aço CA-50 cortado e dobrado', 'kg', 8.9, 4.6, { perda: 0.1 }), forma: I('Estrutura', 'Forma de madeira', 'm²', 42, 46),
  laje_trelicada: I('Estrutura', 'Laje treliçada com capa', 'm²', 122, 58), laje_macica: I('Estrutura', 'Laje maciça de 12 cm', 'm²', 178, 92),
  degrau: I('Estrutura', 'Revestimento de degrau', 'm', 98, 52, { fino: true }), corrimao: I('Estrutura', 'Guarda-corpo e corrimão', 'm', 260, 90, { fino: true }),
  bloco14: I('Alvenaria', 'Bloco cerâmico 14×19×39', 'un', 2.93, 0, { perda: 0.05 }), bloco9: I('Alvenaria', 'Bloco cerâmico 9×19×39', 'un', 2.2, 0, { perda: 0.05 }), macico: I('Alvenaria', 'Tijolo maciço 5×10×20', 'un', 0.95, 0, { perda: 0.05 }),
  bloco_conc: I('Alvenaria', 'Bloco de concreto 14×19×39', 'un', 4.4, 0, { perda: 0.05 }), argamassa: I('Alvenaria', 'Argamassa de assentamento', 'm³', 520, 0, { perda: 0.1 }),
  assentar: I('Alvenaria', 'Assentar blocos', 'm²', 0, 58), assentar_macico: I('Alvenaria', 'Assentar tijolo maciço', 'm²', 0, 88), drywall: I('Alvenaria', 'Parede de drywall pronta', 'm²', 96, 58),
  verga: I('Alvenaria', 'Verga e contraverga', 'm', 26, 18), pano_vidro: I('Esquadrias', 'Pano de vidro temperado 10 mm', 'm²', 520, 130, { fino: true }),
  estrut_pesada: I('Cobertura', 'Madeiramento para telha pesada', 'm²', 92, 52), estrut_leve: I('Cobertura', 'Estrutura leve de telhado', 'm²', 58, 34),
  telha_ceramica: I('Cobertura', 'Telha cerâmica', 'un', 2.6, 0, { perda: 0.05 }), telha_concreto: I('Cobertura', 'Telha de concreto', 'un', 4.2, 0, { perda: 0.05 }), telha_fibrocimento: I('Cobertura', 'Telha de fibrocimento 6 mm', 'm²', 42, 0, { perda: 0.1 }),
  telha_metalica: I('Cobertura', 'Telha metálica trapezoidal', 'm²', 68, 0, { perda: 0.1 }), telha_termica: I('Cobertura', 'Telha térmica (sanduíche)', 'm²', 168, 0, { perda: 0.1 }), telha_shingle: I('Cobertura', 'Telha shingle com OSB e manta', 'm²', 178, 0, { perda: 0.1 }),
  telhar: I('Cobertura', 'Colocar telhas', 'm²', 0, 34), cumeeira: I('Cobertura', 'Cumeeira e espigão', 'm', 28, 18), calha: I('Cobertura', 'Calha e rufo', 'm', 58, 34), imperm: I('Cobertura', 'Impermeabilização de laje', 'm²', 72, 48), platibanda: I('Cobertura', 'Platibanda de 50 cm pronta', 'm', 92, 74),
  ...Object.fromEntries((Object.keys(PORTAS) as (keyof typeof PORTAS)[]).map((k) => { const p = { interna: [560, 170], banheiro: [540, 170], externa: [1480, 260], aluminio: [890, 190], correr: [3150, 420], portao: [3900, 480], vao: [60, 40] }[k]; return [`porta_${k}`, I('Esquadrias', PORTAS[k].label, 'un', p[0], p[1], { fino: true, nota: 'Preço para a medida padrão; outra medida é proporcional' })]; })),
  ...Object.fromEntries((Object.keys(JANELAS) as (keyof typeof JANELAS)[]).map((k) => { const p = { correr2: [820, 160], correr4: [1690, 240], maximar: [430, 110], fixo: [980, 190] }[k]; return [`janela_${k}`, I('Esquadrias', JANELAS[k].label, 'un', p[0], p[1], { fino: true, nota: 'Preço para a medida padrão; outra medida é proporcional' })]; })),
  reboco: I('Revestimentos', 'Chapisco e reboco interno', 'm²', 15, 38), reboco_ext: I('Revestimentos', 'Chapisco e reboco externo', 'm²', 19, 48),
  azulejo: I('Revestimentos', 'Azulejo com argamassa e rejunte', 'm²', 72, 60, { fino: true, perda: 0.1 }),
  contrapiso: I('Pisos e forros', 'Contrapiso', 'm²', 24, 28), rodape: I('Pisos e forros', 'Rodapé', 'm', 19, 13, { fino: true }),
  piso_ceramica: I('Pisos e forros', 'Piso cerâmico', 'm²', 62, 48, { fino: true, perda: 0.1 }), piso_porcelanato: I('Pisos e forros', 'Piso de porcelanato', 'm²', 112, 66, { fino: true, perda: 0.1 }), piso_laminado: I('Pisos e forros', 'Piso laminado', 'm²', 96, 26, { fino: true, perda: 0.1 }),
  piso_vinilico: I('Pisos e forros', 'Piso vinílico', 'm²', 128, 32, { fino: true, perda: 0.1 }), piso_madeira: I('Pisos e forros', 'Piso de madeira maciça', 'm²', 295, 88, { fino: true, perda: 0.1 }), piso_marmore: I('Pisos e forros', 'Piso de mármore ou granito', 'm²', 390, 98, { fino: true, perda: 0.1 }),
  piso_cimento: I('Pisos e forros', 'Cimento queimado', 'm²', 34, 42), piso_deck: I('Pisos e forros', 'Deck de madeira', 'm²', 265, 85, { fino: true, perda: 0.1 }),
  forro_laje: I('Pisos e forros', 'Reboco de teto', 'm²', 13, 34), forro_gesso: I('Pisos e forros', 'Forro de gesso', 'm²', 46, 36), forro_pvc: I('Pisos e forros', 'Forro de PVC', 'm²', 52, 27), forro_madeira: I('Pisos e forros', 'Forro de madeira', 'm²', 108, 58, { fino: true }),
  ponto_eletrico: I('Elétrica', 'Ponto elétrico (luz, tomada ou interruptor)', 'un', 88, 74), quadro: I('Elétrica', 'Quadro, disjuntores e entrada de energia', 'un', 1480, 980),
  ponto_agua: I('Hidráulica', 'Ponto de água', 'un', 96, 98), ponto_esgoto: I('Hidráulica', 'Ponto de esgoto', 'un', 102, 96), caixa_agua: I('Hidráulica', "Caixa d'água 1.000 L com barrilete", 'un', 940, 420),
  kit_banheiro: I('Hidráulica', 'Louças e metais do banheiro', 'un', 2150, 480, { fino: true, nota: 'Vaso, lavatório, torneira, chuveiro e acessórios' }), kit_cozinha: I('Hidráulica', 'Bancada, cuba e torneira da cozinha', 'un', 1480, 320, { fino: true }), kit_tanque: I('Hidráulica', 'Tanque e torneiras', 'un', 480, 140, { fino: true }),
  pintura: I('Pintura', 'Massa e pintura interna', 'm²', 13, 21), pintura_ext: I('Pintura', 'Textura e pintura externa', 'm²', 17, 24), pintura_teto: I('Pintura', 'Pintura de teto', 'm²', 9, 17),
  ...Object.fromEntries((Object.keys(MOVEIS) as (keyof typeof MOVEIS)[]).map((k) => [`movel_${k}`, I('Móveis', MOVEIS[k].label, 'un', { cama: 2400, solteiro: 1200, sofa: 2800, tv: 1300, mesa: 1900, armario: 2600, geladeira: 3400, fogao: 1500, pia: 0, vaso: 0, chuveiro: 1100, carro: 0, piscina: 42000, arvore: 280 }[k], 0, { fino: !['carro', 'arvore'].includes(k) })])),
  locacao: I('Geral', 'Limpar o terreno e marcar a obra', 'm²', 14, 16), limpeza: I('Geral', 'Limpeza final', 'm²', 5, 11), canteiro: I('Geral', 'Canteiro, andaime, ferramentas e caçambas', 'm²', 58, 26), mestre: I('Geral', 'Mestre de obras e acompanhamento', 'm²', 0, 108),
};
const FINO: Record<Padrao, number> = { economico: 0.62, medio: 1, alto: 2 };
const BASE: Record<Padrao, number> = { economico: 0.9, medio: 1, alto: 1.08 };

/** Peças que não se desenham à mão, mas custam: a laje de cada pavimento, o radier e o que é da obra toda. */
export const nomeDerivado = (id: string, casa: Casa) => (id === 'radier' ? 'Radier' : id === 'geral' ? 'Obra toda' : id.startsWith('laje:') ? `Laje sobre ${casa.niveis.find((n) => 'laje:' + n.id === id)?.nome.toLowerCase() ?? 'o pavimento'}` : id.startsWith('extra:') ? 'Item extra' : '');

/* ================= levantamento ================= */

export type UsoInsumo = { peca: string; insumo: string; qtd: number };
const cacheLev = new WeakMap<Casa, UsoInsumo[]>();
const BLOCO: Partial<Record<Parede['tipo'], { id: string; m2: number; arg: number; mo: string }>> = {
  bloco14: { id: 'bloco14', m2: 12.5, arg: 0.0135, mo: 'assentar' }, bloco9: { id: 'bloco9', m2: 12.5, arg: 0.009, mo: 'assentar' },
  macico: { id: 'macico', m2: 79.4, arg: 0.025, mo: 'assentar_macico' }, muro: { id: 'bloco_conc', m2: 12.5, arg: 0.0135, mo: 'assentar' },
};
const uni = (a: Pt, b: Pt): Pt => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };

/** Altura de alvenaria: até a viga quando há uma em cima; senão, até o teto. */
export function alturaAlvenaria(n: Nivel, p: Parede) {
  if (p.h != null) return p.h;
  if (p.tipo === 'muro') return 2;
  const v = n.vigas.find((x) => noTrecho(x.a, p.a, p.b).d < 0.1 && noTrecho(x.b, p.a, p.b).d < 0.1 && Math.hypot(x.a[0] - x.b[0], x.a[1] - x.b[1]) > compDe(p) * 0.6) ?? n.vigas.find((x) => noTrecho(p.a, x.a, x.b).d < 0.1 && noTrecho(p.b, x.a, x.b).d < 0.1);
  return n.h - (v ? Math.max(0, v.h - ESP_LAJE[n.laje]) : 0);
}
/** Contorno do telhado que não encosta em outra peça, por lado (n, s, o, l), em metros. */
function ladosLivres(t: Telhado, ts: Telhado[]) {
  const mede = (a: Pt, b: Pt, f: Pt) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(2, Math.ceil(L / 0.1)); let q = 0; for (let i = 0; i < k; i++) { const s = (i + 0.5) / k, p: Pt = [a[0] + (b[0] - a[0]) * s + f[0], a[1] + (b[1] - a[1]) * s + f[1]]; if (!ts.some((o) => o.id !== t.id && p[0] > o.x && p[0] < o.x + o.w && p[1] > o.y && p[1] < o.y + o.d)) q++; } return (L * q) / k; };
  const { x, y, w, d } = t, e = 0.05;
  return { n: mede([x, y], [x + w, y], [0, -e]), s: mede([x, y + d], [x + w, y + d], [0, e]), o: mede([x, y], [x, y + d], [-e, 0]), l: mede([x + w, y], [x + w, y + d], [e, 0]) };
}
/** Pontos elétricos de um cômodo: uma tomada a cada 5 m de parede (3,5 m em cozinha e serviço), luz e interruptor. O padrão alto leva metade a mais de tomadas. */
export function pontosEletricos(uso: string, per: number, area: number, padrao: Padrao = 'medio') {
  const tom = uso === 'banheiro' ? 2 : uso === 'cozinha' || uso === 'servico' ? Math.max(2, Math.ceil(per / 3.5 - 1e-6)) : uso === 'varanda' || uso === 'garagem' || uso === 'circulacao' ? Math.max(1, Math.floor(per / 10)) : Math.max(2, Math.ceil(per / 5 - 1e-6));
  return { tomadas: padrao === 'alto' ? Math.ceil(tom * 1.5) : tom, luz: Math.max(1, Math.ceil(area / 12 - 1e-6)), interruptor: 1 };
}
const HIDRA: Record<string, { agua: number; esgoto: number; kit: string }> = { banheiro: { agua: 3, esgoto: 4, kit: 'kit_banheiro' }, cozinha: { agua: 1, esgoto: 1, kit: 'kit_cozinha' }, servico: { agua: 2, esgoto: 2, kit: 'kit_tanque' } };

export function levantar(casa: Casa): UsoInsumo[] {
  const pronto = cacheLev.get(casa);
  if (pronto) return pronto;
  const out: UsoInsumo[] = [];
  const poe = (peca: string, insumo: string, qtd: number) => { if (qtd > 1e-6) out.push({ peca, insumo, qtd: qtd * (1 + (INSUMOS[insumo]?.perda ?? 0)) }); };
  const conc = (peca: string, vol: number, kgM3: number, forma: number) => { poe(peca, 'concreto', vol); poe(peca, 'aco', vol * kgM3); poe(peca, 'forma', forma); };
  let molhado = 0, luz = 0;
  casa.niveis.forEach((n, ni) => {
    const terreo = ni === 0, cont = contornos(n.paredes), amb = ambientes(n), an = analisar(n.paredes);
    const lados = new Map(n.aberturas.map((o) => [o.id, ladosDaAbertura(n, o)])), daParede = (id: string) => n.aberturas.filter((o) => o.parede === id);
    const alt = new Map(n.paredes.map((p) => [p.id, alturaAlvenaria(n, p)]));
    const coberta = new Map<string, number>(); // metros de lado já atribuídos a um cômodo ou à rua
    const pinta = (peca: string, dentro: boolean, m2: number) => { if (casa.incl.pintura) poe(peca, dentro ? 'pintura' : 'pintura_ext', m2); };
    const seco = (p: Parede) => p.tipo === 'drywall' || p.tipo === 'vidro' || p.tipo === 'aberto';
    const por = new Map(n.paredes.map((p) => [p.id, p]));

    /* acabamento: lado de dentro, cômodo por cômodo */
    for (const { c, f } of amb) {
      let rod = 0;
      for (const l of f.lados) {
        const p = por.get(l.parede)!;
        coberta.set(p.id, (coberta.get(p.id) ?? 0) + l.len);
        if (p.tipo === 'aberto' || p.tipo === 'vidro') continue;
        const H = p.tipo === 'muro' ? 0 : Math.min(n.h, p.h ?? n.h), vaos = daParede(p.id).filter((o) => lados.get(o.id)!.includes(c.id) && noLado(p, o, l));
        const bruta = Math.max(0, l.len * H - vaos.reduce((s, o) => s + o.w * o.h, 0));
        const ate = c.parede === 'azulejo' ? H : c.parede === 'meia' ? Math.min(1.5, H) : 0;
        const az = ate ? Math.max(0, l.len * ate - vaos.reduce((s, o) => s + o.w * Math.max(0, Math.min(ate, o.peit + o.h) - Math.min(ate, o.peit)), 0)) : 0;
        if (!seco(p)) poe(p.id, 'reboco', bruta);
        poe(c.id, 'azulejo', az);
        pinta(p.id, true, bruta - az);
        rod += l.len - vaos.filter((o) => o.tipo === 'porta').reduce((s, o) => s + o.w, 0);
      }
      const forro = forroDe(n, c), externo = c.uso === 'garagem' || c.uso === 'varanda';
      if (terreo && casa.fundacao !== 'radier') poe(c.id, 'lastro', f.area); else poe(c.id, 'contrapiso', f.area);
      if (c.piso !== 'nenhum') poe(c.id, `piso_${c.piso}`, f.area);
      if (c.parede === 'pintura' && !externo) poe(c.id, 'rodape', Math.max(0, rod));
      if (forro !== 'nenhum') { poe(c.id, `forro_${forro}`, f.area); if (casa.incl.pintura && (forro === 'laje' || forro === 'gesso')) poe(c.id, 'pintura_teto', f.area); }
      if (casa.incl.eletrica) { const e = pontosEletricos(c.uso, f.per, f.area, casa.padrao); poe(c.id, 'ponto_eletrico', e.tomadas + e.luz + e.interruptor); luz++; }
      const h = HIDRA[c.uso];
      if (casa.incl.hidraulica && h) { poe(c.id, 'ponto_agua', h.agua); poe(c.id, 'ponto_esgoto', h.esgoto); poe(c.id, h.kit, 1); molhado++; }
    }
    /* acabamento: lado da rua */
    for (const f of an.fora) for (const l of f.lados) {
      const p = por.get(l.parede)!;
      coberta.set(p.id, (coberta.get(p.id) ?? 0) + l.len);
      if (seco(p) && p.tipo !== 'drywall') continue;
      const H = p.h ?? n.h + ESP_LAJE[n.laje], vaos = daParede(p.id).filter((o) => lados.get(o.id)!.includes('fora') && noLado(p, o, l));
      const m2 = Math.max(0, l.len * H - vaos.reduce((s, o) => s + o.w * o.h, 0));
      if (p.tipo !== 'drywall') poe(p.id, 'reboco_ext', m2);
      pinta(p.id, false, m2);
    }
    /* o corpo de cada parede */
    for (const p of n.paredes) {
      const poly = cont.get(p.id);
      if (!poly) continue;
      const comp = areaDe(poly) / espDe(p), H = alt.get(p.id)!, vaos = daParede(p.id).reduce((s, o) => s + o.w * o.h, 0), m2 = Math.max(0, comp * H - vaos), b = BLOCO[p.tipo];
      if (b) { poe(p.id, b.id, m2 * b.m2); poe(p.id, 'argamassa', m2 * b.arg); poe(p.id, b.mo, m2); }
      else if (p.tipo === 'drywall') poe(p.id, 'drywall', m2);
      else if (p.tipo === 'vidro') poe(p.id, 'pano_vidro', m2);
      // Parede solta ou muro: os dois lados ainda não foram contados.
      if ((coberta.get(p.id) ?? 0) < comp * 0.5 && p.tipo !== 'vidro') { const dentro = p.tipo !== 'muro'; if (p.tipo !== 'drywall') poe(p.id, dentro ? 'reboco' : 'reboco_ext', m2 * 2); pinta(p.id, dentro, m2 * 2); }
      if (terreo && p.tipo !== 'drywall' && (casa.fundacao === 'baldrame' || casa.fundacao === 'estacas' || (p.tipo === 'muro' && casa.fundacao !== 'nenhuma'))) poe(p.id, 'baldrame', comp);
      for (const o of daParede(p.id)) {
        const m = o.tipo === 'janela' ? JANELAS[o.modelo as keyof typeof JANELAS] : PORTAS[o.modelo as keyof typeof PORTAS];
        poe(o.id, `${o.tipo}_${o.modelo}`, o.modelo === 'vao' ? 1 : (o.w * o.h) / (m.w * m.h));
        if (b) poe(o.id, 'verga', (o.w + 0.3) * (o.tipo === 'janela' ? 2 : 1));
      }
    }
    /* estrutura */
    for (const p of n.pilares) {
      const H = n.h + ESP_LAJE[n.laje];
      conc(p.id, p.w * p.d * H, 110, 2 * (p.w + p.d) * H);
      if (terreo && casa.fundacao === 'baldrame') poe(p.id, casa.niveis.length > 1 ? 'sapata_sobrado' : 'sapata', 1);
      if (terreo && casa.fundacao === 'estacas') poe(p.id, 'estaca', 1);
    }
    for (const v of n.vigas) { const L = Math.hypot(v.a[0] - v.b[0], v.a[1] - v.b[1]); conc(v.id, 0.14 * v.h * L, 85, (2 * v.h + 0.14) * L); }
    const area = areasDoNivel(n).construida;
    if (terreo && casa.fundacao === 'radier') poe('radier', 'radier', area);
    if (n.laje !== 'nenhuma') {
      const furo = n.escadas.reduce((s, e) => { const m = escadaMedidas(e, alturaDaEscada(casa, ni)); return s + m.comp * m.larg; }, 0);
      poe(`laje:${n.id}`, `laje_${n.laje}`, Math.max(0, area - furo));
    }
    for (const e of n.escadas) {
      const A = alturaDaEscada(casa, ni), m = escadaMedidas(e, A), inc = Math.hypot(A, (m.degraus - 1) * m.piso);
      conc(e.id, inc * 0.12 * e.w + (m.degraus * m.espelho * m.piso * e.w) / 2 + (e.tipo === 'U' ? e.w * m.larg * 0.12 : 0), 80, inc * (e.w + 0.36) + m.degraus * m.espelho * e.w);
      poe(e.id, 'degrau', m.degraus * e.w); poe(e.id, 'corrimao', inc);
    }
    /* cobertura */
    if (n.telhados.length) {
      const at = areaTelhado(n.telhados);
      for (const t of n.telhados) {
        const a = at.porPeca.get(t.id)!, lv = ladosLivres(t, n.telhados), vao = t.eixo === 'x' ? t.d : t.w, comp = t.eixo === 'x' ? t.w : t.d, f = Math.hypot(1, t.incl / 100), livres = pontasLivres(t, n.telhados);
        if (t.tipo === 'laje') { poe(t.id, 'imperm', a.planta); poe(t.id, 'platibanda', lv.n + lv.s + lv.o + lv.l); continue; }
        const pesada = t.telha === 'ceramica' || t.telha === 'concreto';
        poe(t.id, pesada ? 'estrut_pesada' : 'estrut_leve', a.inclinada);
        poe(t.id, `telha_${t.telha}`, a.inclinada * (t.telha === 'ceramica' ? 16 : t.telha === 'concreto' ? 10.4 : 1));
        poe(t.id, 'telhar', a.inclinada);
        const [b1, b2] = t.eixo === 'x' ? [lv.n, lv.s] : [lv.o, lv.l], [p1, p2] = t.eixo === 'x' ? [lv.o, lv.l] : [lv.n, lv.s];
        if (t.tipo === 'quatro') { const q = Math.min(vao, comp) + 2 * t.beiral; poe(t.id, 'cumeeira', Math.max(0, comp - vao) + (livres[0] ? 2 : 0) * (q / 2) * Math.hypot(1, f) + (livres[1] ? 2 : 0) * (q / 2) * Math.hypot(1, f)); poe(t.id, 'calha', b1 + b2 + p1 + p2); }
        else {
          poe(t.id, 'cumeeira', comp + (livres[0] ? t.beiral : 0) + (livres[1] ? t.beiral : 0));
          poe(t.id, 'calha', t.tipo === 'uma' ? b2 : b1 + b2);
          // Oitões: o triângulo de alvenaria que fecha as pontas.
          const h = (t.tipo === 'uma' ? vao : vao / 2) * (t.incl / 100), tri = ((vao * h) / 2) * (Number(livres[0]) + Number(livres[1])) + (t.tipo === 'uma' ? comp * h : 0);
          poe(t.id, 'bloco14', tri * 12.5); poe(t.id, 'argamassa', tri * 0.0135); poe(t.id, 'assentar', tri); poe(t.id, 'reboco_ext', tri); pinta(t.id, false, tri);
        }
      }
    }
    if (casa.incl.moveis) for (const m of n.moveis) poe(m.id, `movel_${m.tipo}`, m.tipo === 'piscina' ? (m.w * m.d) / 18 : 1);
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
/** A abertura cai neste trecho do lado da parede? (uma parede pode dividir vários cômodos) */
function noLado(p: Parede, o: Abertura, l: { a: Pt; b: Pt }) {
  const u = uni(p.a, p.b), t = (q: Pt) => (q[0] - p.a[0]) * u[0] + (q[1] - p.a[1]) * u[1], x = [t(l.a), t(l.b)].sort((a, b) => a - b);
  return o.pos > x[0] - 0.01 && o.pos < x[1] + 0.01;
}

/* ================= preço ================= */

/** Preço de um insumo para esta casa: o digitado vale como está; o de referência muda com região e padrão. */
export function precoDe(casa: Pick<Casa, 'prices' | 'regiao' | 'padrao' | 'labor'>, id: string) {
  const i = INSUMOS[id], k = SINAPI.m2[casa.regiao] / SINAPI.m2.brasil, f = i.fino ? FINO[casa.padrao] : BASE[casa.padrao], r = (v: number) => Math.round(v * 100) / 100;
  const pm = casa.prices?.[id], po = casa.prices?.[`${id}:mo`];
  return { mat: pm ?? r(i.mat * k * f), mo: casa.labor ? po ?? r(i.mo * k * (i.fino ? 1 + (FINO[casa.padrao] - 1) * 0.3 : BASE[casa.padrao])) : 0, manual: pm != null || (casa.labor && po != null) };
}
export type Linha = { id: string; etapa: Etapa; t: string; nota?: string; qtd: number; un: string; mat: number; mo: number; total: number; manual: boolean; perda?: number };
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
  const porIns = new Map<string, number>(), porPeca = new Map<string, CustoPeca>();
  const linha = (id: string, qtd: number, f = 1): Linha => { const i = INSUMOS[id], p = P(id); return { id, etapa: i.etapa, t: i.t, ...(i.nota ? { nota: i.nota } : {}), qtd, un: i.un, mat: p.mat, mo: p.mo, total: qtd * (p.mat + p.mo) * f, manual: p.manual, ...(i.perda ? { perda: i.perda } : {}) }; };
  const naPeca = (id: string, l: Linha) => { let c = porPeca.get(id); if (!c) { c = { mat: 0, mo: 0, total: 0, linhas: [] }; porPeca.set(id, c); } const j = c.linhas.find((x) => x.id === l.id); if (j) { j.qtd += l.qtd; j.total += l.total; } else c.linhas.push(l); c.mat += l.qtd * l.mat * k; c.mo += l.qtd * l.mo * k; c.total += l.total; };
  for (const u of levantar(casa)) { porIns.set(u.insumo, (porIns.get(u.insumo) ?? 0) + u.qtd); naPeca(u.peca, linha(u.insumo, u.qtd, k)); }
  const linhas = [...porIns].map(([id, q]) => linha(id, q));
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
/** Quanto custa uma peça do catálogo com os preços desta casa: monta uma casa de prova com ela e lê o custo. */
export function precoPeca(casa: Casa, grupo: GrupoPeca, modelo: string): { v: number; un: string } {
  let m = cacheCat.get(casa);
  if (!m) { m = new Map(); cacheCat.set(casa, m); }
  const k = `${grupo}:${modelo}`, pronto = m.get(k);
  if (pronto) return pronto;
  const n = nivelDeComodos([{ nome: 'Prova', x: 0, y: 0, w: 8, d: 6 }]), mede = (x: Nivel, id: string) => custoDaPeca(orcar({ ...casa, extras: [], incl: { ...casa.incl, moveis: true }, niveis: [{ ...x, h: 2.7 }] }), id).total;
  const r = (() => {
    if (grupo === 'parede') { const x = inserirParede(n, [4, 0], [4, 6], modelo as Parede['tipo']), p = x.paredes.find((q) => !n.paredes.some((w) => w.id === q.id)); return { v: p ? mede(x, p.id) / (6 * 2.7) : 0, un: 'm²' }; }
    if (grupo === 'porta' || grupo === 'janela') { const o = novaAbertura(n.paredes[0].id, 4, modelo as ModeloPorta); return { v: mede({ ...n, aberturas: [o] }, o.id), un: 'un.' }; }
    if (grupo === 'movel') { const t = modelo as TipoMovel; return { v: mede({ ...n, moveis: [{ id: 'x', tipo: t, p: [4, 3], w: MOVEIS[t].w, d: MOVEIS[t].d, rot: 0 }] }, 'x'), un: 'un.' }; }
    if (grupo === 'escada') return { v: mede({ ...n, escadas: [{ id: 'x', p: [4, 3], w: 0.9, tipo: modelo === 'U' ? 'U' : 'reta', rot: 0 }] }, 'x'), un: 'un.' };
    if (grupo === 'pilar') return { v: mede({ ...n, pilares: [{ id: 'x', p: [4, 3], w: 0.14, d: 0.26 }] }, 'x'), un: 'un.' };
    const laje = modelo === 'laje', telha = (laje ? 'ceramica' : modelo) as Telhado['telha'];
    return { v: mede({ ...n, telhados: [{ id: 'x', x: 0, y: 0, w: 8, d: 6, tipo: laje ? 'laje' : 'duas', eixo: 'x', incl: laje ? 2 : Math.max(TELHAS[telha].min, 10), beiral: 0, telha }] }, 'x') / 48, un: 'm²' };
  })();
  m.set(k, r);
  return r;
}

/* ================= conferência ================= */

export type AvisoCasa = { id: string; t: string; ni: number; acao?: 'abrir' | 'telhado' | 'estrutura' | 'telha' };
/** O que está faltando e deixaria o custo menor do que a obra real. */
export function avisosDaCasa(casa: Casa): AvisoCasa[] {
  const out: AvisoCasa[] = [];
  casa.niveis.forEach((n, ni) => {
    const amb = ambientes(n), topo = ni === casa.niveis.length - 1;
    if (!amb.length) { if (n.paredes.some((p) => p.tipo !== 'muro' && p.tipo !== 'aberto')) out.push({ id: 'sem-comodo', ni, t: `${n.nome}: as paredes ainda não fecham nenhum cômodo.` }); return; }
    const abertos = new Set(n.paredes.filter((p) => p.tipo === 'aberto').map((p) => p.id)), comPorta = new Set(n.aberturas.filter((o) => o.tipo === 'porta').flatMap((o) => ladosDaAbertura(n, o)));
    const presos = amb.filter((a) => !comPorta.has(a.c.id) && !a.f.lados.some((l) => abertos.has(l.parede)) && !n.escadas.length);
    if (presos.length) out.push({ id: 'sem-porta', ni, acao: 'abrir', t: presos.length === 1 ? `${presos[0].c.nome} está sem porta.` : `${presos.length} cômodos estão sem porta.` });
    if (!n.telhados.length && semTeto(n, casa.niveis[ni + 1]).some((r) => r.w > 1 && r.d > 1)) out.push({ id: 'sem-telhado', ni, acao: 'telhado', t: topo ? 'A casa está sem telhado.' : `Parte do ${n.nome.toLowerCase()} está sem cobertura.` });
    if (!n.pilares.length && n.paredes.some((p) => PAREDES[p.tipo].esp > 0.1 && p.tipo !== 'muro')) out.push({ id: 'sem-estrutura', ni, acao: 'estrutura', t: `${n.nome} está sem pilares e vigas.` });
    if (!topo && !n.escadas.length) out.push({ id: 'sem-escada', ni, t: `Falta a escada para subir do ${n.nome.toLowerCase()}.` });
    for (const t of n.telhados) if (t.tipo !== 'laje' && t.incl < TELHAS[t.telha].min) { out.push({ id: 'telha-rasa', ni, acao: 'telha', t: `${TELHAS[t.telha].label} pede inclinação de ${TELHAS[t.telha].min}% ou mais.` }); break; }
  });
  return out;
}

/* ================= planilhas ================= */

const cel = (c: string) => (/[;"\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c);
const csv = (rows: string[][]) => rows.map((r) => r.map(cel).join(';')).join('\n');
const dec = (n: number, d = 2) => n.toFixed(d).replace('.', ',');
export function orcamentoCSV(casa: Casa): string {
  const o = orcar(casa), f = (n: number) => dec(conv(casa, n)), m = casa.currency;
  const rows = [['Etapa', 'Item', 'Qtd', 'Unidade', `Material un. (${m})`, `Mão de obra un. (${m})`, `Total (${m})`]];
  for (const l of o.linhas) rows.push([l.etapa, l.t, dec(l.qtd), l.un, f(l.mat), f(l.mo), f(l.total)]);
  rows.push([], ['', 'Material', '', '', '', '', f(o.mat)], ['', 'Mão de obra', '', '', '', '', f(o.mo)], ['', `Margem (${dec(casa.margin, 0)}%)`, '', '', '', '', f(o.margem)], ['', 'Total', '', '', '', '', f(o.total)], ['', 'Por m² construído', dec(o.area), 'm²', '', '', f(o.m2)]);
  return csv(rows);
}
/** Tabela de preços para editar fora e trazer de volta (sempre em reais). */
export function precosCSV(casa: Casa): string {
  return csv([['codigo', 'item', 'unidade', 'material', 'mao_de_obra'], ...Object.entries(INSUMOS).map(([id, i]) => { const p = precoDe({ ...casa, labor: true }, id); return [id, i.t, i.un, dec(p.mat), dec(p.mo)]; })]);
}
const numero = (s: string | undefined) => { let t = (s ?? '').replace(/[R$\s]/g, ''); if (!t) return null; if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.'); const n = Number(t); return Number.isFinite(n) && n >= 0 ? n : null; };
/** Lê a tabela de volta: só vira preço próprio o que ficou diferente do que já valia. */
export function lerPrecosCSV(texto: string, casa: Casa): { prices: Record<string, number>; mudou: number } {
  const prices = { ...(casa.prices ?? {}) };
  let mudou = 0;
  for (const linha of texto.split(/\r?\n/)) {
    const c = linha.match(/("([^"]|"")*"|[^;\t]*)(;|\t|$)/g)?.map((x) => x.replace(/[;\t]$/, '').replace(/^"|"$/g, '').trim()) ?? [];
    const id = c[0]?.replace(/^\uFEFF/, '');
    if (!id || !Object.hasOwn(INSUMOS, id)) continue;
    const p = precoDe({ ...casa, labor: true }, id), m = numero(c[3]), o = numero(c[4]);
    if (m != null && Math.abs(m - p.mat) > 0.004) { prices[id] = m; mudou++; }
    if (o != null && Math.abs(o - p.mo) > 0.004) { prices[`${id}:mo`] = o; mudou++; }
  }
  return { prices, mudou };
}
export const rotuloPiso = (p: keyof typeof PISOS) => PISOS[p].label;
