//! Leitor de `resources.arsc`, escrito à mão.
//!
//! Indexa os chunks de tipo por (pacote, tipo) e resolve referências `@0x7f…` seguindo
//! cadeias de até [`LIMITE_SALTOS`] saltos. Entradas complexas (mapas) são puladas.
//!
//! Um arsc hostil pode ter muitos chunks de configuração para o mesmo tipo e um manifesto
//! que pede a mesma referência milhares de vezes. Por isso: no máximo
//! [`LIMITE_CONFIGS_POR_TIPO`] chunks por (pacote, tipo), busca binária no modo esparso,
//! cache das escolhas por (id, propósito) e um orçamento total de leituras de entrada
//! ([`ORCAMENTO_ENTRADAS`]); esgotado, a resolução devolve `None`.

use std::cell::{Cell, RefCell};
use std::collections::HashMap;

use crate::binario::{
    CHUNK_PACOTE, CHUNK_STRING_POOL, CHUNK_TABELA, CHUNK_TIPO, Chunk, SEM_INDICE, ler_chunk, tam,
    u8_em, u16_em, u32_em,
};
use crate::pool::{ORCAMENTO_PADRAO, Pool};
use crate::valor::Valor;

/// Máximo de referências seguidas numa resolução.
pub(crate) const LIMITE_SALTOS: usize = 6;
pub(crate) const LIMITE_PACOTES: usize = 256;
pub(crate) const LIMITE_CHUNKS_TIPO: usize = 200_000;
/// Chunks de configuração guardados por (pacote, tipo); os excedentes são ignorados.
pub(crate) const LIMITE_CONFIGS_POR_TIPO: usize = 4096;
/// Leituras de entrada (e passos de busca esparsa) permitidas por tabela.
pub(crate) const ORCAMENTO_ENTRADAS: usize = 4_000_000;
/// Escolhas guardadas no cache; acima disso o cache para de crescer.
const LIMITE_CACHE: usize = 1 << 16;

pub(crate) const FLAG_SPARSE: u8 = 0x01;
pub(crate) const FLAG_OFFSET16: u8 = 0x02;
pub(crate) const ENTRADA_COMPLEXA: u16 = 0x0001;
pub(crate) const ENTRADA_COMPACTA: u16 = 0x0008;

pub(crate) const DENSIDADE_QUALQUER: u16 = 0xFFFE;
pub(crate) const DENSIDADE_NENHUMA: u16 = 0xFFFF;

/// Configuração (`ResTable_config`), só com o que o leitor usa.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub(crate) struct Config {
    pub idioma: String,
    pub pais: String,
    pub densidade: u16,
    pub sdk: u16,
    /// Todos os campos zerados.
    pub padrao: bool,
    /// Quantos bytes de outros qualificadores estão preenchidos.
    pub extras: u32,
}

impl Config {
    fn ler(b: &[u8]) -> Config {
        let campo = |pos: usize| u16_em(b, pos).unwrap_or(0);
        let idioma = desempacotar_idioma(u8_em(b, 8).unwrap_or(0), u8_em(b, 9).unwrap_or(0));
        let pais = desempacotar_idioma(u8_em(b, 10).unwrap_or(0), u8_em(b, 11).unwrap_or(0));
        let padrao = b.iter().skip(4).all(|&x| x == 0);
        let extras = b
            .iter()
            .enumerate()
            .skip(4)
            .filter(|&(i, &x)| x != 0 && !matches!(i, 8..=11 | 14 | 15 | 24..=27))
            .count();
        Config {
            idioma,
            pais,
            densidade: campo(14),
            sdk: campo(24),
            padrao,
            extras: u32::try_from(extras).unwrap_or(u32::MAX),
        }
    }
}

/// Desempacota idioma/país de 2 bytes (ASCII ou forma compacta de 3 letras).
fn desempacotar_idioma(a: u8, b: u8) -> String {
    if a == 0 && b == 0 {
        return String::new();
    }
    if a & 0x80 != 0 {
        let primeira = b & 0x1f;
        let segunda = ((b & 0xe0) >> 5) + ((a & 0x03) << 3);
        let terceira = (a & 0x7c) >> 2;
        return [primeira, segunda, terceira]
            .iter()
            .map(|&c| char::from(b'a'.saturating_add(c)))
            .collect();
    }
    [a, b]
        .iter()
        .filter(|c| c.is_ascii_alphanumeric())
        .map(|&c| char::from(c))
        .collect()
}

