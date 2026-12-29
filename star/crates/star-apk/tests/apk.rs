//! Casos normais: cada campo do `ApkInfo` a partir de APKs montados pelas fixtures.

use star_apk::fixtures::arsc::{
    ConfigArsc, DENSIDADE_QUALQUER, EscritorArsc, ModoEntradas, ValorArsc,
};
use star_apk::fixtures::{ApkFalso, COR_FUNDO_ADAPTATIVO, ID_V31, png_minimo};
use star_apk::{ApkInfo, Assinaturas, ErroApk, Orientacao, TipoIcone, ler_apk, ler_apk_bytes};

fn ler(apk: &ApkFalso) -> ApkInfo {
    ler_apk_bytes(&apk.montar()).expect("apk válido")
}

fn completo() -> ApkFalso {
    ApkFalso::novo("com.exemplo.app")
        .rotulo_texto("Olá")
        .versao(3, "1.2")
        .sdk(24, 34)
        .atividade_inicial(".Principal")
        .atividade("com.exemplo.app.Outra", None)
        .atividade("Terceira", Some(0))
        .permissao("android.permission.INTERNET")
        .permissao("android.permission.CAMERA")
        .permissao("android.permission.INTERNET")
        .icone_png(160)
        .icone_png(480)
        .abi("arm64-v8a")
        .abi("x86_64")
        .assinatura_v1()
        .assinatura_v2()
        .depuravel(true)
        .orientacao(1)
}

#[test]
fn todos_os_campos() {
    let bytes = completo().montar();
    let info = ler_apk_bytes(&bytes).expect("apk");
    assert_eq!(info.pacote, "com.exemplo.app");
    assert_eq!(info.rotulo.as_deref(), Some("Olá"));
    assert_eq!(info.versao_codigo, 3);
    assert_eq!(info.versao_nome.as_deref(), Some("1.2"));
    assert_eq!(info.sdk_min, Some(24));
    assert_eq!(info.sdk_alvo, Some(34));
    assert_eq!(
        info.atividade_inicial.as_deref(),
        Some("com.exemplo.app.Principal")
    );
    assert_eq!(
        info.atividades,
        vec![
            "com.exemplo.app.Principal".to_string(),
            "com.exemplo.app.Outra".to_string(),
            "com.exemplo.app.Terceira".to_string(),
        ]
    );
    assert_eq!(
        info.permissoes,
        vec![
            "android.permission.INTERNET".to_string(),
            "android.permission.CAMERA".to_string()
        ]
    );
    // inicial retrato (peso 4) contra uma paisagem
    assert_eq!(info.orientacao, Some(Orientacao::Retrato));
    assert_eq!(
        info.abis,
        vec!["arm64-v8a".to_string(), "x86_64".to_string()]
    );
    assert!(info.depuravel);
    assert_eq!(
        info.assinaturas,
        Assinaturas {
            v1: true,
            v2: true,
            v3: false
        }
    );
    let icone = info.icone.expect("ícone");
    assert_eq!(icone.caminho, "res/mipmap-xxhdpi-v4/ic_launcher.png");
    assert_eq!(icone.tipo, TipoIcone::Png);
    assert!(
        icone
            .bytes_base64
            .as_deref()
            .is_some_and(|b| b.starts_with("iVBORw0KGgo"))
    );
    assert_eq!(info.tamanho_bytes, bytes.len() as u64);
    assert_eq!(info.sha256.len(), 64);
    assert!(
        info.sha256
            .bytes()
            .all(|b| b.is_ascii_hexdigit() && !b.is_ascii_uppercase())
    );
}

