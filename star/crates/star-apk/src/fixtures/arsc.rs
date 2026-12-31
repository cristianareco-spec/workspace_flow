//! Escritor de `resources.arsc` fiel ao formato real.
//!
//! Gera `ResTable_header`, string pool global, um `ResTable_package` (cabeçalho de 288 bytes)
//! com pools de tipos e de chaves, `ResTable_typeSpec` por tipo e um `ResTable_type` por
//! configuração, com offsets normais, de 16 bits (`FLAG_OFFSET16`) ou esparsos
//! (`FLAG_SPARSE`), entradas simples, compactas (`FLAG_COMPACT`) e complexas (mapas).

use std::collections::HashMap;

use super::axml::{escrever_pool, u32_de};

/// Densidade `anydpi`.
pub const DENSIDADE_QUALQUER: u16 = 0xFFFE;

/// Configuração de uma entrada (subconjunto de `ResTable_config`).
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Hash)]
pub struct ConfigArsc {
    pub idioma: [u8; 2],
    pub pais: [u8; 2],
    pub densidade: u16,
    pub sdk: u16,
}

impl ConfigArsc {
    pub fn padrao() -> Self {
        Self::default()
    }

    /// Idioma de 2 letras (ex.: "pt").
    pub fn idioma(mut self, i: &str) -> Self {
        self.idioma = duas_letras(i);
        self
    }

    /// País de 2 letras (ex.: "BR").
    pub fn pais(mut self, p: &str) -> Self {
        self.pais = duas_letras(p);
        self
    }

    pub fn densidade(mut self, d: u16) -> Self {
        self.densidade = d;
        self
    }

    pub fn sdk(mut self, s: u16) -> Self {
        self.sdk = s;
        self
    }

    /// `ResTable_config` de 64 bytes.
    fn bytes(&self) -> [u8; 64] {
        let mut b = [0u8; 64];
        b[0..4].copy_from_slice(&64u32.to_le_bytes());
        b[8..10].copy_from_slice(&self.idioma);
        b[10..12].copy_from_slice(&self.pais);
        b[14..16].copy_from_slice(&self.densidade.to_le_bytes());
        b[24..26].copy_from_slice(&self.sdk.to_le_bytes());
        b
    }
}

fn duas_letras(s: &str) -> [u8; 2] {
    let b = s.as_bytes();
    [
        b.first().copied().unwrap_or(0),
        b.get(1).copied().unwrap_or(0),
    ]
}

/// Valor de uma entrada.
#[derive(Clone, Debug, PartialEq)]
pub enum ValorArsc {
    /// Texto no string pool global (também usado para caminhos de arquivo).
    Texto(String),
    Referencia(u32),
    Cor(u32),
    Inteiro(i32),
    Booleano(bool),
    Dimensao(u32),
    Bruto {
        tipo: u8,
        dado: u32,
    },
}

/// Como escrever a tabela de offsets das entradas.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum ModoEntradas {
    #[default]
    Normal,
    Offset16,
    Esparsa,
}

/// (config, índice da entrada, chave global, bytes da entrada)
type EntradaPronta = (ConfigArsc, usize, usize, Vec<u8>);

#[derive(Clone, Debug)]
enum Conteudo {
    Simples(ValorArsc),
    Complexa(Vec<(u32, ValorArsc)>),
}

#[derive(Clone, Debug)]
struct Tipo {
    nome: String,
    chaves: Vec<String>,
    /// (config, índice da entrada, chave global, conteúdo)
    valores: Vec<(ConfigArsc, usize, usize, Conteudo)>,
}

/// Escritor de `resources.arsc` com um pacote.
#[derive(Clone, Debug)]
pub struct EscritorArsc {
    pacote_id: u8,
    nome_pacote: String,
    tipos: Vec<Tipo>,
    chaves: Vec<String>,
    utf8: bool,
    modo: ModoEntradas,
    compactas: bool,
}

impl EscritorArsc {
    /// Pacote `0x7f` com o nome dado.
    pub fn novo(nome_pacote: &str) -> Self {
        EscritorArsc {
            pacote_id: 0x7f,
            nome_pacote: nome_pacote.to_string(),
            tipos: Vec::new(),
            chaves: Vec::new(),
            utf8: true,
            modo: ModoEntradas::Normal,
            compactas: false,
        }
    }

    /// String pool global em UTF-8 (padrão) ou UTF-16.
    pub fn utf8(mut self, sim: bool) -> Self {
        self.utf8 = sim;
        self
    }