/// Entrada de um tipo para um id (usada nos testes).
#[cfg(test)]
#[derive(Clone, Debug, PartialEq)]
pub(crate) enum Entrada {
    Simples(Valor),
    Complexa,
}

/// Entrada ainda não interpretada: o valor só é montado (e a string decodificada)
/// para a configuração escolhida.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum EntradaCrua {
    Simples { tipo: u8, dado: u32 },
    Complexa,
}

struct ChunkTipo<'a> {
    dados: &'a [u8],
    flags: u8,
    contagem: usize,
    inicio_offsets: usize,
    inicio_entradas: usize,
    config: Config,
}

impl<'a> ChunkTipo<'a> {
    fn ler(dados: &'a [u8], c: &Chunk) -> Option<ChunkTipo<'a>> {
        let flags = u8_em(dados, 9)?;
        let contagem = tam(u32_em(dados, 12)?)?;
        let inicio_entradas = tam(u32_em(dados, 16)?)?;
        // config começa em 20 e diz o próprio tamanho; precisa caber no cabeçalho
        let tam_config = tam(u32_em(dados, 20)?)?.min(c.tam_cabecalho.checked_sub(20)?);
        let config = Config::ler(dados.get(20..20usize.checked_add(tam_config)?)?);
        let largura = if flags & FLAG_SPARSE != 0 || flags & FLAG_OFFSET16 == 0 {
            4
        } else {
            2
        };
        let fim_offsets = contagem
            .checked_mul(largura)?
            .checked_add(c.tam_cabecalho)?;
        if fim_offsets > dados.len() || inicio_entradas > dados.len() {
            return None;
        }
        Some(ChunkTipo {
            dados,
            flags,
            contagem,
            inicio_offsets: c.tam_cabecalho,
            inicio_entradas,
            config,
        })
    }

    /// Offset da entrada `e`. Cada passo de busca gasta uma unidade de `orcamento`.
    fn offset_da_entrada(&self, e: usize, orcamento: &Orcamento) -> Option<usize> {
        orcamento.gastar(1)?;
        if self.flags & FLAG_SPARSE != 0 {
            // pares (índice u16, offset/4 u16) ordenados por índice: busca binária,
            // como o Android. Pares fora de ordem só fazem a busca não achar.
            let (mut baixo, mut alto) = (0usize, self.contagem);
            while baixo < alto {
                orcamento.gastar(1)?;
                let meio = baixo + (alto - baixo) / 2;
                let p = self.inicio_offsets.checked_add(meio.checked_mul(4)?)?;
                let idx = usize::from(u16_em(self.dados, p)?);
                match idx.cmp(&e) {
                    std::cmp::Ordering::Equal => {
                        return usize::from(u16_em(self.dados, p.checked_add(2)?)?).checked_mul(4);
                    }
                    std::cmp::Ordering::Less => baixo = meio + 1,
                    std::cmp::Ordering::Greater => alto = meio,
                }
            }
            None
        } else if e >= self.contagem {
            None
        } else if self.flags & FLAG_OFFSET16 != 0 {
            let v = u16_em(
                self.dados,
                self.inicio_offsets.checked_add(e.checked_mul(2)?)?,
            )?;
            if v == 0xFFFF {
                None
            } else {
                usize::from(v).checked_mul(4)
            }
        } else {
            let v = u32_em(
                self.dados,
                self.inicio_offsets.checked_add(e.checked_mul(4)?)?,
            )?;
            if v == SEM_INDICE { None } else { tam(v) }
        }
    }

    fn entrada(&self, e: usize, orcamento: &Orcamento) -> Option<EntradaCrua> {
        let pos = self
            .inicio_entradas
            .checked_add(self.offset_da_entrada(e, orcamento)?)?;
        let bandeiras = u16_em(self.dados, pos.checked_add(2)?)?;
        if bandeiras & ENTRADA_COMPACTA != 0 {
            // { u16 chave; u16 bandeiras (tipo no byte alto); u32 dado }
            let tipo = u8::try_from(bandeiras >> 8).ok()?;
            let dado = u32_em(self.dados, pos.checked_add(4)?)?;
            return Some(EntradaCrua::Simples { tipo, dado });
        }
        let tamanho = usize::from(u16_em(self.dados, pos)?);
        if bandeiras & ENTRADA_COMPLEXA != 0 {
            // mapa: confere só que o cabeçalho cabe; o conteúdo é pulado
            pos.checked_add(tamanho.max(16))
                .filter(|&f| f <= self.dados.len())?;
            return Some(EntradaCrua::Complexa);
        }
        if tamanho < 8 {
            return None;
        }
        let v = pos.checked_add(tamanho)?;
        let tipo = u8_em(self.dados, v.checked_add(3)?)?;
        let dado = u32_em(self.dados, v.checked_add(4)?)?;
        Some(EntradaCrua::Simples { tipo, dado })
    }
}

/// Orçamento de trabalho de uma tabela (unidades = leituras de entrada e passos de busca).
struct Orcamento(Cell<usize>);

impl Orcamento {
    fn gastar(&self, n: usize) -> Option<()> {
        let resto = self.0.get().checked_sub(n)?;
        self.0.set(resto);
        Some(())
    }