#[test]
fn sha256_conhecido_e_arquivo_em_disco() {
    let bytes = completo().montar();
    let dir = std::env::temp_dir().join(format!("star-apk-teste-{}", std::process::id()));
    std::fs::create_dir_all(&dir).expect("pasta temporária");
    let caminho = dir.join("app.apk");
    completo().gravar(&caminho).expect("gravar");
    let do_disco = ler_apk(&caminho).expect("ler do disco");
    let da_memoria = ler_apk_bytes(&bytes).expect("ler da memória");
    assert_eq!(do_disco, da_memoria);
    let _ = std::fs::remove_dir_all(&dir);
    // vetor de teste do SHA-256 não vale para zip; confere contra o próprio sha2
    use sha2::Digest;
    let esperado: String = sha2::Sha256::digest(&bytes)
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect();
    assert_eq!(da_memoria.sha256, esperado);
    assert!(matches!(
        ler_apk(&dir.join("nao-existe.apk")),
        Err(ErroApk::Io(_))
    ));
}

#[test]
fn serde_ida_e_volta_com_nomes_em_portugues() {
    let info = ler(&completo().icone_adaptativo());
    let json = serde_json::to_value(&info).expect("json");
    for campo in [
        "pacote",
        "versao_nome",
        "versao_codigo",
        "sdk_min",
        "sdk_alvo",
        "rotulo",
        "atividade_inicial",
        "atividades",
        "permissoes",
        "orientacao",
        "abis",
        "depuravel",
        "assinaturas",
        "icone",
        "tamanho_bytes",
        "sha256",
    ] {
        assert!(json.get(campo).is_some(), "falta {campo}");
    }
    assert_eq!(json["orientacao"], "retrato");
    assert_eq!(json["assinaturas"]["v2"], true);
    assert_eq!(json["icone"]["tipo"], "png");
    let volta: ApkInfo = serde_json::from_value(json).expect("de volta");
    assert_eq!(volta, info);
}

#[test]
fn minimo_tem_nulos() {
    let info = ler(&ApkFalso::novo("a.b"));
    assert_eq!(info.pacote, "a.b");
    assert_eq!(info.rotulo, None);
    assert_eq!(info.versao_nome, None);
    assert_eq!(info.versao_codigo, 0);
    assert_eq!(info.sdk_min, None);
    assert_eq!(info.atividade_inicial, None);
    assert!(info.atividades.is_empty());
    assert_eq!(info.orientacao, None);
    assert!(!info.depuravel);
    assert_eq!(info.icone, None);
    assert_eq!(info.assinaturas, Assinaturas::default());
    assert_eq!(
        serde_json::to_value(&info).expect("json")["rotulo"],
        serde_json::Value::Null
    );
}

#[test]
fn rotulo_por_recurso_com_idiomas() {
    for utf8 in [false, true] {
        for modo in [
            ModoEntradas::Normal,
            ModoEntradas::Offset16,
            ModoEntradas::Esparsa,
        ] {
            for compactas in [false, true] {
                let apk = ApkFalso::novo("com.exemplo.app")
                    .rotulo_recurso(
                        "Meu App",
                        &[
                            ("en", "My App"),
                            ("pt-rBR", "Meu App BR"),
                            ("de", "Meine App"),
                        ],
                    )
                    .arsc_utf8(utf8)
                    .modo_entradas(modo)
                    .entradas_compactas(compactas);
                let info = ler(&apk);
                assert_eq!(
                    info.rotulo.as_deref(),
                    Some("Meu App"),
                    "{utf8} {modo:?} {compactas}"
                );
            }
        }
    }
}

