//! Escolha e leitura do ícone: PNG/WebP (bytes em base64), adaptativo (camadas) e vetor.

use std::io::{Read, Seek};

use base64::Engine;
use base64::engine::general_purpose::STANDARD;

use crate::arsc::{Proposito, Tabela};
use crate::axml::ler_axml;
use crate::ids;
use crate::valor::{Valor, cor_hex};
use crate::zip_seguro::{ApkZip, LIMITE_ICONE, caminho_seguro};
use crate::{CamadaIcone, CamadasIcone, Icone, TipoIcone};

/// Tipo pelo conteúdo (bytes mágicos), não pela extensão.
pub(crate) fn tipo_por_bytes(b: &[u8]) -> Option<TipoIcone> {
    if b.starts_with(&[0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a]) {
        Some(TipoIcone::Png)
    } else if b.len() >= 12 && b.starts_with(b"RIFF") && b.get(8..12) == Some(b"WEBP") {
        Some(TipoIcone::Webp)
    } else {
        None
    }
}

/// Caminho de arquivo a partir do valor do atributo (referência resolvida ou texto).
fn caminho(valor: &Valor, tabela: Option<&Tabela<'_>>) -> Option<String> {
    let v = match valor {
        r @ Valor::Referencia(_) => tabela?.resolver(r, Proposito::Arquivo)?,
        outro => outro.clone(),
    };
    let c = v.como_texto()?;
    caminho_seguro(c).then(|| c.to_string())
}

fn ler<R: Read + Seek>(zip: &mut ApkZip<R>, caminho: &str) -> Option<Vec<u8>> {
    zip.ler(caminho, LIMITE_ICONE).ok().flatten()
}

/// Escolhe o ícone a partir do valor do `android:icon`. Falhas viram `None`, nunca erro.
pub(crate) fn escolher<R: Read + Seek>(
    zip: &mut ApkZip<R>,
    valor: Option<&Valor>,
    tabela: Option<&Tabela<'_>>,
) -> Option<Icone> {
    let caminho = caminho(valor?, tabela)?;
    let bytes = ler(zip, &caminho)?;
    if let Some(tipo) = tipo_por_bytes(&bytes) {
        return Some(Icone {
            caminho,
            tipo,
            bytes_base64: Some(STANDARD.encode(&bytes)),
            camadas: None,
        });
    }
    let Ok(doc) = ler_axml(&bytes) else {
        return Some(Icone {
            caminho,
            tipo: TipoIcone::Outro,
            bytes_base64: None,
            camadas: None,
        });
    };
    let (ri, raiz) = doc.raiz()?;
    match &*raiz.nome {
        "adaptive-icon" => {
            let camada = |nome: &str, zip: &mut ApkZip<R>| {
                let (_, e) = doc.filhos_com_nome(ri, nome).next()?;
                Some(ler_camada(
                    zip,
                    e.atributo(ids::DRAWABLE, "drawable"),
                    tabela,
                ))
            };
            let fundo = camada("background", zip);
            let frente = camada("foreground", zip);
            Some(Icone {
                caminho,
                tipo: TipoIcone::Adaptativo,
                bytes_base64: None,
                camadas: Some(CamadasIcone { fundo, frente }),
            })
        }
        "vector" => Some(Icone {
            caminho,
            tipo: TipoIcone::Vetor,
            bytes_base64: None,
            camadas: None,
        }),
        _ => Some(Icone {
            caminho,
            tipo: TipoIcone::Outro,
            bytes_base64: None,
            camadas: None,
        }),
    }
}

fn ler_camada<R: Read + Seek>(
    zip: &mut ApkZip<R>,
    valor: Option<&Valor>,
    tabela: Option<&Tabela<'_>>,
) -> CamadaIcone {
    let mut camada = CamadaIcone::default();
    let resolvido = match valor {
        Some(r @ Valor::Referencia(_)) => tabela.and_then(|t| t.resolver(r, Proposito::Arquivo)),
        Some(outro) => Some(outro.clone()),
        None => None,
    };
    match resolvido {
        Some(Valor::Cor(c)) => camada.cor = Some(cor_hex(c)),
        Some(Valor::Texto(t)) if caminho_seguro(&t) => {
            if let Some(b) = ler(zip, &t) {
                if tipo_por_bytes(&b).is_some() {
                    camada.bytes_base64 = Some(STANDARD.encode(&b));
                }
            }
            camada.caminho = Some(t.to_string());
        }
        _ => {}
    }
    camada
}

#[cfg(test)]
mod testes {
    use super::*;
    use crate::fixtures::{png_minimo, webp_minimo};

    #[test]
    fn tipos_por_magica() {
        assert_eq!(tipo_por_bytes(&png_minimo(1, 1)), Some(TipoIcone::Png));
        assert_eq!(tipo_por_bytes(&webp_minimo()), Some(TipoIcone::Webp));
        assert_eq!(tipo_por_bytes(b"RIFF"), None);
        assert_eq!(tipo_por_bytes(b"GIF89a"), None);
        assert_eq!(tipo_por_bytes(&[]), None);
    }
}