    fn esgotado(&self) -> bool {
        self.0.get() == 0
    }
}

/// Para que o valor vai ser usado: muda a escolha da configuração.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub(crate) enum Proposito {
    /// Texto: prefere a configuração padrão.
    Texto,
    /// Arquivo (ícone): prefere a maior densidade; `anydpi` só quando não há outra.
    Arquivo,
}

pub(crate) struct Tabela<'a> {
    strings: Option<Pool<'a>>,
    tipos: HashMap<(u8, u8), Vec<ChunkTipo<'a>>>,
    orcamento: Orcamento,
    /// Escolhas já feitas por (id, propósito); `None` também é guardado.
    cache: RefCell<HashMap<(u32, Proposito), Option<Valor>>>,
}

impl<'a> Tabela<'a> {
    pub fn ler(b: &'a [u8]) -> Result<Tabela<'a>, &'static str> {
        const ERRO: &str = "resources.arsc inválido";
        let cab = ler_chunk(b, 0, b.len()).ok_or(ERRO)?;
        if cab.tipo != CHUNK_TABELA || cab.tam_cabecalho < 12 {
            return Err(ERRO);
        }
        let fim = cab.fim();
        let mut pos = cab.tam_cabecalho;
        let mut strings = None;
        let mut tipos: HashMap<(u8, u8), Vec<ChunkTipo<'a>>> = HashMap::new();
        let mut pacotes = 0usize;
        let mut chunks_tipo = 0usize;
        while pos < fim {
            let c = ler_chunk(b, pos, fim).ok_or(ERRO)?;
            let dados = c.fatia(b).ok_or(ERRO)?;
            match c.tipo {
                CHUNK_STRING_POOL if strings.is_none() => {
                    strings = Some(Pool::ler(dados, ORCAMENTO_PADRAO).map_err(|_| ERRO)?);
                }
                CHUNK_PACOTE => {
                    pacotes += 1;
                    if pacotes > LIMITE_PACOTES {
                        return Err("pacotes demais no resources.arsc");
                    }
                    ler_pacote(dados, &c, &mut tipos, &mut chunks_tipo)?;
                }
                _ => {}
            }
            pos = c.fim();
        }
        Ok(Tabela {
            strings,
            tipos,
            orcamento: Orcamento(Cell::new(ORCAMENTO_ENTRADAS)),
            cache: RefCell::new(HashMap::new()),
        })
    }

    /// Entradas cruas de `id` com a configuração de cada uma, ou `None` se o orçamento
    /// de trabalho acabou no meio (resultado parcial escolheria a configuração errada).
    fn candidatos_crus(&self, id: u32) -> Option<Vec<(&Config, EntradaCrua)>> {
        let [e0, e1, tipo, pacote] = id.to_le_bytes();
        let e = usize::from(u16::from_le_bytes([e0, e1]));
        let Some(lista) = self.tipos.get(&(pacote, tipo)) else {
            return Some(Vec::new());
        };
        let mut saida = Vec::new();
        for t in lista {
            if self.orcamento.esgotado() {
                return None;
            }
            if let Some(entrada) = t.entrada(e, &self.orcamento) {
                saida.push((&t.config, entrada));
            }
        }
        if self.orcamento.esgotado() {
            return None;
        }
        Some(saida)
    }

    #[cfg(test)]
    fn interpretar(&self, e: EntradaCrua) -> Entrada {
        match e {
            EntradaCrua::Simples { tipo, dado } => {
                Entrada::Simples(Valor::de_res_value(tipo, dado, self.strings.as_ref()))
            }
            EntradaCrua::Complexa => Entrada::Complexa,
        }
    }

    /// Todas as entradas de `id`, com a configuração de cada uma.
    #[cfg(test)]
    pub fn candidatos(&self, id: u32) -> Vec<(&Config, Entrada)> {
        self.candidatos_crus(id)
            .unwrap_or_default()
            .into_iter()
            .map(|(c, e)| (c, self.interpretar(e)))
            .collect()
    }