#[test]
fn rotulo_com_configuracoes_de_idioma_e_densidade() {
    // padrão aparece depois de configurações de densidade e idioma: ainda assim é o escolhido
    let mut e = EscritorArsc::novo("com.exemplo.app").utf8(false);
    let id = e.adicionar(
        "string",
        "app_name",
        ConfigArsc::padrao().densidade(480),
        ValorArsc::Texto("xxhdpi".into()),
    );
    e.adicionar(
        "string",
        "app_name",
        ConfigArsc::padrao().idioma("fr").pais("CA"),
        ValorArsc::Texto("Mon app".into()),
    );
    e.adicionar(
        "string",
        "app_name",
        ConfigArsc::padrao().densidade(DENSIDADE_QUALQUER),
        ValorArsc::Texto("any".into()),
    );
    e.adicionar(
        "string",
        "app_name",
        ConfigArsc::padrao(),
        ValorArsc::Texto("Padrão".into()),
    );
    let info = ler(&ApkFalso::novo("com.exemplo.app")
        .rotulo_referencia(id)
        .arsc_bruto(e.montar()));
    assert_eq!(info.rotulo.as_deref(), Some("Padrão"));

    // sem padrão: prefere inglês sem país
    let mut e = EscritorArsc::novo("com.exemplo.app");
    let id = e.adicionar(
        "string",
        "app_name",
        ConfigArsc::padrao().idioma("ja"),
        ValorArsc::Texto("アプリ".into()),
    );
    e.adicionar(
        "string",
        "app_name",
        ConfigArsc::padrao().idioma("en").pais("GB"),
        ValorArsc::Texto("App GB".into()),
    );
    e.adicionar(
        "string",
        "app_name",
        ConfigArsc::padrao().idioma("en"),
        ValorArsc::Texto("App".into()),
    );
    let info = ler(&ApkFalso::novo("com.exemplo.app")
        .rotulo_referencia(id)
        .arsc_bruto(e.montar()));
    assert_eq!(info.rotulo.as_deref(), Some("App"));
}

#[test]
fn rotulo_em_cadeia_ate_seis_saltos() {
    assert_eq!(
        ler(&ApkFalso::novo("a.b").rotulo_em_cadeia(6, "Fim"))
            .rotulo
            .as_deref(),
        Some("Fim")
    );
    assert_eq!(
        ler(&ApkFalso::novo("a.b").rotulo_em_cadeia(7, "Fim")).rotulo,
        None
    );
}

#[test]
fn rotulo_referencia_sem_arsc_e_nulo() {
    let info = ler(&ApkFalso::novo("a.b").rotulo_referencia(0x7f01_0000));
    assert_eq!(info.rotulo, None);
    // arsc corrompido também só desliga a resolução
    let info = ler(&ApkFalso::novo("a.b")
        .rotulo_referencia(0x7f01_0000)
        .arsc_bruto(vec![1, 2, 3]));
    assert_eq!(info.rotulo, None);
}

#[test]
fn icone_adaptativo_sozinho() {
    let info = ler(&ApkFalso::novo("com.exemplo.app").icone_adaptativo());
    let icone = info.icone.expect("ícone");
    assert_eq!(icone.tipo, TipoIcone::Adaptativo);
    assert_eq!(icone.caminho, "res/mipmap-anydpi-v26/ic_launcher.xml");
    assert_eq!(icone.bytes_base64, None);
    let camadas = icone.camadas.expect("camadas");
    let fundo = camadas.fundo.expect("fundo");
    assert_eq!(fundo.cor, Some(format!("#{COR_FUNDO_ADAPTATIVO:08X}")));
    assert_eq!(fundo.caminho, None);
    let frente = camadas.frente.expect("frente");
    assert_eq!(
        frente.caminho.as_deref(),
        Some("res/mipmap-xxxhdpi-v4/ic_launcher_foreground.png")
    );
    assert!(frente.bytes_base64.is_some());
    assert_eq!(frente.cor, None);
}

#[test]
fn png_tem_preferencia_sobre_anydpi() {
    let info = ler(&ApkFalso::novo("com.exemplo.app")
        .icone_png(240)
        .icone_adaptativo());
    let icone = info.icone.expect("ícone");
    assert_eq!(icone.tipo, TipoIcone::Png);
    assert_eq!(icone.caminho, "res/mipmap-hdpi-v4/ic_launcher.png");
}

#[test]
fn icone_vetor_e_webp() {
    let info = ler(&ApkFalso::novo("a.b").icone_vetor());
    let icone = info.icone.expect("ícone");
    assert_eq!(icone.tipo, TipoIcone::Vetor);
    assert_eq!(icone.caminho, "res/drawable/ic_vetor.xml");
    assert_eq!(icone.bytes_base64, None);

    let info = ler(&ApkFalso::novo("a.b").icone_webp());
    let icone = info.icone.expect("ícone");
    assert_eq!(icone.tipo, TipoIcone::Webp);
    assert!(icone.bytes_base64.is_some());
}

