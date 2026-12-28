//! String pool (`ResStringPool`) do AXML e do ARSC, UTF-8 e UTF-16.
//!
//! As strings são decodificadas só quando pedidas e guardadas num cache por índice.
//! Um orçamento total de unidades decodificadas impede que um pool hostil (muitos índices
//! apontando para a mesma string enorme) faça o leitor trabalhar sem fim.

use std::cell::{Cell, RefCell};
use std::collections::HashMap;
use std::rc::Rc;

use crate::binario::{CHUNK_STRING_POOL, tam, u8_em, u16_em, u32_em};

/// Bandeira de pool em UTF-8 (`ResStringPool_header::UTF8_FLAG`).
pub(crate) const POOL_UTF8: u32 = 1 << 8;

/// Orçamento padrão: unidades (bytes ou u16) decodificadas por pool.
pub(crate) const ORCAMENTO_PADRAO: usize = 16 << 20;

/// Pool de strings apoiado na fatia do chunk.
pub(crate) struct Pool<'a> {
    dados: &'a [u8],
    contagem: u32,
    utf8: bool,
    base_offsets: usize,
    inicio_strings: usize,
    orcamento: Cell<usize>,
    cache: RefCell<HashMap<u32, Rc<str>>>,
}

impl<'a> Pool<'a> {
    /// Lê o cabeçalho de um pool. `dados` é a fatia exata do chunk.
    pub fn ler(dados: &'a [u8], orcamento: usize) -> Result<Self, &'static str> {
        const ERRO: &str = "string pool inválido";
        if u16_em(dados, 0).ok_or(ERRO)? != CHUNK_STRING_POOL {
            return Err(ERRO);
        }
        let tam_cabecalho = usize::from(u16_em(dados, 2).ok_or(ERRO)?);
        if tam_cabecalho < 28 || tam_cabecalho > dados.len() {
            return Err(ERRO);
        }
        let contagem = u32_em(dados, 8).ok_or(ERRO)?;
        let estilos = u32_em(dados, 12).ok_or(ERRO)?;
        let bandeiras = u32_em(dados, 16).ok_or(ERRO)?;
        let inicio_strings = tam(u32_em(dados, 20).ok_or(ERRO)?).ok_or(ERRO)?;
        // offsets das strings e dos estilos precisam caber no chunk
        let fim_offsets = tam(contagem)
            .and_then(|c| c.checked_add(tam(estilos)?))
            .and_then(|c| c.checked_mul(4))
            .and_then(|c| c.checked_add(tam_cabecalho))
            .ok_or(ERRO)?;
        if fim_offsets > dados.len() {
            return Err(ERRO);
        }
        if contagem > 0 && inicio_strings > dados.len() {
            return Err(ERRO);
        }
        Ok(Pool {
            dados,
            contagem,
            utf8: bandeiras & POOL_UTF8 != 0,
            base_offsets: tam_cabecalho,
            inicio_strings,
            orcamento: Cell::new(orcamento),
            cache: RefCell::new(HashMap::new()),
        })
    }

    #[cfg(test)]
    pub fn len(&self) -> u32 {
        self.contagem
    }

    /// String de índice `i`, ou `None` se o índice ou os dados forem inválidos
    /// (ou se o orçamento de decodificação acabou).
    pub fn texto(&self, i: u32) -> Option<Rc<str>> {
        if i >= self.contagem {
            return None;
        }
        if let Some(s) = self.cache.borrow().get(&i) {
            return Some(Rc::clone(s));
        }
        let pos_offset = tam(i)?.checked_mul(4)?.checked_add(self.base_offsets)?;
        let offset = tam(u32_em(self.dados, pos_offset)?)?;
        let p = self.inicio_strings.checked_add(offset)?;
        let s: Rc<str> = if self.utf8 {
            self.decodificar_utf8(p)?
        } else {
            self.decodificar_utf16(p)?
        }
        .into();
        self.cache.borrow_mut().insert(i, Rc::clone(&s));
        Some(s)
    }

    fn gastar(&self, unidades: usize) -> Option<()> {
        let resto = self.orcamento.get().checked_sub(unidades)?;
        self.orcamento.set(resto);
        Some(())
    }

    fn decodificar_utf8(&self, p: usize) -> Option<String> {
        // comprimento em unidades UTF-16 (ignorado) e depois em bytes UTF-8
        let (_, p) = ler_tam_utf8(self.dados, p)?;
        let (n, p) = ler_tam_utf8(self.dados, p)?;
        let bytes = self.dados.get(p..p.checked_add(n)?)?;
        self.gastar(n.max(1))?;
        Some(String::from_utf8_lossy(bytes).into_owned())
    }

    fn decodificar_utf16(&self, p: usize) -> Option<String> {
        let a = usize::from(u16_em(self.dados, p)?);
        let (n, p) = if a & 0x8000 != 0 {
            let b = usize::from(u16_em(self.dados, p.checked_add(2)?)?);
            (((a & 0x7FFF) << 16) | b, p.checked_add(4)?)
        } else {
            (a, p.checked_add(2)?)
        };
        let bytes = self.dados.get(p..p.checked_add(n.checked_mul(2)?)?)?;
        self.gastar(n.max(1))?;
        let unidades = bytes
            .chunks_exact(2)
            .map(|par| u16::from_le_bytes([par[0], par[1]]));
        Some(
            char::decode_utf16(unidades)
                .map(|c| c.unwrap_or(char::REPLACEMENT_CHARACTER))
                .collect(),
        )
    }
}

/// Comprimento com prefixo de 1 ou 2 bytes (bit alto do primeiro byte = 2 bytes).
fn ler_tam_utf8(b: &[u8], p: usize) -> Option<(usize, usize)> {
    let a = usize::from(u8_em(b, p)?);
    if a & 0x80 != 0 {
        let c = usize::from(u8_em(b, p.checked_add(1)?)?);
        Some((((a & 0x7F) << 8) | c, p.checked_add(2)?))
    } else {
        Some((a, p.checked_add(1)?))
    }
}

#[cfg(test)]
mod testes {
    use super::*;
    use crate::fixtures::axml::escrever_pool;