    /// Escolhe a melhor entrada simples para o propósito (com cache por id e propósito).
    pub fn escolher(&self, id: u32, proposito: Proposito) -> Option<Valor> {
        if let Some(v) = self.cache.borrow().get(&(id, proposito)) {
            return v.clone();
        }
        let escolhido = self.escolher_sem_cache(id, proposito);
        let mut cache = self.cache.borrow_mut();
        if cache.len() < LIMITE_CACHE {
            cache.insert((id, proposito), escolhido.clone());
        }
        escolhido
    }

    fn escolher_sem_cache(&self, id: u32, proposito: Proposito) -> Option<Valor> {
        let simples = self
            .candidatos_crus(id)?
            .into_iter()
            .filter_map(|(c, e)| match e {
                EntradaCrua::Simples { tipo, dado } => Some((c, (tipo, dado))),
                EntradaCrua::Complexa => None,
            });
        let (tipo, dado) = match proposito {
            Proposito::Texto => simples
                .min_by_key(|(c, _)| {
                    let tem_idioma = !c.idioma.is_empty();
                    (
                        !c.padrao,
                        tem_idioma && c.idioma != "en",
                        tem_idioma,
                        !c.pais.is_empty(),
                        c.densidade != 0,
                        c.extras,
                        c.sdk,
                    )
                })
                .map(|(_, v)| v),
            Proposito::Arquivo => simples
                // max_by_key devolve o último em empate: inverte os critérios de desempate
                .min_by_key(|(c, _)| {
                    (
                        std::cmp::Reverse(posto_densidade(c.densidade)),
                        !c.idioma.is_empty(),
                        c.extras,
                        std::cmp::Reverse(c.sdk),
                    )
                })
                .map(|(_, v)| v),
        }?;
        Some(Valor::de_res_value(tipo, dado, self.strings.as_ref()))
    }

    /// Resolve um valor seguindo referências (no máximo [`LIMITE_SALTOS`]).
    /// Referência que não resolve, ciclo ou cadeia longa demais dão `None`.
    pub fn resolver(&self, valor: &Valor, proposito: Proposito) -> Option<Valor> {
        let mut atual = valor.clone();
        let mut saltos = 0usize;
        loop {
            match atual {
                Valor::Referencia(0) | Valor::Nulo => return None,
                Valor::Referencia(id) => {
                    if saltos >= LIMITE_SALTOS {
                        return None;
                    }
                    saltos += 1;
                    atual = self.escolher(id, proposito)?;
                }
                outro => return Some(outro),
            }
        }
    }
}

/// Posto da densidade para escolher arquivo: maior é melhor.
fn posto_densidade(d: u16) -> u32 {
    match d {
        DENSIDADE_QUALQUER => 0,
        DENSIDADE_NENHUMA => 1,
        0 => 160,
        outra => u32::from(outra),
    }
}

fn ler_pacote<'a>(
    dados: &'a [u8],
    c: &Chunk,
    tipos: &mut HashMap<(u8, u8), Vec<ChunkTipo<'a>>>,
    chunks_tipo: &mut usize,
) -> Result<(), &'static str> {
    const ERRO: &str = "pacote do resources.arsc inválido";
    let id = u32_em(dados, 8).ok_or(ERRO)?;
    let id = u8::try_from(id).map_err(|_| ERRO)?;
    let mut pos = c.tam_cabecalho;
    while pos < dados.len() {
        let filho = ler_chunk(dados, pos, dados.len()).ok_or(ERRO)?;
        if filho.tipo == CHUNK_TIPO {
            *chunks_tipo += 1;
            if *chunks_tipo > LIMITE_CHUNKS_TIPO {
                return Err("tipos demais no resources.arsc");
            }
            let fatia = filho.fatia(dados).ok_or(ERRO)?;
            let tipo = u8_em(fatia, 8).ok_or(ERRO)?;
            // chunk de tipo malformado é ignorado (tolerante, como o Android)
            if tipo != 0 && filho.tam_cabecalho >= 24 {
                if let Some(t) = ChunkTipo::ler(fatia, &Chunk { inicio: 0, ..filho }) {
                    let lista = tipos.entry((id, tipo)).or_default();
                    // configurações demais para um tipo: o resto é ignorado
                    if lista.len() < LIMITE_CONFIGS_POR_TIPO {
                        lista.push(t);
                    }
                }
            }
        }
        pos = filho.fim();
    }
    Ok(())
}

