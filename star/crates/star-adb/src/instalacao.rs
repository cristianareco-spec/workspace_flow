//! Tradução das falhas de instalação e desinstalação do Android para frases curtas.

use crate::erro::limpar_texto;

const PREFIXOS: [&str; 3] = ["INSTALL_PARSE_FAILED_", "INSTALL_FAILED_", "DELETE_FAILED_"];
const MAX_CODIGO: usize = 80;

/// Acha o primeiro código de falha (`INSTALL_FAILED_*`, `INSTALL_PARSE_FAILED_*`,
/// `DELETE_FAILED_*`) no texto devolvido pelo aparelho.
pub fn codigo_erro_instalacao(texto: &str) -> Option<String> {
    let mut melhor: Option<usize> = None;
    for prefixo in PREFIXOS {
        if let Some(i) = texto.find(prefixo) {
            melhor = Some(melhor.map_or(i, |m| m.min(i)));
        }
    }
    let inicio = melhor?;
    let resto = texto.get(inicio..)?;
    let codigo: String = resto
        .chars()
        .take_while(|c| c.is_ascii_uppercase() || c.is_ascii_digit() || *c == '_')
        .take(MAX_CODIGO)
        .collect();
    let codigo = codigo.trim_end_matches('_').to_string();
    // Só o prefixo, sem nome de falha, não conta.
    if PREFIXOS.iter().any(|p| p.trim_end_matches('_') == codigo) {
        return None;
    }
    Some(codigo)
}

