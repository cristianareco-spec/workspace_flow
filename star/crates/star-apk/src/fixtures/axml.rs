//! Escritor de AXML (XML binário do Android) fiel ao formato real.
//!
//! Layout igual ao do aapt2: cabeçalho `RES_XML_TYPE`, string pool (os nomes de atributos
//! com resource id vêm primeiro, alinhados ao resource map), resource map, namespace
//! `android`, nós START/END_ELEMENT com atributos de 20 bytes.

use std::collections::HashMap;

/// Namespace dos atributos `android:`.
pub const NS_ANDROID: &str = "http://schemas.android.com/apk/res/android";

/// Valor de atributo.
#[derive(Clone, Debug, PartialEq)]
pub enum ValorAxml {
    Texto(String),
    Referencia(u32),
    Booleano(bool),
    Inteiro(i32),
    Hex(u32),
    Float(f32),
    Dimensao(u32),
    Cor(u32),
    /// Tipo e dado crus de um `Res_value`.
    Bruto {
        tipo: u8,
        dado: u32,
    },
}

impl ValorAxml {
    fn tipo_e_dado(&self, indice_texto: u32) -> (u8, u32) {
        match self {
            ValorAxml::Texto(_) => (0x03, indice_texto),
            ValorAxml::Referencia(r) => (0x01, *r),
            ValorAxml::Booleano(b) => (0x12, if *b { 0xFFFF_FFFF } else { 0 }),
            ValorAxml::Inteiro(i) => (0x10, u32::from_le_bytes(i.to_le_bytes())),
            ValorAxml::Hex(h) => (0x11, *h),
            ValorAxml::Float(f) => (0x04, f.to_bits()),
            ValorAxml::Dimensao(d) => (0x05, *d),
            ValorAxml::Cor(c) => (0x1c, *c),
            ValorAxml::Bruto { tipo, dado } => (*tipo, *dado),
        }
    }
}

/// Atributo de um elemento.
#[derive(Clone, Debug, PartialEq)]
pub struct AtributoAxml {
    /// URI do namespace (ex.: [`NS_ANDROID`]) ou nenhum.
    pub ns: Option<String>,
    pub nome: String,
    pub id_recurso: Option<u32>,
    pub valor: ValorAxml,
}

/// Elemento com atributos e filhos.
#[derive(Clone, Debug, PartialEq, Default)]
pub struct ElementoAxml {
    pub nome: String,
    pub atributos: Vec<AtributoAxml>,
    pub filhos: Vec<ElementoAxml>,
}

impl ElementoAxml {
    pub fn novo(nome: &str) -> Self {
        ElementoAxml {
            nome: nome.to_string(),
            ..Default::default()
        }
    }

    /// Atributo `android:<nome>` com resource id.
    pub fn attr_android(self, nome: &str, id: u32, valor: ValorAxml) -> Self {
        self.com_atributo(AtributoAxml {
            ns: Some(NS_ANDROID.to_string()),
            nome: nome.to_string(),
            id_recurso: Some(id),
            valor,
        })
    }

    /// Atributo sem namespace e sem resource id (ex.: `package`).
    pub fn attr(self, nome: &str, valor: ValorAxml) -> Self {
        self.com_atributo(AtributoAxml {
            ns: None,
            nome: nome.to_string(),
            id_recurso: None,
            valor,
        })
    }

    pub fn com_atributo(mut self, a: AtributoAxml) -> Self {
        self.atributos.push(a);
        self
    }

    pub fn filho(mut self, f: ElementoAxml) -> Self {
        self.filhos.push(f);
        self
    }
}

/// Opções de escrita.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct OpcoesAxml {
    /// String pool em UTF-8 (senão UTF-16).
    pub utf8: bool,
    /// Escreve o resource map (senão os atributos só têm nome).
    pub mapa_recursos: bool,
}