#[test]
fn icone_com_caminho_perigoso_e_ignorado() {
    for caminho in ["../fora.png", "/abs.png", "C:/x.png", "res\\x.png"] {
        let mut e = EscritorArsc::novo("a.b");
        let id = e.adicionar(
            "mipmap",
            "ic",
            ConfigArsc::padrao(),
            ValorArsc::Texto(caminho.into()),
        );
        let apk = ApkFalso::novo("a.b")
            .arsc_bruto(e.montar())
            .arquivo(caminho, png_minimo(1, 1));
        // o ícone aponta para o id via manifesto montado à mão
        let manifesto = star_apk::fixtures::axml::escrever_axml(
            &star_apk::fixtures::axml::ElementoAxml::novo("manifest")
                .attr(
                    "package",
                    star_apk::fixtures::axml::ValorAxml::Texto("a.b".into()),
                )
                .filho(
                    star_apk::fixtures::axml::ElementoAxml::novo("application").attr_android(
                        "icon",
                        0x0101_0002,
                        star_apk::fixtures::axml::ValorAxml::Referencia(id),
                    ),
                ),
            star_apk::fixtures::axml::OpcoesAxml::default(),
        );
        let info = ler(&apk.manifesto_bruto(manifesto));
        assert_eq!(info.icone, None, "{caminho}");
    }
}

#[test]
fn icone_que_nao_e_imagem_vira_outro() {
    let mut e = EscritorArsc::novo("a.b");
    let id = e.adicionar(
        "mipmap",
        "ic",
        ConfigArsc::padrao(),
        ValorArsc::Texto("res/ic.gif".into()),
    );
    let apk = ApkFalso::novo("a.b")
        .arsc_bruto(e.montar())
        .arquivo("res/ic.gif", b"GIF89a".to_vec())
        .manifesto_bruto(manifesto_com_icone("a.b", id));
    let icone = ler(&apk).icone.expect("ícone");
    assert_eq!(icone.tipo, TipoIcone::Outro);
    assert_eq!(icone.bytes_base64, None);
}

fn manifesto_com_icone(pacote: &str, id: u32) -> Vec<u8> {
    use star_apk::fixtures::axml::{ElementoAxml, OpcoesAxml, ValorAxml, escrever_axml};
    escrever_axml(
        &ElementoAxml::novo("manifest")
            .attr("package", ValorAxml::Texto(pacote.into()))
            .filho(ElementoAxml::novo("application").attr_android(
                "icon",
                0x0101_0002,
                ValorAxml::Referencia(id),
            )),
        OpcoesAxml::default(),
    )
}

#[test]
fn alias_de_launcher() {
    let info = ler(&ApkFalso::novo("com.exemplo.app")
        .atividade(".Real", Some(7))
        .atividade(".Outra", Some(0))
        .atividade(".Mais", Some(11))
        .alias_inicial(".Apelido", ".Real"));
    assert_eq!(
        info.atividade_inicial.as_deref(),
        Some("com.exemplo.app.Real")
    );
    // o alvo do alias pesa 4x: 4 retrato contra 2 paisagem
    assert_eq!(info.orientacao, Some(Orientacao::Retrato));
    // alias não entra na lista de atividades
    assert!(!info.atividades.iter().any(|a| a.ends_with("Apelido")));
}

#[test]
fn pacote_invalido_e_recusado() {
    for pacote in [
        "semponto",
        "com.ex;rm -rf",
        "1com.ex",
        "com..ex",
        "com.ex app",
    ] {
        match ler_apk_bytes(&ApkFalso::novo(pacote).montar()) {
            Err(ErroApk::PacoteInvalido(m)) => assert!(!m.contains('\n')),
            outro => panic!("{pacote}: esperava PacoteInvalido, veio {outro:?}"),
        }
    }
    let longo = format!("a.{}", "b".repeat(300));
    assert!(matches!(
        ler_apk_bytes(&ApkFalso::novo(&longo).montar()),
        Err(ErroApk::PacoteInvalido(_))
    ));
    let msg = ler_apk_bytes(&ApkFalso::novo("x").montar())
        .expect_err("inválido")
        .to_string();
    assert!(msg.contains("pacote"), "{msg}");
}