fn frase_do_codigo(codigo: &str) -> Option<&'static str> {
    Some(match codigo {
        "INSTALL_FAILED_ALREADY_EXISTS" => "o app já está instalado.",
        "INSTALL_FAILED_INVALID_APK" => "o aparelho achou o APK inválido.",
        "INSTALL_FAILED_INVALID_URI" => "o aparelho não achou o arquivo do APK.",
        "INSTALL_FAILED_INSUFFICIENT_STORAGE" => "falta espaço no aparelho para instalar o app.",
        "INSTALL_FAILED_DUPLICATE_PACKAGE" => "já existe outro app com o mesmo pacote.",
        "INSTALL_FAILED_NO_SHARED_USER" => "o app pede um usuário compartilhado que não existe.",
        "INSTALL_FAILED_UPDATE_INCOMPATIBLE" => {
            "já existe uma versão do app com outra assinatura. Desinstale a antiga e tente de novo."
        }
        "INSTALL_FAILED_SHARED_USER_INCOMPATIBLE" => {
            "o app pede um usuário compartilhado com outra assinatura."
        }
        "INSTALL_FAILED_MISSING_SHARED_LIBRARY" => {
            "o app precisa de uma biblioteca que o aparelho não tem."
        }
        "INSTALL_FAILED_REPLACE_COULDNT_DELETE" => {
            "o aparelho não conseguiu apagar a versão antiga do app."
        }
        "INSTALL_FAILED_DEXOPT" => "o aparelho não conseguiu preparar o código do app.",
        "INSTALL_FAILED_OLDER_SDK" => "o Android do aparelho é antigo demais para este app.",
        "INSTALL_FAILED_NEWER_SDK" => "o Android do aparelho é novo demais para este app.",
        "INSTALL_FAILED_CONFLICTING_PROVIDER" => {
            "outro app instalado já usa o mesmo provedor de conteúdo."
        }
        "INSTALL_FAILED_TEST_ONLY" => "o app está marcado só para testes e o aparelho recusou.",
        "INSTALL_FAILED_CPU_ABI_INCOMPATIBLE" | "INSTALL_FAILED_NO_MATCHING_ABIS" => {
            "o app não tem código para o processador deste aparelho."
        }
        "INSTALL_FAILED_MISSING_FEATURE" => "o aparelho não tem um recurso que o app exige.",
        "INSTALL_FAILED_CONTAINER_ERROR" | "INSTALL_FAILED_MEDIA_UNAVAILABLE" => {
            "o aparelho não conseguiu gravar o app no armazenamento."
        }
        "INSTALL_FAILED_INVALID_INSTALL_LOCATION" => "o local de instalação pedido não vale.",
        "INSTALL_FAILED_VERIFICATION_TIMEOUT" => "a verificação do app no aparelho demorou demais.",
        "INSTALL_FAILED_VERIFICATION_FAILURE" => "a verificação do app no aparelho falhou.",
        "INSTALL_FAILED_PACKAGE_CHANGED" => "o app mudou durante a instalação.",
        "INSTALL_FAILED_UID_CHANGED" => {
            "restos de uma instalação antiga atrapalham. Desinstale o app e tente de novo."
        }
        "INSTALL_FAILED_VERSION_DOWNGRADE" => "o aparelho já tem uma versão mais nova do app.",
        "INSTALL_FAILED_PERMISSION_MODEL_DOWNGRADE" => {
            "a versão instalada usa um modelo de permissões mais novo. Desinstale-a primeiro."
        }
        "INSTALL_FAILED_DUPLICATE_PERMISSION" => {
            "outro app já define uma permissão com o mesmo nome."
        }
        "INSTALL_FAILED_USER_RESTRICTED" => {
            "o aparelho bloqueou a instalação pelo USB. Confira as opções do desenvolvedor."
        }
        "INSTALL_FAILED_ABORTED" => "a instalação foi cancelada no aparelho.",
        "INSTALL_FAILED_INTERNAL_ERROR" => "o aparelho teve um erro interno ao instalar.",
        "INSTALL_FAILED_SESSION_INVALID" => "a sessão de instalação no aparelho deixou de valer.",
        "INSTALL_FAILED_DEPRECATED_SDK_VERSION" => {
            "o app foi feito para um Android antigo demais e o aparelho recusa."
        }
        "INSTALL_FAILED_INSTANT_APP_INVALID" => "o app instantâneo é inválido.",
        "INSTALL_FAILED_BAD_DEX_METADATA" | "INSTALL_FAILED_BAD_SIGNATURE" => {
            "a assinatura ou os metadados do APK estão errados."
        }
        "INSTALL_FAILED_WRONG_INSTALLED_VERSION" => "a versão instalada não é a esperada.",
        "INSTALL_FAILED_MULTIPACKAGE_INCONSISTENCY" => "as partes do app não combinam entre si.",
        "INSTALL_FAILED_OTHER_STAGED_SESSION_IN_PROGRESS" => {
            "já há outra instalação em andamento no aparelho."
        }
        "INSTALL_PARSE_FAILED_NOT_APK" => "o arquivo não é um APK.",
        "INSTALL_PARSE_FAILED_BAD_MANIFEST"
        | "INSTALL_PARSE_FAILED_MANIFEST_MALFORMED"
        | "INSTALL_PARSE_FAILED_MANIFEST_EMPTY" => "o manifesto do APK está com defeito.",
        "INSTALL_PARSE_FAILED_UNEXPECTED_EXCEPTION" => "o aparelho não conseguiu ler o APK.",
        "INSTALL_PARSE_FAILED_NO_CERTIFICATES" => "o APK não está assinado.",
        "INSTALL_PARSE_FAILED_INCONSISTENT_CERTIFICATES" => {
            "as assinaturas do APK não batem entre si."
        }
        "INSTALL_PARSE_FAILED_CERTIFICATE_ENCODING" => "a assinatura do APK está corrompida.",
        "INSTALL_PARSE_FAILED_BAD_PACKAGE_NAME" => "o nome de pacote do APK é inválido.",
        "INSTALL_PARSE_FAILED_BAD_SHARED_USER_ID" => "o usuário compartilhado do APK é inválido.",
        "INSTALL_PARSE_FAILED_SKIPPED" => "o aparelho pulou a leitura do APK.",
        "DELETE_FAILED_INTERNAL_ERROR" => {
            "o aparelho não conseguiu desinstalar o app. Ele está instalado?"
        }
        "DELETE_FAILED_DEVICE_POLICY_MANAGER" => {
            "o app administra o aparelho e não pode ser desinstalado assim."
        }
        "DELETE_FAILED_USER_RESTRICTED" => "o aparelho proíbe desinstalar apps.",
        "DELETE_FAILED_OWNER_BLOCKED" => "o dono do aparelho bloqueou a desinstalação.",
        "DELETE_FAILED_ABORTED" => "a desinstalação foi cancelada no aparelho.",
        "DELETE_FAILED_USED_SHARED_LIBRARY" => "outro app usa este como biblioteca.",
        _ => return None,
    })
}