#[cfg(test)]
mod testes {
    use super::*;
    use crate::fixtures::arsc::{ConfigArsc, EscritorArsc, ModoEntradas, ValorArsc};
    use proptest::prelude::*;

    fn tabela_exemplo(modo: ModoEntradas, compactas: bool, utf8: bool) -> (Vec<u8>, Vec<u32>) {
        let mut e = EscritorArsc::novo("com.exemplo.app")
            .modo_entradas(modo)
            .entradas_compactas(compactas)
            .utf8(utf8);
        let nome = e.adicionar(
            "string",
            "app_name",
            ConfigArsc::padrao(),
            ValorArsc::Texto("Olá".into()),
        );
        e.adicionar(
            "string",
            "app_name",
            ConfigArsc::padrao().idioma("en"),
            ValorArsc::Texto("Hello".into()),
        );
        e.adicionar(
            "string",
            "app_name",
            ConfigArsc::padrao().idioma("pt").pais("BR"),
            ValorArsc::Texto("Oi".into()),
        );
        e.adicionar(
            "string",
            "app_name",
            ConfigArsc::padrao().densidade(240),
            ValorArsc::Texto("hdpi".into()),
        );
        let icone = e.adicionar(
            "mipmap",
            "ic",
            ConfigArsc::padrao().densidade(160),
            ValorArsc::Texto("res/m-mdpi/ic.png".into()),
        );
        e.adicionar(
            "mipmap",
            "ic",
            ConfigArsc::padrao().densidade(640),
            ValorArsc::Texto("res/m-xxxhdpi/ic.png".into()),
        );
        e.adicionar(
            "mipmap",
            "ic",
            ConfigArsc::padrao().densidade(DENSIDADE_QUALQUER).sdk(26),
            ValorArsc::Texto("res/m-anydpi/ic.xml".into()),
        );
        e.adicionar(
            "mipmap",
            "ic",
            ConfigArsc::padrao().densidade(480),
            ValorArsc::Texto("res/m-xxhdpi/ic.png".into()),
        );
        let so_any = e.adicionar(
            "mipmap",
            "so_any",
            ConfigArsc::padrao().densidade(DENSIDADE_QUALQUER).sdk(26),
            ValorArsc::Texto("res/any.xml".into()),
        );
        let cor = e.adicionar(
            "color",
            "fundo",
            ConfigArsc::padrao(),
            ValorArsc::Cor(0xFF11_2233),
        );
        let complexa = e.adicionar_complexa(
            "style",
            "Tema",
            ConfigArsc::padrao(),
            vec![(0x0101_0001, ValorArsc::Inteiro(1))],
        );
        let ref1 = e.adicionar(
            "string",
            "ref1",
            ConfigArsc::padrao(),
            ValorArsc::Referencia(nome),
        );
        (e.montar(), vec![nome, icone, so_any, cor, complexa, ref1])
    }

    #[test]
    fn resolve_em_todos_os_modos() {
        for modo in [
            ModoEntradas::Normal,
            ModoEntradas::Offset16,
            ModoEntradas::Esparsa,
        ] {
            for compactas in [false, true] {
                for utf8 in [false, true] {
                    let (b, ids) = tabela_exemplo(modo, compactas, utf8);
                    let t = Tabela::ler(&b).expect("arsc válido");
                    let contexto = format!("{modo:?} compactas={compactas} utf8={utf8}");
                    assert_eq!(
                        t.resolver(&Valor::Referencia(ids[0]), Proposito::Texto),
                        Some(Valor::Texto("Olá".into())),
                        "{contexto}"
                    );
                    assert_eq!(
                        t.resolver(&Valor::Referencia(ids[1]), Proposito::Arquivo),
                        Some(Valor::Texto("res/m-xxxhdpi/ic.png".into())),
                        "{contexto}"
                    );
                    assert_eq!(
                        t.resolver(&Valor::Referencia(ids[2]), Proposito::Arquivo),
                        Some(Valor::Texto("res/any.xml".into())),
                        "{contexto}"
                    );
                    assert_eq!(
                        t.resolver(&Valor::Referencia(ids[3]), Proposito::Arquivo),
                        Some(Valor::Cor(0xFF11_2233)),
                        "{contexto}"
                    );
                    assert_eq!(
                        t.candidatos(ids[4]).first().map(|(_, e)| e.clone()),
                        Some(Entrada::Complexa)
                    );
                    assert_eq!(
                        t.resolver(&Valor::Referencia(ids[4]), Proposito::Texto),
                        None
                    );
                    assert_eq!(
                        t.resolver(&Valor::Referencia(ids[5]), Proposito::Texto),
                        Some(Valor::Texto("Olá".into())),
                        "{contexto}"
                    );
                    // ids inexistentes
                    assert_eq!(
                        t.resolver(&Valor::Referencia(0x7f7f_0000), Proposito::Texto),
                        None
                    );
                    assert_eq!(
                        t.resolver(&Valor::Referencia(ids[0] + 100), Proposito::Texto),
                        None
                    );
                    assert_eq!(
                        t.resolver(&Valor::Referencia(0x0104_0000), Proposito::Texto),
                        None
                    );
                }
            }
        }
    }