/// Escreve um string pool (`ResStringPool`) completo, alinhado a 4 bytes.
pub fn escrever_pool(strings: &[String], utf8: bool) -> Vec<u8> {
    let mut dados = Vec::new();
    let mut offsets = Vec::with_capacity(strings.len());
    for s in strings {
        offsets.push(u32::try_from(dados.len()).expect("pool pequeno"));
        if utf8 {
            let n16 = s.encode_utf16().count();
            escrever_tam_utf8(&mut dados, n16);
            escrever_tam_utf8(&mut dados, s.len());
            dados.extend_from_slice(s.as_bytes());
            dados.push(0);
        } else {
            let unidades: Vec<u16> = s.encode_utf16().collect();
            let n = unidades.len();
            if n > 0x7FFF {
                let n = u32::try_from(n).expect("string longa demais");
                let alto = u16::try_from((n >> 16) | 0x8000).expect("string longa demais");
                dados.extend_from_slice(&alto.to_le_bytes());
                dados.extend_from_slice(&u16::try_from(n & 0xFFFF).unwrap_or(0).to_le_bytes());
            } else {
                dados.extend_from_slice(&u16::try_from(n).unwrap_or(0).to_le_bytes());
            }
            for u in unidades {
                dados.extend_from_slice(&u.to_le_bytes());
            }
            dados.extend_from_slice(&[0, 0]);
        }
    }
    let cabecalho = 28usize;
    let inicio = cabecalho + 4 * strings.len();
    let mut tamanho = inicio + dados.len();
    let pad = (4 - tamanho % 4) % 4;
    tamanho += pad;
    let mut b = Vec::with_capacity(tamanho);
    b.extend_from_slice(&0x0001u16.to_le_bytes());
    b.extend_from_slice(&28u16.to_le_bytes());
    b.extend_from_slice(&u32_de(tamanho).to_le_bytes());
    b.extend_from_slice(&u32_de(strings.len()).to_le_bytes());
    b.extend_from_slice(&0u32.to_le_bytes()); // estilos
    b.extend_from_slice(&(if utf8 { 1u32 << 8 } else { 0 }).to_le_bytes());
    b.extend_from_slice(&u32_de(inicio).to_le_bytes());
    b.extend_from_slice(&0u32.to_le_bytes()); // início dos estilos
    for o in offsets {
        b.extend_from_slice(&o.to_le_bytes());
    }
    b.extend_from_slice(&dados);
    b.extend(std::iter::repeat_n(0u8, pad));
    b
}

fn escrever_tam_utf8(b: &mut Vec<u8>, n: usize) {
    assert!(n <= 0x7FFF, "string UTF-8 longa demais para o pool");
    let n = u16::try_from(n).unwrap_or(0);
    if n > 0x7F {
        b.push(u8::try_from((n >> 8) | 0x80).unwrap_or(0));
        b.push(u8::try_from(n & 0xFF).unwrap_or(0));
    } else {
        b.push(u8::try_from(n).unwrap_or(0));
    }
}

pub(crate) fn u32_de(n: usize) -> u32 {
    u32::try_from(n).expect("tamanho cabe em u32")
}

struct Pool {
    strings: Vec<String>,
    indice: HashMap<String, u32>,
}

impl Pool {
    fn adicionar(&mut self, s: &str) -> u32 {
        if let Some(&i) = self.indice.get(s) {
            return i;
        }
        let i = u32_de(self.strings.len());
        self.strings.push(s.to_string());
        self.indice.insert(s.to_string(), i);
        i
    }
}

fn coletar_com_id(e: &ElementoAxml, saida: &mut Vec<(String, u32)>) {
    for a in &e.atributos {
        if let Some(id) = a.id_recurso {
            if !saida.iter().any(|(n, i)| *n == a.nome && *i == id) {
                saida.push((a.nome.clone(), id));
            }
        }
    }
    for f in &e.filhos {
        coletar_com_id(f, saida);
    }
}

fn usa_android(e: &ElementoAxml) -> bool {
    e.atributos
        .iter()
        .any(|a| a.ns.as_deref() == Some(NS_ANDROID))
        || e.filhos.iter().any(usa_android)
}

fn coletar(e: &ElementoAxml, pool: &mut Pool) {
    pool.adicionar(&e.nome);
    for a in &e.atributos {
        if let Some(ns) = &a.ns {
            pool.adicionar(ns);
        }
        pool.adicionar(&a.nome);
        if let ValorAxml::Texto(t) = &a.valor {
            pool.adicionar(t);
        }
    }
    for f in &e.filhos {
        coletar(f, pool);
    }
}

