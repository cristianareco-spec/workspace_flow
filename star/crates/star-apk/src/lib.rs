//! # star-apk — leitor de APK do APK Star
//!
//! Lê o manifesto (AXML), os recursos (`resources.arsc`), o ícone e as assinaturas de um APK,
//! tratando todo APK como dado hostil: limites de tamanho e de quantidade, todos os acessos
//! conferidos, erro vira `Err` e nunca pânico.
//!
//! ```no_run
//! let info = star_apk::ler_apk(std::path::Path::new("app.apk"))?;
//! println!("{} {}", info.pacote, info.versao_codigo);
//! # Ok::<(), star_apk::ErroApk>(())
//! ```

#![forbid(unsafe_code)]

mod arsc;
mod assinatura;
mod axml;
mod binario;
mod erro;
mod icone;
pub(crate) mod ids;
mod manifesto;
mod pool;
mod validacao;
mod valor;
mod zip_seguro;

#[cfg(any(test, feature = "fixtures"))]
pub mod fixtures;

use std::fs::File;
use std::io::{BufReader, Cursor, Read, Seek, SeekFrom};
use std::path::Path;

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

pub use erro::ErroApk;
pub use validacao::{LIMITE_NOME, nome_de_atividade_valido, nome_de_pacote_valido};

/// Orientação predominante das atividades.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Orientacao {
    Retrato,
    Paisagem,
}

/// Esquemas de assinatura presentes (só detecção, sem verificar criptografia).
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Assinaturas {
    /// `META-INF/*.RSA|DSA|EC`.
    pub v1: bool,
    /// Par `0x7109871a` no APK Signing Block.
    pub v2: bool,
    /// Par `0xf05368c0` (v3) ou `0x1b93ad61` (v3.1) no APK Signing Block.
    pub v3: bool,
}

/// Tipo do ícone.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum TipoIcone {
    Png,
    Webp,
    Adaptativo,
    Vetor,
    Outro,
}

/// Camada de um ícone adaptativo: caminho (com bytes, se PNG/WebP) ou cor `#AARRGGBB`.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct CamadaIcone {
    pub caminho: Option<String>,
    pub cor: Option<String>,
    pub bytes_base64: Option<String>,
}

/// Camadas de fundo e de frente de um ícone adaptativo.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct CamadasIcone {
    pub fundo: Option<CamadaIcone>,
    pub frente: Option<CamadaIcone>,
}

/// Ícone escolhido.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Icone {
    /// Caminho da entrada no zip.
    pub caminho: String,
    pub tipo: TipoIcone,
    /// Só para PNG e WebP.
    pub bytes_base64: Option<String>,
    /// Só para ícone adaptativo.
    pub camadas: Option<CamadasIcone>,
}

/// O que se sabe de um APK.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct ApkInfo {
    /// Sempre um nome de pacote válido.
    pub pacote: String,
    pub versao_nome: Option<String>,
    pub versao_codigo: u64,
    pub sdk_min: Option<u32>,
    pub sdk_alvo: Option<u32>,
    /// Rótulo resolvido (configuração padrão) ou nulo.
    pub rotulo: Option<String>,
    /// Atividade MAIN + LAUNCHER (aceita `activity-alias`), nome completo; nula se inválida.
    pub atividade_inicial: Option<String>,
    pub atividades: Vec<String>,
    pub permissoes: Vec<String>,
    /// Permissões que os serviços e receptores do app exigem de quem os chama (`android:permission`), sem repetir.
    /// `BIND_ACCESSIBILITY_SERVICE`, `BIND_NOTIFICATION_LISTENER_SERVICE`, `BIND_VPN_SERVICE` e
    /// `BIND_DEVICE_ADMIN` aparecem aqui, não em `permissoes`.
    #[serde(default)]
    pub vinculos: Vec<String>,
    /// O APK pede tantos acessos que `permissoes` ou `vinculos` não trazem todos.
    #[serde(default)]
    pub acessos_cortados: bool,
    pub orientacao: Option<Orientacao>,
    /// Pastas `lib/<abi>/`.
    pub abis: Vec<String>,
    pub depuravel: bool,
    pub assinaturas: Assinaturas,
    pub icone: Option<Icone>,
    pub tamanho_bytes: u64,
    /// SHA-256 do arquivo inteiro, em hexa minúsculo.
    pub sha256: String,
}

/// Lê um APK do disco.
pub fn ler_apk(caminho: &Path) -> Result<ApkInfo, ErroApk> {
    let mut arquivo = File::open(caminho)?;
    let mut hash = Sha256::new();
    let tamanho = std::io::copy(&mut arquivo, &mut hash)?;
    let sha256 = hexa(&hash.finalize());
    arquivo.seek(SeekFrom::Start(0))?;
    ler_de(BufReader::new(arquivo), tamanho, sha256)
}