    #[test]
    fn idiomas_lidos() {
        let (b, ids) = tabela_exemplo(ModoEntradas::Normal, false, false);
        let t = Tabela::ler(&b).expect("arsc");
        let idiomas: Vec<(String, String)> = t
            .candidatos(ids[0])
            .iter()
            .map(|(c, _)| (c.idioma.clone(), c.pais.clone()))
            .collect();
        assert!(idiomas.contains(&("pt".into(), "BR".into())));
        assert!(idiomas.contains(&("en".into(), String::new())));
        // forma compacta de 3 letras: "fil" empacotado
        let (f, i, l) = (b'f' - b'a', b'i' - b'a', b'l' - b'a');
        assert_eq!(
            desempacotar_idioma(0x80 | (l << 2) | (i >> 3), ((i & 7) << 5) | f),
            "fil"
        );
    }

    #[test]
    fn sem_padrao_prefere_ingles() {
        let mut e = EscritorArsc::novo("a.b");
        let id = e.adicionar(
            "string",
            "x",
            ConfigArsc::padrao().idioma("de"),
            ValorArsc::Texto("Hallo".into()),
        );
        e.adicionar(
            "string",
            "x",
            ConfigArsc::padrao().idioma("en"),
            ValorArsc::Texto("Hello".into()),
        );
        let b = e.montar();
        let t = Tabela::ler(&b).expect("arsc");
        assert_eq!(
            t.resolver(&Valor::Referencia(id), Proposito::Texto),
            Some(Valor::Texto("Hello".into()))
        );
    }

    #[test]
    fn cadeias_ate_seis_saltos_e_ciclos() {
        for (saltos, esperado) in [(1usize, true), (6, true), (7, false)] {
            let mut e = EscritorArsc::novo("a.b");
            // ids previsíveis: entradas na ordem de criação
            let base = 0x7f01_0000u32;
            for k in 0..saltos {
                let id = u32::try_from(k).expect("pequeno");
                let valor = if k + 1 == saltos {
                    ValorArsc::Texto("fim".into())
                } else {
                    ValorArsc::Referencia(base + id + 1)
                };
                e.adicionar("string", &format!("s{k}"), ConfigArsc::padrao(), valor);
            }
            let b = e.montar();
            let t = Tabela::ler(&b).expect("arsc");
            let r = t.resolver(&Valor::Referencia(base), Proposito::Texto);
            assert_eq!(r.is_some(), esperado, "saltos={saltos}");
        }
        // ciclo a -> b -> a
        let mut e = EscritorArsc::novo("a.b");
        e.adicionar(
            "string",
            "a",
            ConfigArsc::padrao(),
            ValorArsc::Referencia(0x7f01_0001),
        );
        e.adicionar(
            "string",
            "b",
            ConfigArsc::padrao(),
            ValorArsc::Referencia(0x7f01_0000),
        );
        let b = e.montar();
        let t = Tabela::ler(&b).expect("arsc");
        assert_eq!(
            t.resolver(&Valor::Referencia(0x7f01_0000), Proposito::Texto),
            None
        );
    }

    #[test]
    fn todo_corte_do_arsc_nao_entra_em_panico() {
        for modo in [
            ModoEntradas::Normal,
            ModoEntradas::Offset16,
            ModoEntradas::Esparsa,
        ] {
            let (b, ids) = tabela_exemplo(modo, true, true);
            for n in 0..b.len() {
                if let Ok(t) = Tabela::ler(&b[..n]) {
                    for &id in &ids {
                        let _ = t.resolver(&Valor::Referencia(id), Proposito::Texto);
                        let _ = t.resolver(&Valor::Referencia(id), Proposito::Arquivo);
                    }
                }
            }
        }
    }