/// Escreve um documento AXML completo com `raiz` como elemento raiz.
pub fn escrever_axml(raiz: &ElementoAxml, opcoes: OpcoesAxml) -> Vec<u8> {
    let mut pool = Pool {
        strings: Vec::new(),
        indice: HashMap::new(),
    };
    // nomes com resource id primeiro: o índice no pool é o índice no resource map
    let mut com_id = Vec::new();
    if opcoes.mapa_recursos {
        coletar_com_id(raiz, &mut com_id);
        for (nome, _) in &com_id {
            let i = u32_de(pool.strings.len());
            pool.strings.push(nome.clone());
            pool.indice.entry(nome.clone()).or_insert(i);
        }
    }
    let android = usa_android(raiz);
    if android {
        pool.adicionar("android");
        pool.adicionar(NS_ANDROID);
    }
    coletar(raiz, &mut pool);

    let mut corpo = escrever_pool(&pool.strings, opcoes.utf8);
    if opcoes.mapa_recursos && !com_id.is_empty() {
        corpo.extend_from_slice(&0x0180u16.to_le_bytes());
        corpo.extend_from_slice(&8u16.to_le_bytes());
        corpo.extend_from_slice(&u32_de(8 + 4 * com_id.len()).to_le_bytes());
        for (_, id) in &com_id {
            corpo.extend_from_slice(&id.to_le_bytes());
        }
    }
    let mut linha = 1u32;
    let ns = if android {
        let p = pool.adicionar("android");
        let u = pool.adicionar(NS_ANDROID);
        no_namespace(&mut corpo, 0x0100, linha, p, u);
        Some((p, u))
    } else {
        None
    };
    escrever_elemento(&mut corpo, raiz, &mut pool, &com_id, &mut linha);
    if let Some((p, u)) = ns {
        no_namespace(&mut corpo, 0x0101, linha, p, u);
    }
    let mut b = Vec::with_capacity(corpo.len() + 8);
    b.extend_from_slice(&0x0003u16.to_le_bytes());
    b.extend_from_slice(&8u16.to_le_bytes());
    b.extend_from_slice(&u32_de(corpo.len() + 8).to_le_bytes());
    b.extend_from_slice(&corpo);
    b
}

fn cabecalho_no(b: &mut Vec<u8>, tipo: u16, tamanho: usize, linha: u32) {
    b.extend_from_slice(&tipo.to_le_bytes());
    b.extend_from_slice(&16u16.to_le_bytes());
    b.extend_from_slice(&u32_de(tamanho).to_le_bytes());
    b.extend_from_slice(&linha.to_le_bytes());
    b.extend_from_slice(&0xFFFF_FFFFu32.to_le_bytes());
}

fn no_namespace(b: &mut Vec<u8>, tipo: u16, linha: u32, prefixo: u32, uri: u32) {
    cabecalho_no(b, tipo, 24, linha);
    b.extend_from_slice(&prefixo.to_le_bytes());
    b.extend_from_slice(&uri.to_le_bytes());
}

fn escrever_elemento(
    b: &mut Vec<u8>,
    e: &ElementoAxml,
    pool: &mut Pool,
    com_id: &[(String, u32)],
    linha: &mut u32,
) {
    let minha_linha = *linha;
    *linha += 1;
    let nome = pool.adicionar(&e.nome);
    // como o aapt2: atributos com resource id em ordem crescente, depois os outros
    let mut atributos: Vec<&AtributoAxml> = e.atributos.iter().collect();
    atributos.sort_by_key(|a| (a.id_recurso.is_none(), a.id_recurso.unwrap_or(0)));
    let tamanho = 16 + 20 + 20 * atributos.len();
    cabecalho_no(b, 0x0102, tamanho, minha_linha);
    b.extend_from_slice(&0xFFFF_FFFFu32.to_le_bytes()); // ns do elemento
    b.extend_from_slice(&nome.to_le_bytes());
    b.extend_from_slice(&20u16.to_le_bytes()); // attributeStart
    b.extend_from_slice(&20u16.to_le_bytes()); // attributeSize
    b.extend_from_slice(
        &u16::try_from(atributos.len())
            .expect("atributos demais")
            .to_le_bytes(),
    );
    b.extend_from_slice(&[0u8; 6]); // idIndex, classIndex, styleIndex
    for a in atributos {
        let ns =
            a.ns.as_deref()
                .map(|n| pool.adicionar(n))
                .unwrap_or(0xFFFF_FFFF);
        let nome_attr = match a.id_recurso {
            Some(id) => com_id
                .iter()
                .position(|(n, i)| *n == a.nome && *i == id)
                .map(u32_de)
                .unwrap_or_else(|| pool.adicionar(&a.nome)),
            None => pool.adicionar(&a.nome),
        };
        let (bruto, indice) = match &a.valor {
            ValorAxml::Texto(t) => {
                let i = pool.adicionar(t);
                (i, i)
            }
            _ => (0xFFFF_FFFF, 0),
        };
        let (tipo, dado) = a.valor.tipo_e_dado(indice);
        b.extend_from_slice(&ns.to_le_bytes());
        b.extend_from_slice(&nome_attr.to_le_bytes());
        b.extend_from_slice(&bruto.to_le_bytes());
        b.extend_from_slice(&8u16.to_le_bytes());
        b.push(0);
        b.push(tipo);
        b.extend_from_slice(&dado.to_le_bytes());
    }
    for f in &e.filhos {
        escrever_elemento(b, f, pool, com_id, linha);
    }
    cabecalho_no(b, 0x0103, 24, minha_linha);
    b.extend_from_slice(&0xFFFF_FFFFu32.to_le_bytes());
    b.extend_from_slice(&nome.to_le_bytes());
}