/// Lê um APK já em memória.
pub fn ler_apk_bytes(bytes: &[u8]) -> Result<ApkInfo, ErroApk> {
    let sha256 = hexa(&Sha256::digest(bytes));
    let tamanho = u64::try_from(bytes.len()).unwrap_or(u64::MAX);
    ler_de(Cursor::new(bytes), tamanho, sha256)
}

fn hexa(b: &[u8]) -> String {
    use std::fmt::Write;
    b.iter()
        .fold(String::with_capacity(b.len() * 2), |mut s, x| {
            let _ = write!(s, "{x:02x}");
            s
        })
}

fn ler_de<R: Read + Seek>(mut r: R, tamanho: u64, sha256: String) -> Result<ApkInfo, ErroApk> {
    // antes de entregar ao crate zip: confere a quantidade declarada e o bloco de assinatura
    let fim = zip_seguro::achar_fim(&mut r, tamanho)?;
    let mut assinaturas = Assinaturas::default();
    if let Some(fim) = fim {
        if fim.entradas > zip_seguro::LIMITE_ENTRADAS {
            return Err(ErroApk::EntradasDemais(fim.entradas));
        }
        if let Some(cd) = fim.inicio_diretorio {
            let ids = assinatura::ids_do_bloco(&mut r, cd)?;
            assinaturas.v2 = ids.contains(&assinatura::ID_V2);
            assinaturas.v3 = ids
                .iter()
                .any(|&i| i == assinatura::ID_V3 || i == assinatura::ID_V31);
        }
    }
    r.seek(SeekFrom::Start(0))?;
    let mut zip = zip_seguro::ApkZip::abrir(r)?;
    assinaturas.v1 = assinatura::tem_v1(&zip.nomes);
    let abis = abis(&zip.nomes);

    let manifesto = zip
        .ler("AndroidManifest.xml", zip_seguro::LIMITE_MANIFESTO)?
        .ok_or(ErroApk::SemManifesto)?;
    // resources.arsc grande demais é erro; ilegível só desliga a resolução de recursos
    let arsc = match zip.ler("resources.arsc", zip_seguro::LIMITE_ARSC) {
        Ok(a) => a,
        Err(e @ ErroApk::ArquivoGrande { .. }) => return Err(e),
        Err(_) => None,
    };
    let doc = axml::ler_axml(&manifesto).map_err(|e| ErroApk::ManifestoInvalido(e.0.into()))?;
    let tabela = arsc.as_deref().and_then(|b| arsc::Tabela::ler(b).ok());
    let m = manifesto::extrair(&doc, tabela.as_ref())?;
    let icone = icone::escolher(&mut zip, m.icone.as_ref(), tabela.as_ref());

    Ok(ApkInfo {
        pacote: m.pacote,
        versao_nome: m.versao_nome,
        versao_codigo: m.versao_codigo,
        sdk_min: m.sdk_min,
        sdk_alvo: m.sdk_alvo,
        rotulo: m.rotulo,
        atividade_inicial: m.atividade_inicial,
        atividades: m.atividades,
        permissoes: m.permissoes,
        vinculos: m.vinculos,
        acessos_cortados: m.acessos_cortados,
        orientacao: m.orientacao,
        abis,
        depuravel: m.depuravel,
        assinaturas,
        icone,
        tamanho_bytes: tamanho,
        sha256,
    })
}

/// ABIs das pastas `lib/<abi>/<arquivo>`, ordenadas e sem repetição.
fn abis(nomes: &[String]) -> Vec<String> {
    let mut v: Vec<String> = nomes
        .iter()
        .filter_map(|n| {
            let (abi, resto) = n.strip_prefix("lib/")?.split_once('/')?;
            let ok = !abi.is_empty()
                && abi.len() <= 64
                && !resto.is_empty()
                && abi
                    .bytes()
                    .all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-');
            ok.then(|| abi.to_string())
        })
        .collect();
    v.sort();
    v.dedup();
    v
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn abis_das_pastas() {
        let n: Vec<String> = [
            "lib/arm64-v8a/a.so",
            "lib/x86/b.so",
            "lib/arm64-v8a/c.so",
            "lib/vazio/",
            "lib/../x",
            "lib/a b/x.so",
            "res/lib/x86/a.so",
        ]
        .iter()
        .map(|s| s.to_string())
        .collect();
        assert_eq!(abis(&n), vec!["arm64-v8a".to_string(), "x86".to_string()]);
    }

    #[test]
    fn hexa_minusculo() {
        assert_eq!(hexa(&[0x00, 0xab, 0xff]), "00abff");
    }
}