    /// Chunk de tipo cru para o tipo 1: `pares` (índice, entrada compacta com referência).
    /// Esparso quando `esparso`; senão, offsets de 32 bits com `contagem` posições.
    fn chunk_tipo_cru(esparso: bool, contagem: usize, pares: &[(u16, u32)]) -> Vec<u8> {
        let cab = 28usize; // 20 + config de 8 bytes
        let largura = 4usize;
        let inicio_entradas = cab + contagem * largura;
        let mut t = Vec::new();
        t.extend_from_slice(&0x0201u16.to_le_bytes());
        t.extend_from_slice(&u16::try_from(cab).expect("cab").to_le_bytes());
        t.extend_from_slice(&0u32.to_le_bytes()); // tamanho, ajustado no fim
        t.push(1);
        t.push(if esparso { FLAG_SPARSE } else { 0 });
        t.extend_from_slice(&0u16.to_le_bytes());
        t.extend_from_slice(&u32::try_from(contagem).expect("n").to_le_bytes());
        t.extend_from_slice(&u32::try_from(inicio_entradas).expect("n").to_le_bytes());
        t.extend_from_slice(&8u32.to_le_bytes()); // config: só o tamanho e zeros
        t.extend_from_slice(&0u32.to_le_bytes());
        let mut offsets = vec![SEM_INDICE; contagem];
        for (k, &(idx, _)) in pares.iter().enumerate() {
            if esparso {
                offsets[k] = u32::from(idx) | (u32::try_from(k * 2).expect("n") << 16);
            } else {
                offsets[usize::from(idx)] = u32::try_from(k * 8).expect("n");
            }
        }
        for o in offsets {
            t.extend_from_slice(&o.to_le_bytes());
        }
        for &(_, alvo) in pares {
            t.extend_from_slice(&0u16.to_le_bytes());
            t.extend_from_slice(&(ENTRADA_COMPACTA | (0x01 << 8)).to_le_bytes());
            t.extend_from_slice(&alvo.to_le_bytes());
        }
        let n = u32::try_from(t.len()).expect("n");
        t[4..8].copy_from_slice(&n.to_le_bytes());
        t
    }

    /// Tabela crua com um pacote 0x7f e os chunks dados.
    fn tabela_crua(chunks: impl Iterator<Item = Vec<u8>>) -> Vec<u8> {
        let mut pacote = vec![0u8; 288];
        pacote[0..2].copy_from_slice(&0x0200u16.to_le_bytes());
        pacote[2..4].copy_from_slice(&288u16.to_le_bytes());
        pacote[8..12].copy_from_slice(&0x7fu32.to_le_bytes());
        for c in chunks {
            pacote.extend(c);
        }
        let n = u32::try_from(pacote.len()).expect("n");
        pacote[4..8].copy_from_slice(&n.to_le_bytes());
        let mut t = vec![0u8; 12];
        t[0..2].copy_from_slice(&CHUNK_TABELA.to_le_bytes());
        t[2..4].copy_from_slice(&12u16.to_le_bytes());
        t[8..12].copy_from_slice(&1u32.to_le_bytes());
        t.extend(pacote);
        let n = u32::try_from(t.len()).expect("n");
        t[4..8].copy_from_slice(&n.to_le_bytes());
        t
    }

    fn gasto(t: &Tabela<'_>) -> usize {
        ORCAMENTO_ENTRADAS - t.orcamento.0.get()
    }

    #[test]
    fn configuracoes_demais_por_tipo_sao_cortadas_e_a_escolha_vai_para_o_cache() {
        let chunk = chunk_tipo_cru(false, 1, &[(0, 0x7f01_0000)]);
        let n = LIMITE_CONFIGS_POR_TIPO * 3;
        let b = tabela_crua(std::iter::repeat_n(chunk, n));
        let t = Tabela::ler(&b).expect("arsc");
        assert_eq!(t.tipos[&(0x7f, 1)].len(), LIMITE_CONFIGS_POR_TIPO);
        // a entrada aponta para si mesma: ciclo, None
        let r = Valor::Referencia(0x7f01_0000);
        assert_eq!(t.resolver(&r, Proposito::Texto), None);
        let primeiro = gasto(&t);
        assert!(primeiro <= 2 * LIMITE_CONFIGS_POR_TIPO, "gasto {primeiro}");
        // pedidos repetidos não leem mais nada
        for _ in 0..10_000 {
            assert_eq!(t.resolver(&r, Proposito::Texto), None);
        }
        assert_eq!(gasto(&t), primeiro);
    }