    pub fn modo_entradas(mut self, modo: ModoEntradas) -> Self {
        self.modo = modo;
        self
    }

    /// Escreve entradas simples no formato compacto (8 bytes, `FLAG_COMPACT`).
    pub fn entradas_compactas(mut self, sim: bool) -> Self {
        self.compactas = sim;
        self
    }

    /// Resource id que `tipo/chave` terá (criando o tipo e a chave se preciso).
    pub fn id(&mut self, tipo: &str, chave: &str) -> u32 {
        let (t, e) = self.indices(tipo, chave);
        self.id_de(t, e)
    }

    fn id_de(&self, t: usize, e: usize) -> u32 {
        (u32::from(self.pacote_id) << 24) | (u32_de(t + 1) << 16) | u32_de(e)
    }

    fn indices(&mut self, tipo: &str, chave: &str) -> (usize, usize) {
        let t = match self.tipos.iter().position(|x| x.nome == tipo) {
            Some(t) => t,
            None => {
                self.tipos.push(Tipo {
                    nome: tipo.to_string(),
                    chaves: Vec::new(),
                    valores: Vec::new(),
                });
                self.tipos.len() - 1
            }
        };
        let lista = &mut self.tipos[t].chaves;
        let e = match lista.iter().position(|k| k == chave) {
            Some(e) => e,
            None => {
                lista.push(chave.to_string());
                lista.len() - 1
            }
        };
        if !self.chaves.iter().any(|k| k == chave) {
            self.chaves.push(chave.to_string());
        }
        (t, e)
    }

    fn inserir(&mut self, tipo: &str, chave: &str, config: ConfigArsc, c: Conteudo) -> u32 {
        let (t, e) = self.indices(tipo, chave);
        let k = self.chaves.iter().position(|x| x == chave).unwrap_or(0);
        let valores = &mut self.tipos[t].valores;
        valores.retain(|(cfg, ent, _, _)| !(*cfg == config && *ent == e));
        valores.push((config, e, k, c));
        self.id_de(t, e)
    }

    /// Adiciona (ou troca) `tipo/chave` na configuração dada; devolve o resource id.
    pub fn adicionar(
        &mut self,
        tipo: &str,
        chave: &str,
        config: ConfigArsc,
        valor: ValorArsc,
    ) -> u32 {
        self.inserir(tipo, chave, config, Conteudo::Simples(valor))
    }

    /// Adiciona uma entrada complexa (mapa, como um estilo).
    pub fn adicionar_complexa(
        &mut self,
        tipo: &str,
        chave: &str,
        config: ConfigArsc,
        pares: Vec<(u32, ValorArsc)>,
    ) -> u32 {
        self.inserir(tipo, chave, config, Conteudo::Complexa(pares))
    }

