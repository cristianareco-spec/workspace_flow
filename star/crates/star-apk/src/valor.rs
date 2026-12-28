//! Valores tipados (`Res_value`) do AXML e do ARSC.

use std::rc::Rc;

use crate::pool::Pool;

pub(crate) const TIPO_NULO: u8 = 0x00;
pub(crate) const TIPO_REFERENCIA: u8 = 0x01;
pub(crate) const TIPO_ATRIBUTO: u8 = 0x02;
pub(crate) const TIPO_STRING: u8 = 0x03;
pub(crate) const TIPO_FLOAT: u8 = 0x04;
pub(crate) const TIPO_DIMENSAO: u8 = 0x05;
pub(crate) const TIPO_FRACAO: u8 = 0x06;
pub(crate) const TIPO_REFERENCIA_DINAMICA: u8 = 0x07;
pub(crate) const TIPO_INT_DEC: u8 = 0x10;
pub(crate) const TIPO_INT_HEX: u8 = 0x11;
pub(crate) const TIPO_INT_BOOLEANO: u8 = 0x12;
pub(crate) const TIPO_COR_ARGB8: u8 = 0x1c;
pub(crate) const TIPO_COR_RGB8: u8 = 0x1d;
pub(crate) const TIPO_COR_ARGB4: u8 = 0x1e;
pub(crate) const TIPO_COR_RGB4: u8 = 0x1f;

/// Valor já interpretado.
#[derive(Clone, Debug, PartialEq)]
pub(crate) enum Valor {
    Nulo,
    Referencia(u32),
    Atributo(u32),
    Texto(Rc<str>),
    Float(f32),
    Dimensao(u32),
    Fracao(u32),
    Inteiro(i32),
    Hex(u32),
    Booleano(bool),
    Cor(u32),
    Outro { tipo: u8, dado: u32 },
}

impl Valor {
    /// Interpreta um `Res_value`. Strings vêm do pool; índice inválido vira `Nulo`.
    pub fn de_res_value(tipo: u8, dado: u32, pool: Option<&Pool<'_>>) -> Valor {
        match tipo {
            TIPO_NULO => Valor::Nulo,
            TIPO_REFERENCIA | TIPO_REFERENCIA_DINAMICA => Valor::Referencia(dado),
            TIPO_ATRIBUTO => Valor::Atributo(dado),
            TIPO_STRING => pool
                .and_then(|p| p.texto(dado))
                .map(Valor::Texto)
                .unwrap_or(Valor::Nulo),
            TIPO_FLOAT => Valor::Float(f32::from_bits(dado)),
            TIPO_DIMENSAO => Valor::Dimensao(dado),
            TIPO_FRACAO => Valor::Fracao(dado),
            TIPO_INT_DEC => Valor::Inteiro(i32::from_le_bytes(dado.to_le_bytes())),
            TIPO_INT_HEX => Valor::Hex(dado),
            TIPO_INT_BOOLEANO => Valor::Booleano(dado != 0),
            TIPO_COR_ARGB8 | TIPO_COR_RGB8 | TIPO_COR_ARGB4 | TIPO_COR_RGB4 => Valor::Cor(dado),
            _ => Valor::Outro { tipo, dado },
        }
    }

    /// Inteiro, aceitando decimal, hexa, booleano e texto numérico.
    pub fn como_inteiro(&self) -> Option<i64> {
        match self {
            Valor::Inteiro(i) => Some(i64::from(*i)),
            Valor::Hex(h) => Some(i64::from(*h)),
            Valor::Booleano(b) => Some(i64::from(*b)),
            Valor::Texto(t) => t.trim().parse::<i64>().ok(),
            _ => None,
        }
    }

    pub fn como_texto(&self) -> Option<&str> {
        match self {
            Valor::Texto(t) => Some(t),
            _ => None,
        }
    }

    pub fn como_booleano(&self) -> Option<bool> {
        match self {
            Valor::Booleano(b) => Some(*b),
            Valor::Inteiro(i) => Some(*i != 0),
            Valor::Hex(h) => Some(*h != 0),
            Valor::Texto(t) => match t.trim() {
                "true" => Some(true),
                "false" => Some(false),
                _ => None,
            },
            _ => None,
        }
    }
}

/// Cor no formato `#AARRGGBB`.
pub(crate) fn cor_hex(c: u32) -> String {
    format!("#{c:08X}")
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn tipos_basicos() {
        assert_eq!(
            Valor::de_res_value(TIPO_INT_DEC, 0xFFFF_FFFF, None),
            Valor::Inteiro(-1)
        );
        assert_eq!(
            Valor::de_res_value(TIPO_INT_BOOLEANO, 0xFFFF_FFFF, None),
            Valor::Booleano(true)
        );
        assert_eq!(
            Valor::de_res_value(TIPO_INT_BOOLEANO, 0, None),
            Valor::Booleano(false)
        );
        assert_eq!(
            Valor::de_res_value(TIPO_REFERENCIA, 0x7f01_0000, None),
            Valor::Referencia(0x7f01_0000)
        );
        assert_eq!(
            Valor::de_res_value(TIPO_REFERENCIA_DINAMICA, 5, None),
            Valor::Referencia(5)
        );
        assert_eq!(Valor::de_res_value(TIPO_STRING, 0, None), Valor::Nulo);
        assert_eq!(
            Valor::de_res_value(TIPO_FLOAT, 1.5f32.to_bits(), None),
            Valor::Float(1.5)
        );
        assert_eq!(
            Valor::de_res_value(TIPO_COR_RGB8, 0xFF00_FF00, None),
            Valor::Cor(0xFF00_FF00)
        );
        assert_eq!(
            Valor::de_res_value(0x99, 1, None),
            Valor::Outro {
                tipo: 0x99,
                dado: 1
            }
        );
        assert_eq!(cor_hex(0xFF3D_DC84), "#FF3DDC84");
        assert_eq!(Valor::Texto("12".into()).como_inteiro(), Some(12));
        assert_eq!(Valor::Hex(0x10).como_inteiro(), Some(16));
        assert_eq!(Valor::Texto("true".into()).como_booleano(), Some(true));
    }
}