    #[test]
    fn orcamento_esgotado_faz_resolver_devolver_none() {
        // muitas configurações, cada uma com 4096 ids distintos que apontam para texto inexistente
        let pares: Vec<(u16, u32)> = (0..4096u16).map(|i| (i, 0x7f02_0000)).collect();
        let chunk = chunk_tipo_cru(false, pares.len(), &pares);
        let b = tabela_crua(std::iter::repeat_n(chunk, LIMITE_CONFIGS_POR_TIPO));
        let t = Tabela::ler(&b).expect("arsc");
        let inicio = std::time::Instant::now();
        let mut nenhum = 0usize;
        for i in 0..4096u32 {
            if t.resolver(&Valor::Referencia(0x7f01_0000 | i), Proposito::Texto)
                .is_none()
            {
                nenhum += 1;
            }
        }
        assert_eq!(nenhum, 4096);
        assert!(gasto(&t) <= ORCAMENTO_ENTRADAS);
        assert!(t.orcamento.esgotado());
        // depois de esgotado, nada mais é lido e tudo dá None, rápido
        assert_eq!(
            t.resolver(&Valor::Referencia(0x7f01_0fff), Proposito::Arquivo),
            None
        );
        assert!(inicio.elapsed() < std::time::Duration::from_secs(20));
    }

    #[test]
    fn busca_esparsa_e_binaria() {
        // 60 000 pares todos com índice 0 (e offset 0): procurar o índice 1 custa log(n) passos
        let mut chunk = chunk_tipo_cru(true, 1, &[(0, 0x7f01_0000)]);
        let entrada = chunk.split_off(32); // cabeçalho (28) + 1 par (4)
        chunk.extend(std::iter::repeat_n(0u8, 4 * 59_999));
        chunk.extend(entrada);
        let n = 60_000u32;
        chunk[12..16].copy_from_slice(&n.to_le_bytes());
        chunk[16..20].copy_from_slice(&(28 + 4 * n).to_le_bytes());
        let total = u32::try_from(chunk.len()).expect("n");
        chunk[4..8].copy_from_slice(&total.to_le_bytes());
        let b = tabela_crua(std::iter::once(chunk));
        let t = Tabela::ler(&b).expect("arsc");
        assert_eq!(t.escolher(0x7f01_0001, Proposito::Texto), None);
        assert!(gasto(&t) < 64, "gasto {}", gasto(&t));
        assert_eq!(
            t.escolher(0x7f01_0000, Proposito::Texto),
            Some(Valor::Referencia(0x7f01_0000))
        );
        // e ainda acha uma entrada que existe, em ordem
        let pares: Vec<(u16, u32)> = (0..1000u16)
            .map(|i| (i * 3, 0x7f05_0000 | u32::from(i)))
            .collect();
        let b = tabela_crua(std::iter::once(chunk_tipo_cru(true, pares.len(), &pares)));
        let t = Tabela::ler(&b).expect("arsc");
        for (i, &(idx, alvo)) in pares.iter().enumerate() {
            assert_eq!(
                t.escolher(0x7f01_0000 | u32::from(idx), Proposito::Texto),
                Some(Valor::Referencia(alvo)),
                "par {i}"
            );
            assert_eq!(
                t.escolher(0x7f01_0000 | u32::from(idx + 1), Proposito::Texto),
                None
            );
        }
    }

    proptest! {
        #[test]
        fn bytes_aleatorios_nao_entram_em_panico(b in proptest::collection::vec(any::<u8>(), 0..2048), id in any::<u32>()) {
            if let Ok(t) = Tabela::ler(&b) {
                let _ = t.resolver(&Valor::Referencia(id), Proposito::Arquivo);
            }
        }

        #[test]
        fn mutacoes_nao_entram_em_panico(
            trocas in proptest::collection::vec((any::<usize>(), any::<u8>()), 1..16),
            esparsa in any::<bool>(),
        ) {
            let modo = if esparsa { ModoEntradas::Esparsa } else { ModoEntradas::Offset16 };
            let (mut b, ids) = tabela_exemplo(modo, true, false);
            for (i, v) in trocas {
                let n = b.len();
                b[i % n] = v;
            }
            if let Ok(t) = Tabela::ler(&b) {
                for &id in &ids {
                    let _ = t.resolver(&Valor::Referencia(id), Proposito::Texto);
                    let _ = t.resolver(&Valor::Referencia(id), Proposito::Arquivo);
                }
            }
        }
    }
}
