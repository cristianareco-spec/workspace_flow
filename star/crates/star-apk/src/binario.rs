//! Leitura de inteiros little-endian e de cabeçalhos de chunk, sempre com limites conferidos.
//!
//! Nada aqui indexa sem conferir: toda leitura devolve `Option` e falha quando o dado acaba.

/// Tipos de chunk usados pelo AXML e pelo ARSC (`ResourceTypes.h`). Os demais
/// (namespaces 0x0100/0x0101, CDATA 0x0104, typeSpec 0x0202, biblioteca 0x0203...) são pulados.
pub(crate) const CHUNK_STRING_POOL: u16 = 0x0001;
pub(crate) const CHUNK_TABELA: u16 = 0x0002;
pub(crate) const CHUNK_XML: u16 = 0x0003;
pub(crate) const CHUNK_XML_INICIO_ELEMENTO: u16 = 0x0102;
pub(crate) const CHUNK_XML_FIM_ELEMENTO: u16 = 0x0103;
pub(crate) const CHUNK_XML_MAPA_RECURSOS: u16 = 0x0180;
pub(crate) const CHUNK_PACOTE: u16 = 0x0200;
pub(crate) const CHUNK_TIPO: u16 = 0x0201;

/// Valor "sem índice" usado em vários campos de 32 bits.
pub(crate) const SEM_INDICE: u32 = 0xFFFF_FFFF;

pub(crate) fn u8_em(b: &[u8], pos: usize) -> Option<u8> {
    b.get(pos).copied()
}

pub(crate) fn u16_em(b: &[u8], pos: usize) -> Option<u16> {
    let fatia = b.get(pos..pos.checked_add(2)?)?;
    Some(u16::from_le_bytes(fatia.try_into().ok()?))
}

pub(crate) fn u32_em(b: &[u8], pos: usize) -> Option<u32> {
    let fatia = b.get(pos..pos.checked_add(4)?)?;
    Some(u32::from_le_bytes(fatia.try_into().ok()?))
}

pub(crate) fn u64_em(b: &[u8], pos: usize) -> Option<u64> {
    let fatia = b.get(pos..pos.checked_add(8)?)?;
    Some(u64::from_le_bytes(fatia.try_into().ok()?))
}

/// Converte `u32` do arquivo em `usize` (sempre cabe nas plataformas suportadas, mas confere).
pub(crate) fn tam(v: u32) -> Option<usize> {
    usize::try_from(v).ok()
}

/// Cabeçalho `ResChunk_header`: tipo, tamanho do cabeçalho e tamanho total.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct Chunk {
    pub tipo: u16,
    pub tam_cabecalho: usize,
    pub tamanho: usize,
    /// Posição do chunk dentro do buffer em que foi lido.
    pub inicio: usize,
}

impl Chunk {
    pub fn fim(&self) -> usize {
        // `ler_chunk` já garantiu que não estoura.
        self.inicio.saturating_add(self.tamanho)
    }

    /// Fatia com o chunk inteiro.
    pub fn fatia<'a>(&self, b: &'a [u8]) -> Option<&'a [u8]> {
        b.get(self.inicio..self.fim())
    }
}

/// Lê um cabeçalho de chunk em `pos`, exigindo que o chunk inteiro caiba antes de `fim`.
/// Exige `tam_cabecalho >= 8` e `tamanho >= tam_cabecalho`, o que garante avanço em laços.
pub(crate) fn ler_chunk(b: &[u8], pos: usize, fim: usize) -> Option<Chunk> {
    let fim = fim.min(b.len());
    let tipo = u16_em(b, pos)?;
    let tam_cabecalho = usize::from(u16_em(b, pos.checked_add(2)?)?);
    let tamanho = tam(u32_em(b, pos.checked_add(4)?)?)?;
    if tam_cabecalho < 8 || tamanho < tam_cabecalho {
        return None;
    }
    if pos.checked_add(tamanho)? > fim {
        return None;
    }
    Some(Chunk {
        tipo,
        tam_cabecalho,
        tamanho,
        inicio: pos,
    })
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn leituras_fora_do_limite_dao_none() {
        let b = [1u8, 2, 3];
        assert_eq!(u8_em(&b, 2), Some(3));
        assert_eq!(u8_em(&b, 3), None);
        assert_eq!(u16_em(&b, 1), Some(0x0302));
        assert_eq!(u16_em(&b, 2), None);
        assert_eq!(u32_em(&b, 0), None);
        assert_eq!(u64_em(&b, usize::MAX), None);
        assert_eq!(u16_em(&b, usize::MAX), None);
    }

    #[test]
    fn chunk_conferido() {
        // tipo 3, cabeçalho 8, tamanho 8
        let b = [3u8, 0, 8, 0, 8, 0, 0, 0];
        let c = ler_chunk(&b, 0, b.len()).expect("chunk válido");
        assert_eq!(c.tipo, 3);
        assert_eq!(c.fim(), 8);
        // tamanho maior que o buffer
        let b2 = [3u8, 0, 8, 0, 9, 0, 0, 0];
        assert!(ler_chunk(&b2, 0, b2.len()).is_none());
        // cabeçalho menor que 8
        let b3 = [3u8, 0, 4, 0, 8, 0, 0, 0];
        assert!(ler_chunk(&b3, 0, b3.len()).is_none());
        // tamanho menor que o cabeçalho
        let b4 = [3u8, 0, 16, 0, 8, 0, 0, 0];
        assert!(ler_chunk(&b4, 0, b4.len()).is_none());
    }
}