#[test]
fn atividade_invalida_vira_nula() {
    for nome in [".Prin cipal", "com.ex.A;ls", ".A`x`", ".A|b", "com.ex.$A"] {
        let info = ler(&ApkFalso::novo("com.exemplo.app").atividade_inicial(nome));
        assert_eq!(info.atividade_inicial, None, "{nome}");
        assert!(info.atividades.is_empty(), "{nome}");
    }
    let info = ler(&ApkFalso::novo("com.exemplo.app").atividade_inicial(".Externa$Interna"));
    assert_eq!(
        info.atividade_inicial.as_deref(),
        Some("com.exemplo.app.Externa$Interna")
    );
    // alias com alvo inválido também
    let info = ler(&ApkFalso::novo("com.exemplo.app").alias_inicial(".Ap", ".Al vo"));
    assert_eq!(info.atividade_inicial, None);
}

#[test]
fn orientacoes() {
    let o = |v: i32| ler(&ApkFalso::novo("a.b").atividade_inicial(".P").orientacao(v)).orientacao;
    for v in [1, 7, 9, 12] {
        assert_eq!(o(v), Some(Orientacao::Retrato), "{v}");
    }
    for v in [0, 6, 8, 11] {
        assert_eq!(o(v), Some(Orientacao::Paisagem), "{v}");
    }
    for v in [-1, 2, 3, 4, 5, 10, 13, 14] {
        assert_eq!(o(v), None, "{v}");
    }
    // empate: inicial retrato (4) contra quatro paisagens (4)
    let info = ler(&ApkFalso::novo("a.b")
        .atividade_inicial(".P")
        .orientacao(1)
        .atividade(".A", Some(0))
        .atividade(".B", Some(6))
        .atividade(".C", Some(8))
        .atividade(".D", Some(11)));
    assert_eq!(info.orientacao, None);
}

#[test]
fn atividade_repetida_conta_uma_vez_na_orientacao() {
    // inicial retrato (4) contra uma paisagem declarada cinco vezes: conta 1, dá retrato
    let mut apk = ApkFalso::novo("a.b")
        .atividade_inicial(".Principal")
        .orientacao(1);
    for _ in 0..5 {
        apk = apk.atividade(".Outra", Some(0));
    }
    let info = ler(&apk);
    assert_eq!(info.atividades.len(), 2);
    assert_eq!(info.orientacao, Some(Orientacao::Retrato));
    // inicial declarada duas vezes pesa 4, não 8: perde para cinco paisagens distintas
    let mut apk = ApkFalso::novo("a.b")
        .atividade_inicial(".Principal")
        .orientacao(1)
        .atividade(".Principal", Some(1));
    for i in 0..5 {
        apk = apk.atividade(&format!(".P{i}"), Some(0));
    }
    let info = ler(&apk);
    assert_eq!(info.atividades.len(), 6);
    assert_eq!(info.orientacao, Some(Orientacao::Paisagem));
}

#[test]
fn assinaturas_v3_e_v31() {
    let info = ler(&ApkFalso::novo("a.b").assinatura_v3());
    assert_eq!(
        info.assinaturas,
        Assinaturas {
            v1: false,
            v2: false,
            v3: true
        }
    );
    let info = ler(&ApkFalso::novo("a.b").par_no_bloco(ID_V31));
    assert!(info.assinaturas.v3);
    let info = ler(&ApkFalso::novo("a.b")
        .assinatura_v2()
        .assinatura_v3()
        .assinatura_v1());
    assert_eq!(
        info.assinaturas,
        Assinaturas {
            v1: true,
            v2: true,
            v3: true
        }
    );
    // id desconhecido não conta
    let info = ler(&ApkFalso::novo("a.b").par_no_bloco(0x4242_4242));
    assert_eq!(info.assinaturas, Assinaturas::default());
}