    /// Monta o `resources.arsc`.
    pub fn montar(&self) -> Vec<u8> {
        // pool global de valores
        let mut textos: Vec<String> = Vec::new();
        let mut indice: HashMap<String, u32> = HashMap::new();
        let mut texto_idx = |s: &str, textos: &mut Vec<String>| -> u32 {
            if let Some(&i) = indice.get(s) {
                return i;
            }
            let i = u32_de(textos.len());
            textos.push(s.to_string());
            indice.insert(s.to_string(), i);
            i
        };
        let mut resolvidos: Vec<Vec<EntradaPronta>> = Vec::new();
        for t in &self.tipos {
            let mut lista = Vec::new();
            for (cfg, e, k, c) in &t.valores {
                let entrada = match c {
                    Conteudo::Simples(v) => {
                        let (tipo, dado) = tipo_e_dado(v, &mut textos, &mut texto_idx);
                        if self.compactas && *k <= 0xFFFF {
                            let mut b = Vec::with_capacity(8);
                            b.extend_from_slice(&u16::try_from(*k).unwrap_or(0).to_le_bytes());
                            b.extend_from_slice(
                                &(0x0008u16 | (u16::from(tipo) << 8)).to_le_bytes(),
                            );
                            b.extend_from_slice(&dado.to_le_bytes());
                            b
                        } else {
                            let mut b = Vec::with_capacity(16);
                            b.extend_from_slice(&8u16.to_le_bytes());
                            b.extend_from_slice(&0u16.to_le_bytes());
                            b.extend_from_slice(&u32_de(*k).to_le_bytes());
                            res_value(&mut b, tipo, dado);
                            b
                        }
                    }
                    Conteudo::Complexa(pares) => {
                        let mut b = Vec::new();
                        b.extend_from_slice(&16u16.to_le_bytes());
                        b.extend_from_slice(&0x0001u16.to_le_bytes());
                        b.extend_from_slice(&u32_de(*k).to_le_bytes());
                        b.extend_from_slice(&0u32.to_le_bytes()); // pai
                        b.extend_from_slice(&u32_de(pares.len()).to_le_bytes());
                        for (nome, v) in pares {
                            let (tipo, dado) = tipo_e_dado(v, &mut textos, &mut texto_idx);
                            b.extend_from_slice(&nome.to_le_bytes());
                            res_value(&mut b, tipo, dado);
                        }
                        b
                    }
                };
                lista.push((*cfg, *e, *k, entrada));
            }
            resolvidos.push(lista);
        }

        // pacote
        let nomes_tipos: Vec<String> = self.tipos.iter().map(|t| t.nome.clone()).collect();
        let pool_tipos = escrever_pool(&nomes_tipos, false);
        let pool_chaves = escrever_pool(&self.chaves, true);
        let mut corpo_pacote = Vec::new();
        corpo_pacote.extend_from_slice(&pool_tipos);
        corpo_pacote.extend_from_slice(&pool_chaves);
        for (ti, t) in self.tipos.iter().enumerate() {
            let id_tipo = u8::try_from(ti + 1).expect("tipos demais");
            let n_entradas = t.chaves.len();
            // typeSpec
            corpo_pacote.extend_from_slice(&0x0202u16.to_le_bytes());
            corpo_pacote.extend_from_slice(&16u16.to_le_bytes());
            corpo_pacote.extend_from_slice(&u32_de(16 + 4 * n_entradas).to_le_bytes());
            corpo_pacote.push(id_tipo);
            corpo_pacote.push(0);
            corpo_pacote.extend_from_slice(&0u16.to_le_bytes());
            corpo_pacote.extend_from_slice(&u32_de(n_entradas).to_le_bytes());
            for _ in 0..n_entradas {
                corpo_pacote.extend_from_slice(&0u32.to_le_bytes());
            }
            // um ResTable_type por configuração, na ordem em que apareceram
            let mut configs: Vec<ConfigArsc> = Vec::new();
            for (cfg, _, _, _) in &resolvidos[ti] {
                if !configs.contains(cfg) {
                    configs.push(*cfg);
                }
            }
            for cfg in configs {
                let mut entradas: Vec<(usize, &Vec<u8>)> = resolvidos[ti]
                    .iter()
                    .filter(|(c, _, _, _)| *c == cfg)
                    .map(|(_, e, _, b)| (*e, b))
                    .collect();
                entradas.sort_by_key(|(e, _)| *e);
                corpo_pacote
                    .extend_from_slice(&self.chunk_tipo(id_tipo, n_entradas, cfg, &entradas));
            }
        }
        let cab_pacote = 288usize;
        let mut pacote = Vec::new();
        pacote.extend_from_slice(&0x0200u16.to_le_bytes());
        pacote.extend_from_slice(&u16::try_from(cab_pacote).unwrap_or(0).to_le_bytes());
        pacote.extend_from_slice(&u32_de(cab_pacote + corpo_pacote.len()).to_le_bytes());
        pacote.extend_from_slice(&u32::from(self.pacote_id).to_le_bytes());
        let mut nome = [0u16; 128];
        for (i, u) in self.nome_pacote.encode_utf16().take(127).enumerate() {
            nome[i] = u;
        }
        for u in nome {
            pacote.extend_from_slice(&u.to_le_bytes());
        }
        pacote.extend_from_slice(&u32_de(cab_pacote).to_le_bytes()); // typeStrings
        pacote.extend_from_slice(&u32_de(self.tipos.len()).to_le_bytes()); // lastPublicType
        pacote.extend_from_slice(&u32_de(cab_pacote + pool_tipos.len()).to_le_bytes()); // keyStrings
        pacote.extend_from_slice(&u32_de(self.chaves.len()).to_le_bytes()); // lastPublicKey
        pacote.extend_from_slice(&0u32.to_le_bytes()); // typeIdOffset
        debug_assert_eq!(pacote.len(), cab_pacote);
        pacote.extend_from_slice(&corpo_pacote);

        let pool_global = escrever_pool(&textos, self.utf8);
        let mut b = Vec::new();
        b.extend_from_slice(&0x0002u16.to_le_bytes());
        b.extend_from_slice(&12u16.to_le_bytes());
        b.extend_from_slice(&u32_de(12 + pool_global.len() + pacote.len()).to_le_bytes());
        b.extend_from_slice(&1u32.to_le_bytes());
        b.extend_from_slice(&pool_global);
        b.extend_from_slice(&pacote);
        b
    }