/// Traduz a resposta de falha de `cmd package install` (ou `pm uninstall`)
/// para uma frase curta em português. Sem código conhecido, diz que o aparelho
/// recusou e mostra o começo da resposta (limpo e curto).
pub fn traduzir_erro_instalacao(texto: &str) -> String {
    match codigo_erro_instalacao(texto) {
        Some(codigo) => match frase_do_codigo(&codigo) {
            Some(frase) => frase.to_string(),
            None if codigo.starts_with("DELETE_FAILED_") => {
                format!("o aparelho recusou a desinstalação ({codigo}).")
            }
            None => format!("o aparelho recusou a instalação ({codigo})."),
        },
        None => {
            let resumo = limpar_texto(texto, 200);
            if resumo.is_empty() {
                "o aparelho recusou a instalação sem dizer o motivo.".to_string()
            } else {
                format!("o aparelho recusou a instalação: {resumo}")
            }
        }
    }
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn codigos_reais() {
        let t = "Failure [INSTALL_FAILED_UPDATE_INCOMPATIBLE: Existing package com.x \
                 signatures do not match newer version; ignoring!]\n";
        assert_eq!(
            codigo_erro_instalacao(t).as_deref(),
            Some("INSTALL_FAILED_UPDATE_INCOMPATIBLE")
        );
        assert!(traduzir_erro_instalacao(t).contains("outra assinatura"));

        let t = "Failure [INSTALL_FAILED_OLDER_SDK: Failed parse during installPackageLI: \
                 /data/app/vmdl1.tmp/base.apk (at Binary XML file line #7): Requires newer sdk version #34 (current version is #30)]";
        assert_eq!(
            traduzir_erro_instalacao(t),
            "o Android do aparelho é antigo demais para este app."
        );

        let t = "Failure [INSTALL_PARSE_FAILED_NO_CERTIFICATES: Failed collecting certificates]";
        assert_eq!(traduzir_erro_instalacao(t), "o APK não está assinado.");

        assert_eq!(
            traduzir_erro_instalacao(
                "Failure [INSTALL_FAILED_NO_MATCHING_ABIS: Failed to extract native libraries, res=-113]"
            ),
            "o app não tem código para o processador deste aparelho."
        );
        assert_eq!(
            traduzir_erro_instalacao("Failure [INSTALL_FAILED_VERSION_DOWNGRADE]"),
            "o aparelho já tem uma versão mais nova do app."
        );
        assert_eq!(
            traduzir_erro_instalacao("Failure [INSTALL_FAILED_INSUFFICIENT_STORAGE]"),
            "falta espaço no aparelho para instalar o app."
        );
        assert!(
            traduzir_erro_instalacao(
                "Failure [INSTALL_FAILED_USER_RESTRICTED: Install canceled by user]"
            )
            .contains("bloqueou")
        );
        assert!(
            traduzir_erro_instalacao("Failure [DELETE_FAILED_INTERNAL_ERROR]")
                .contains("desinstalar")
        );
    }

    #[test]
    fn codigo_desconhecido_e_sem_codigo() {
        assert_eq!(
            traduzir_erro_instalacao("Failure [INSTALL_FAILED_COISA_NOVA_42]"),
            "o aparelho recusou a instalação (INSTALL_FAILED_COISA_NOVA_42)."
        );
        assert_eq!(
            traduzir_erro_instalacao("Failure [DELETE_FAILED_COISA]"),
            "o aparelho recusou a desinstalação (DELETE_FAILED_COISA)."
        );
        assert_eq!(
            traduzir_erro_instalacao("cmd: Can't find service: package\n"),
            "o aparelho recusou a instalação: cmd: Can't find service: package"
        );
        assert_eq!(
            traduzir_erro_instalacao(""),
            "o aparelho recusou a instalação sem dizer o motivo."
        );
        assert_eq!(codigo_erro_instalacao("INSTALL_FAILED_"), None);
        assert_eq!(
            codigo_erro_instalacao("xINSTALL_FAILED_A"),
            Some("INSTALL_FAILED_A".into())
        );
        let enorme = format!("INSTALL_FAILED_{}", "A".repeat(10_000));
        assert_eq!(codigo_erro_instalacao(&enorme).unwrap().len(), MAX_CODIGO);
        let hostil = format!("\u{1b}[2J{}", "x".repeat(10_000));
        assert!(traduzir_erro_instalacao(&hostil).chars().count() < 260);
    }

    #[test]
    fn primeiro_codigo_vence() {
        assert_eq!(
            codigo_erro_instalacao("INSTALL_FAILED_ABORTED depois INSTALL_PARSE_FAILED_NOT_APK")
                .as_deref(),
            Some("INSTALL_FAILED_ABORTED")
        );
    }
}