    #[test]
    fn utf16_e_utf8_com_prefixos_curtos_e_longos() {
        let longa8: String = "é".repeat(200); // 400 bytes: prefixo de 2 bytes
        let longa16: String = "x".repeat(0x8001); // prefixo de 2 unidades
        let strings = vec![
            "a".to_string(),
            "olá".to_string(),
            longa8.clone(),
            longa16.clone(),
            String::new(),
        ];
        for utf8 in [false, true] {
            if utf8 {
                // UTF-8 só codifica até 0x7FFF bytes
                let s: Vec<String> = strings[..3].to_vec();
                let b = escrever_pool(&s, true);
                let p = Pool::ler(&b, ORCAMENTO_PADRAO).expect("pool");
                assert_eq!(p.len(), 3);
                assert_eq!(p.texto(1).as_deref(), Some("olá"));
                assert_eq!(p.texto(2).as_deref(), Some(longa8.as_str()));
                assert!(p.texto(3).is_none());
            } else {
                let b = escrever_pool(&strings, false);
                let p = Pool::ler(&b, ORCAMENTO_PADRAO).expect("pool");
                assert_eq!(p.texto(0).as_deref(), Some("a"));
                assert_eq!(p.texto(1).as_deref(), Some("olá"));
                assert_eq!(p.texto(3).as_deref(), Some(longa16.as_str()));
                assert_eq!(p.texto(4).as_deref(), Some(""));
                assert!(p.texto(5).is_none());
            }
        }
    }

    #[test]
    fn orcamento_esgotado_para_de_decodificar() {
        let strings = vec!["abcdef".to_string(), "ghijkl".to_string()];
        let b = escrever_pool(&strings, true);
        let p = Pool::ler(&b, 8).expect("pool");
        assert!(p.texto(0).is_some());
        // segunda string passaria do orçamento
        assert!(p.texto(1).is_none());
        // a primeira continua no cache
        assert!(p.texto(0).is_some());
    }

    #[test]
    fn cabecalho_hostil_recusado() {
        let strings = vec!["a".to_string()];
        let mut b = escrever_pool(&strings, false);
        // contagem absurda
        b[8..12].copy_from_slice(&u32::MAX.to_le_bytes());
        assert!(Pool::ler(&b, ORCAMENTO_PADRAO).is_err());
    }

    #[test]
    fn offset_fora_do_chunk_da_none() {
        let strings = vec!["a".to_string()];
        let mut b = escrever_pool(&strings, false);
        b[28..32].copy_from_slice(&0x7FFF_FFF0u32.to_le_bytes());
        let p = Pool::ler(&b, ORCAMENTO_PADRAO).expect("pool");
        assert!(p.texto(0).is_none());
    }
}