    fn chunk_tipo(
        &self,
        id_tipo: u8,
        n_entradas: usize,
        cfg: ConfigArsc,
        entradas: &[(usize, &Vec<u8>)],
    ) -> Vec<u8> {
        let cabecalho = 20 + 64;
        let mut dados = Vec::new();
        let mut offsets: Vec<(usize, usize)> = Vec::new();
        for (e, b) in entradas {
            offsets.push((*e, dados.len()));
            dados.extend_from_slice(b);
            while dados.len() % 4 != 0 {
                dados.push(0);
            }
        }
        let (flags, tabela, contagem) = match self.modo {
            ModoEntradas::Normal => {
                let mut t = Vec::new();
                for e in 0..n_entradas {
                    let v = offsets
                        .iter()
                        .find(|(x, _)| *x == e)
                        .map(|(_, o)| u32_de(*o))
                        .unwrap_or(0xFFFF_FFFF);
                    t.extend_from_slice(&v.to_le_bytes());
                }
                (0u8, t, n_entradas)
            }
            ModoEntradas::Offset16 => {
                let mut t = Vec::new();
                for e in 0..n_entradas {
                    let v = offsets
                        .iter()
                        .find(|(x, _)| *x == e)
                        .map(|(_, o)| u16::try_from(o / 4).expect("offset16 estourou"))
                        .unwrap_or(0xFFFF);
                    t.extend_from_slice(&v.to_le_bytes());
                }
                while t.len() % 4 != 0 {
                    t.push(0);
                }
                (0x02u8, t, n_entradas)
            }
            ModoEntradas::Esparsa => {
                let mut t = Vec::new();
                for (e, o) in &offsets {
                    t.extend_from_slice(&u16::try_from(*e).expect("índice esparso").to_le_bytes());
                    t.extend_from_slice(
                        &u16::try_from(o / 4).expect("offset esparso").to_le_bytes(),
                    );
                }
                (0x01u8, t, offsets.len())
            }
        };
        let inicio_entradas = cabecalho + tabela.len();
        let tamanho = inicio_entradas + dados.len();
        let mut b = Vec::with_capacity(tamanho);
        b.extend_from_slice(&0x0201u16.to_le_bytes());
        b.extend_from_slice(&u16::try_from(cabecalho).unwrap_or(0).to_le_bytes());
        b.extend_from_slice(&u32_de(tamanho).to_le_bytes());
        b.push(id_tipo);
        b.push(flags);
        b.extend_from_slice(&0u16.to_le_bytes());
        b.extend_from_slice(&u32_de(contagem).to_le_bytes());
        b.extend_from_slice(&u32_de(inicio_entradas).to_le_bytes());
        b.extend_from_slice(&cfg.bytes());
        b.extend_from_slice(&tabela);
        b.extend_from_slice(&dados);
        b
    }
}

fn res_value(b: &mut Vec<u8>, tipo: u8, dado: u32) {
    b.extend_from_slice(&8u16.to_le_bytes());
    b.push(0);
    b.push(tipo);
    b.extend_from_slice(&dado.to_le_bytes());
}

fn tipo_e_dado(
    v: &ValorArsc,
    textos: &mut Vec<String>,
    texto_idx: &mut impl FnMut(&str, &mut Vec<String>) -> u32,
) -> (u8, u32) {
    match v {
        ValorArsc::Texto(t) => (0x03, texto_idx(t, textos)),
        ValorArsc::Referencia(r) => (0x01, *r),
        ValorArsc::Cor(c) => (0x1c, *c),
        ValorArsc::Inteiro(i) => (0x10, u32::from_le_bytes(i.to_le_bytes())),
        ValorArsc::Booleano(x) => (0x12, if *x { 0xFFFF_FFFF } else { 0 }),
        ValorArsc::Dimensao(d) => (0x05, *d),
        ValorArsc::Bruto { tipo, dado } => (*tipo, *dado),
    }
}
