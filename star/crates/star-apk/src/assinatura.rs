//! Detecção de esquemas de assinatura: v1 (arquivos em `META-INF/`) e v2/v3 (APK Signing
//! Block logo antes do diretório central). Só detecta; não verifica criptografia.

use std::io::{Read, Seek, SeekFrom};

use crate::binario::{u32_em, u64_em};
use crate::erro::ErroApk;

pub(crate) const MAGICA_BLOCO: &[u8; 16] = b"APK Sig Block 42";
pub(crate) const ID_V2: u32 = 0x7109_871a;
pub(crate) const ID_V3: u32 = 0xf053_68c0;
pub(crate) const ID_V31: u32 = 0x1b93_ad61;
/// Maior bloco de assinatura que o leitor aceita ler.
pub(crate) const LIMITE_BLOCO: u64 = 16 << 20;
/// Máximo de pares lidos no bloco.
const LIMITE_PARES: usize = 4096;

/// v1: `META-INF/<nome>.RSA|DSA|EC` direto na pasta (sem subpastas).
pub(crate) fn tem_v1<'a>(nomes: impl IntoIterator<Item = &'a String>) -> bool {
    nomes.into_iter().any(|n| {
        let Some(resto) = n.strip_prefix("META-INF/") else {
            return false;
        };
        if resto.contains('/') {
            return false;
        }
        let Some((base, ext)) = resto.rsplit_once('.') else {
            return false;
        };
        !base.is_empty()
            && ["RSA", "DSA", "EC"]
                .iter()
                .any(|e| ext.eq_ignore_ascii_case(e))
    })
}

/// Ids dos pares do APK Signing Block que termina em `inicio_diretorio`. Vazio se não houver
/// bloco válido.
pub(crate) fn ids_do_bloco<R: Read + Seek>(
    r: &mut R,
    inicio_diretorio: u64,
) -> Result<Vec<u32>, ErroApk> {
    let Some(pos_rodape) = inicio_diretorio.checked_sub(24) else {
        return Ok(Vec::new());
    };
    r.seek(SeekFrom::Start(pos_rodape))?;
    let mut rodape = [0u8; 24];
    if r.read_exact(&mut rodape).is_err() || &rodape[8..24] != MAGICA_BLOCO {
        return Ok(Vec::new());
    }
    let Some(tamanho) = u64_em(&rodape, 0) else {
        return Ok(Vec::new());
    };
    // tamanho conta pares + u64 + mágica; o primeiro u64 fica antes
    if !(24..=LIMITE_BLOCO).contains(&tamanho) {
        return Ok(Vec::new());
    }
    let Some(inicio) = inicio_diretorio
        .checked_sub(tamanho)
        .and_then(|p| p.checked_sub(8))
    else {
        return Ok(Vec::new());
    };
    r.seek(SeekFrom::Start(inicio))?;
    let total = tamanho + 8;
    let mut bloco = Vec::with_capacity(usize::try_from(total).unwrap_or(0));
    r.by_ref().take(total).read_to_end(&mut bloco)?;
    if u64::try_from(bloco.len()).ok() != Some(total) || u64_em(&bloco, 0) != Some(tamanho) {
        return Ok(Vec::new());
    }
    Ok(ler_pares(&bloco))
}

/// Pares `u64 len | u32 id | valor` entre o primeiro u64 e o rodapé de 24 bytes.
fn ler_pares(bloco: &[u8]) -> Vec<u32> {
    let fim = bloco.len().saturating_sub(24);
    let mut pos = 8usize;
    let mut ids = Vec::new();
    while pos < fim && ids.len() < LIMITE_PARES {
        let Some(len) = u64_em(bloco, pos).and_then(|l| usize::try_from(l).ok()) else {
            break;
        };
        let Some(prox) = pos.checked_add(8).and_then(|p| p.checked_add(len)) else {
            break;
        };
        if len < 4 || prox > fim {
            break;
        }
        if let Some(id) = u32_em(bloco, pos + 8) {
            ids.push(id);
        }
        pos = prox;
    }
    ids
}

#[cfg(test)]
mod testes {
    use super::*;
    use crate::fixtures::{bloco_assinatura, inserir_bloco_assinatura, zip_de};
    use std::io::Cursor;

    #[test]
    fn v1_por_nome() {
        let n = |v: &[&str]| v.iter().map(|s| s.to_string()).collect::<Vec<_>>();
        assert!(tem_v1(&n(&["META-INF/CERT.RSA"])));
        assert!(tem_v1(&n(&["META-INF/x.dsa"])));
        assert!(tem_v1(&n(&["META-INF/KEY.EC"])));
        assert!(!tem_v1(&n(&["META-INF/MANIFEST.MF", "META-INF/CERT.SF"])));
        assert!(!tem_v1(&n(&[
            "META-INF/sub/CERT.RSA",
            "res/CERT.RSA",
            "META-INF/.RSA"
        ])));
    }

    #[test]
    fn bloco_antes_do_diretorio() {
        let z = zip_de(&[("a".into(), vec![1, 2, 3])], false);
        let z = inserir_bloco_assinatura(z, &bloco_assinatura(&[ID_V2, 0x4272_6577, ID_V31]));
        let mut c = Cursor::new(z.as_slice());
        let fim = crate::zip_seguro::achar_fim(&mut c, z.len() as u64)
            .expect("io")
            .expect("eocd");
        let ids = ids_do_bloco(&mut c, fim.inicio_diretorio.expect("cd")).expect("io");
        assert_eq!(ids, vec![ID_V2, 0x4272_6577, ID_V31]);
    }

    #[test]
    fn bloco_hostil_nao_quebra() {
        let mut b = bloco_assinatura(&[ID_V2]);
        // par com tamanho absurdo
        b[8..16].copy_from_slice(&u64::MAX.to_le_bytes());
        assert!(ler_pares(&b).is_empty());
        let mut b = bloco_assinatura(&[ID_V2]);
        b[8..16].copy_from_slice(&2u64.to_le_bytes());
        assert!(ler_pares(&b).is_empty());
        for n in 0..b.len() {
            let _ = ler_pares(&b[..n]);
        }
        // tamanho do bloco mentiroso
        let z = zip_de(&[("a".into(), vec![1])], false);
        let mut bloco = bloco_assinatura(&[ID_V2]);
        let n = bloco.len();
        bloco[n - 24..n - 16].copy_from_slice(&(1u64 << 40).to_le_bytes());
        let z = inserir_bloco_assinatura(z, &bloco);
        let mut c = Cursor::new(z.as_slice());
        let fim = crate::zip_seguro::achar_fim(&mut c, z.len() as u64)
            .expect("io")
            .expect("eocd");
        assert!(
            ids_do_bloco(&mut c, fim.inicio_diretorio.expect("cd"))
                .expect("io")
                .is_empty()
        );
    }
}