#[test]
fn manifesto_sem_resource_map_e_utf8() {
    let apk = completo().sem_mapa_de_recursos().manifesto_utf8(true);
    let info = ler(&apk);
    assert_eq!(info.pacote, "com.exemplo.app");
    assert_eq!(info.versao_codigo, 3);
    assert_eq!(info.sdk_alvo, Some(34));
    assert_eq!(info.rotulo.as_deref(), Some("Olá"));
    assert_eq!(
        info.atividade_inicial.as_deref(),
        Some("com.exemplo.app.Principal")
    );
    assert!(info.depuravel);
}

#[test]
fn sem_compressao_tambem_le() {
    let info = ler(&completo().comprimir(false));
    assert_eq!(info.pacote, "com.exemplo.app");
}

#[test]
fn erros_basicos() {
    assert!(matches!(
        ler_apk_bytes(b"isso nao e zip"),
        Err(ErroApk::ZipInvalido(_))
    ));
    assert!(matches!(ler_apk_bytes(&[]), Err(ErroApk::ZipInvalido(_))));
    let sem = star_apk::fixtures::zip_de(&[("classes.dex".into(), vec![0])], true);
    assert!(matches!(ler_apk_bytes(&sem), Err(ErroApk::SemManifesto)));
    let texto = ApkFalso::novo("a.b")
        .manifesto_bruto(b"<manifest package=\"a.b\"/>".to_vec())
        .montar();
    assert!(matches!(
        ler_apk_bytes(&texto),
        Err(ErroApk::ManifestoInvalido(_))
    ));
    for e in [
        ErroApk::SemManifesto,
        ErroApk::EntradasDemais(70_000),
        ErroApk::ArquivoGrande {
            nome: "x".into(),
            limite: 1,
        },
        ErroApk::SemPacote,
    ] {
        assert!(!e.to_string().is_empty());
    }
}

#[test]
fn servicos_que_controlam_o_aparelho_aparecem_nos_vinculos() {
    let acessibilidade = "android.permission.BIND_ACCESSIBILITY_SERVICE";
    let admin = "android.permission.BIND_DEVICE_ADMIN";
    let info = ler(&ApkFalso::novo("com.exemplo.lanterna")
        .permissao("android.permission.INTERNET")
        .servico(".Um", Some(acessibilidade))
        .servico(".Dois", Some(acessibilidade))
        .servico(".Comum", None)
        .servico(".Ruim", Some("a b"))
        .receptor(".Admin", Some(admin)));
    assert_eq!(info.permissoes, ["android.permission.INTERNET"]);
    assert_eq!(info.vinculos, [acessibilidade, admin]);
    assert!(!info.acessos_cortados);
}

#[test]
fn permissao_da_aplicacao_vale_para_o_servico_sem_a_sua() {
    let vpn = "android.permission.BIND_VPN_SERVICE";
    let apk = ApkFalso::novo("com.exemplo.vpn").permissao_da_aplicacao(vpn);
    assert!(ler(&apk).vinculos.is_empty());
    assert_eq!(ler(&apk.servico(".S", None)).vinculos, [vpn]);
}

#[test]
fn acessos_demais_sao_avisados() {
    let mut apk = ApkFalso::novo("com.exemplo.muitos");
    for i in 0..10_000 {
        apk = apk.permissao(&format!("a.b.P{i}"));
    }
    // repetida não conta como cortada
    let cheio = ler(&apk.clone().permissao("a.b.P1"));
    assert_eq!(
        (cheio.permissoes.len(), cheio.acessos_cortados),
        (10_000, false)
    );
    let info = ler(&apk.permissao("android.permission.READ_SMS"));
    assert_eq!(
        (info.permissoes.len(), info.acessos_cortados),
        (10_000, true)
    );
}
