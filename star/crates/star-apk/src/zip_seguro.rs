//! Leitura do zip com limites: quantidade de entradas, tamanho real descomprimido
//! (o declarado não é confiável) e localização do diretório central.

use std::io::{Read, Seek, SeekFrom};

use zip::ZipArchive;

use crate::erro::ErroApk;

/// Máximo de entradas no zip.
pub(crate) const LIMITE_ENTRADAS: u64 = 65_536;
/// Máximo descomprimido do `AndroidManifest.xml` e do `resources.arsc`.
pub(crate) const LIMITE_MANIFESTO: u64 = 32 << 20;
pub(crate) const LIMITE_ARSC: u64 = 32 << 20;
/// Máximo descomprimido de um ícone (ou camada de ícone).
pub(crate) const LIMITE_ICONE: u64 = 8 << 20;

const ASSINATURA_EOCD: [u8; 4] = [0x50, 0x4b, 0x05, 0x06];
const ASSINATURA_LOCALIZADOR64: [u8; 4] = [0x50, 0x4b, 0x06, 0x07];
const ASSINATURA_EOCD64: [u8; 4] = [0x50, 0x4b, 0x06, 0x06];

/// O que o EOCD diz sobre o diretório central.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct FimDoZip {
    /// Offset do diretório central (do EOCD clássico; `None` se for zip64).
    pub inicio_diretorio: Option<u64>,
    /// Total de entradas declarado (zip64 quando houver).
    pub entradas: u64,
}

/// Acha o EOCD nos últimos 64 KiB + 22 bytes e lê offset e contagem.
pub(crate) fn achar_fim<R: Read + Seek>(
    r: &mut R,
    tamanho: u64,
) -> Result<Option<FimDoZip>, ErroApk> {
    let janela = tamanho.min(65_535 + 22);
    let inicio = tamanho - janela;
    r.seek(SeekFrom::Start(inicio))?;
    let mut cauda = Vec::with_capacity(usize::try_from(janela).unwrap_or(0));
    r.by_ref().take(janela).read_to_end(&mut cauda)?;
    let Some(limite) = cauda.len().checked_sub(22) else {
        return Ok(None);
    };
    // de trás para frente; prefere o EOCD cujo comentário termina exatamente no fim
    let mut candidato = None;
    for i in (0..=limite).rev() {
        if cauda.get(i..i + 4) != Some(&ASSINATURA_EOCD[..]) {
            continue;
        }
        let comentario = le16(&cauda, i + 20).map(usize::from);
        if candidato.is_none() {
            candidato = Some(i);
        }
        if comentario.and_then(|c| c.checked_add(i + 22)) == Some(cauda.len()) {
            candidato = Some(i);
            break;
        }
    }
    let Some(i) = candidato else { return Ok(None) };
    let entradas16 = le16(&cauda, i + 10).unwrap_or(0);
    let cd32 = le32(&cauda, i + 16).unwrap_or(0);
    let mut fim = FimDoZip {
        inicio_diretorio: (cd32 != u32::MAX).then_some(u64::from(cd32)),
        entradas: u64::from(entradas16),
    };
    if entradas16 == u16::MAX || cd32 == u32::MAX {
        // zip64: localizador 20 bytes antes do EOCD
        let pos_eocd = inicio + u64::try_from(i).unwrap_or(0);
        if let Some(n) = entradas_zip64(r, pos_eocd)? {
            fim.entradas = n;
        }
    }
    Ok(Some(fim))
}

fn entradas_zip64<R: Read + Seek>(r: &mut R, pos_eocd: u64) -> Result<Option<u64>, ErroApk> {
    let Some(pos_loc) = pos_eocd.checked_sub(20) else {
        return Ok(None);
    };
    r.seek(SeekFrom::Start(pos_loc))?;
    let mut loc = [0u8; 20];
    if r.read_exact(&mut loc).is_err() || loc[0..4] != ASSINATURA_LOCALIZADOR64 {
        return Ok(None);
    }
    let Some(pos64) = le64(&loc, 8) else {
        return Ok(None);
    };
    if pos64 >= pos_loc {
        return Ok(None);
    }
    r.seek(SeekFrom::Start(pos64))?;
    let mut reg = [0u8; 56];
    if r.read_exact(&mut reg).is_err() || reg[0..4] != ASSINATURA_EOCD64 {
        return Ok(None);
    }
    Ok(le64(&reg, 32))
}

fn le16(b: &[u8], p: usize) -> Option<u16> {
    crate::binario::u16_em(b, p)
}
fn le32(b: &[u8], p: usize) -> Option<u32> {
    crate::binario::u32_em(b, p)
}
fn le64(b: &[u8], p: usize) -> Option<u64> {
    crate::binario::u64_em(b, p)
}

/// Zip aberto, com os nomes das entradas já lidos do diretório central.
pub(crate) struct ApkZip<R> {
    arquivo: ZipArchive<R>,
    pub nomes: Vec<String>,
}

impl<R: Read + Seek> ApkZip<R> {
    pub fn abrir(r: R) -> Result<Self, ErroApk> {
        let arquivo = ZipArchive::new(r)?;
        let n = u64::try_from(arquivo.len()).unwrap_or(u64::MAX);
        if n > LIMITE_ENTRADAS {
            return Err(ErroApk::EntradasDemais(n));
        }
        let nomes = arquivo
            .file_names_raw()
            .map(|b| String::from_utf8_lossy(b).into_owned())
            .collect();
        Ok(ApkZip { arquivo, nomes })
    }

    /// Lê a entrada `nome` inteira, recusando se passar de `limite` bytes descomprimidos
    /// (declarados ou reais). `Ok(None)` se a entrada não existe ou é pasta.
    pub fn ler(&mut self, nome: &str, limite: u64) -> Result<Option<Vec<u8>>, ErroApk> {
        let Some(indice) = self.arquivo.index_for_name(nome) else {
            return Ok(None);
        };
        let mut f = self.arquivo.by_index(indice)?;
        if f.is_dir() {
            return Ok(None);
        }
        let grande = || ErroApk::ArquivoGrande {
            nome: nome.to_string(),
            limite,
        };
        if f.size() > limite {
            return Err(grande());
        }
        let capacidade = usize::try_from(f.size().min(limite)).unwrap_or(0);
        let mut v = Vec::with_capacity(capacidade);
        // lê no máximo limite + 1: se vier esse byte a mais, o tamanho real passou do limite
        (&mut f)
            .take(limite.saturating_add(1))
            .read_to_end(&mut v)?;
        if u64::try_from(v.len()).unwrap_or(u64::MAX) > limite {
            return Err(grande());
        }
        Ok(Some(v))
    }
}

/// Caminho seguro para usar como entrada de ícone: sem `..`, `\`, `/` inicial, letra de
/// drive, NUL ou controle, e com tamanho razoável.
pub(crate) fn caminho_seguro(c: &str) -> bool {
    let b = c.as_bytes();
    !c.is_empty()
        && c.len() <= 1024
        && !c.contains("..")
        && !c.contains('\\')
        && !c.starts_with('/')
        && !(b.len() >= 2 && b[0].is_ascii_alphabetic() && b[1] == b':')
        && !c.chars().any(char::is_control)
}

#[cfg(test)]
mod testes {
    use super::*;
    use crate::fixtures::zip_de;
    use std::io::Cursor;

    #[test]
    fn caminhos() {
        assert!(caminho_seguro("res/mipmap-xxxhdpi-v4/ic_launcher.png"));
        for ruim in [
            "",
            "../x.png",
            "res/../../x",
            "res\\x.png",
            "/etc/passwd",
            "C:/x.png",
            "c:x",
            "res/\0.png",
        ] {
            assert!(!caminho_seguro(ruim), "{ruim:?}");
        }
    }

    #[test]
    fn acha_fim_e_le_com_limite() {
        let z = zip_de(&[("a".into(), vec![7u8; 100]), ("d/".into(), vec![])], true);
        let mut c = Cursor::new(z.as_slice());
        let fim = achar_fim(&mut c, z.len() as u64)
            .expect("io")
            .expect("eocd");
        assert_eq!(fim.entradas, 2);
        let mut apk = ApkZip::abrir(Cursor::new(z.as_slice())).expect("zip");
        assert_eq!(apk.ler("a", 100).expect("ok").map(|v| v.len()), Some(100));
        assert!(matches!(
            apk.ler("a", 99),
            Err(ErroApk::ArquivoGrande { .. })
        ));
        assert!(apk.ler("nada", 10).expect("ok").is_none());
    }

    #[test]
    fn sem_eocd() {
        let lixo = vec![0u8; 10];
        let mut c = Cursor::new(lixo.as_slice());
        assert_eq!(achar_fim(&mut c, 10).expect("io"), None);
    }
}
