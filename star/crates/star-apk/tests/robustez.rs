//! Robustez: bytes aleatórios, cortes em todo ponto, zip bomba e entradas demais.

use proptest::prelude::*;
use star_apk::fixtures::arsc::ModoEntradas;
use star_apk::fixtures::{ApkFalso, alterar_tamanho_declarado, zip_de};
use star_apk::{ErroApk, ler_apk_bytes};

fn apk_pequeno() -> Vec<u8> {
    ApkFalso::novo("com.exemplo.app")
        .rotulo_recurso("App", &[("en", "App")])
        .versao(1, "1")
        .sdk(21, 34)
        .atividade_inicial(".P")
        .icone_adaptativo()
        .abi("x86")
        .assinatura_v1()
        .assinatura_v2()
        .comprimir(false)
        .montar()
}

#[test]
fn todo_corte_do_apk_nao_entra_em_panico() {
    let b = apk_pequeno();
    assert!(ler_apk_bytes(&b).is_ok());
    for n in 0..b.len() {
        let _ = ler_apk_bytes(&b[..n]);
    }
}

#[test]
fn todo_corte_do_manifesto_e_do_arsc_dentro_de_zip_valido() {
    let base = ApkFalso::novo("com.exemplo.app")
        .rotulo_recurso("App", &[("pt", "Aplicativo")])
        .atividade_inicial(".P")
        .icone_png(480)
        .entradas_compactas(true)
        .modo_entradas(ModoEntradas::Esparsa);
    let entradas = base.entradas();
    let manifesto = entradas
        .iter()
        .find(|(n, _)| n == "AndroidManifest.xml")
        .expect("manifesto")
        .1
        .clone();
    let arsc = entradas
        .iter()
        .find(|(n, _)| n == "resources.arsc")
        .expect("arsc")
        .1
        .clone();
    for n in 0..manifesto.len() {
        let _ = ler_apk_bytes(
            &base
                .clone()
                .manifesto_bruto(manifesto[..n].to_vec())
                .comprimir(false)
                .montar(),
        );
    }
    for n in 0..arsc.len() {
        let r = ler_apk_bytes(
            &base
                .clone()
                .arsc_bruto(arsc[..n].to_vec())
                .comprimir(false)
                .montar(),
        );
        // arsc cortado nunca derruba a leitura: só tira rótulo/ícone
        assert!(r.is_ok(), "corte {n}: {r:?}");
    }
}

#[test]
fn zip_bomba_no_manifesto_e_recusada() {
    // 33 MiB de zeros comprimem para poucos KiB
    let gigante = vec![0u8; (32 << 20) + 1024];
    let b = ApkFalso::novo("a.b").manifesto_bruto(gigante).montar();
    assert!(
        b.len() < 1 << 20,
        "o zip deveria ser pequeno ({} bytes)",
        b.len()
    );
    match ler_apk_bytes(&b) {
        Err(ErroApk::ArquivoGrande { nome, limite }) => {
            assert_eq!(nome, "AndroidManifest.xml");
            assert_eq!(limite, 32 << 20);
        }
        outro => panic!("esperava ArquivoGrande, veio {outro:?}"),
    }
}

#[test]
fn zip_bomba_no_arsc_e_recusada() {
    let b = ApkFalso::novo("a.b")
        .arsc_bruto(vec![0u8; (32 << 20) + 1])
        .montar();
    assert!(matches!(
        ler_apk_bytes(&b),
        Err(ErroApk::ArquivoGrande { .. })
    ));
}

#[test]
fn tamanho_declarado_gigante_e_recusado() {
    let mut b = ApkFalso::novo("a.b").montar();
    assert!(alterar_tamanho_declarado(
        &mut b,
        "AndroidManifest.xml",
        u32::MAX - 1
    ));
    assert!(matches!(
        ler_apk_bytes(&b),
        Err(ErroApk::ArquivoGrande { .. })
    ));
}

#[test]
fn tamanho_declarado_mentiroso_nao_passa_do_limite() {
    // declara 100 bytes, mas descomprime 33 MiB: o leitor não pode acreditar no declarado
    let mut b = ApkFalso::novo("a.b")
        .manifesto_bruto(vec![0u8; (32 << 20) + 1024])
        .montar();
    assert!(alterar_tamanho_declarado(
        &mut b,
        "AndroidManifest.xml",
        100
    ));
    assert!(ler_apk_bytes(&b).is_err());
}

#[test]
fn icone_gigante_e_ignorado() {
    let mut apk = ApkFalso::novo("a.b").icone_png(160);
    // troca o PNG por 9 MiB (comprimido): ícone acima de 8 MiB vira nulo, sem erro
    apk = apk.arquivo("x", vec![]);
    let mut entradas = apk.entradas();
    for (n, b) in &mut entradas {
        if n.ends_with("ic_launcher.png") {
            let mut grande = star_apk::fixtures::png_minimo(1, 1);
            grande.resize(9 << 20, 0);
            *b = grande;
        }
    }
    let info = ler_apk_bytes(&zip_de(&entradas, true)).expect("apk");
    assert_eq!(info.icone, None);
}

/// Acrescenta registro e localizador zip64 declarando `total` entradas.
fn com_zip64_declarando(mut zip: Vec<u8>, total: u64) -> Vec<u8> {
    let eocd = (0..=zip.len() - 22)
        .rev()
        .find(|&i| zip[i..i + 4] == [0x50, 0x4b, 0x05, 0x06])
        .expect("eocd");
    let cd = u64::from(u32::from_le_bytes(
        zip[eocd + 16..eocd + 20].try_into().expect("4"),
    ));
    let tam_cd = u64::from(u32::from_le_bytes(
        zip[eocd + 12..eocd + 16].try_into().expect("4"),
    ));
    let pos64 = eocd as u64;
    let mut reg = Vec::new();
    reg.extend_from_slice(&[0x50, 0x4b, 0x06, 0x06]);
    reg.extend_from_slice(&44u64.to_le_bytes());
    reg.extend_from_slice(&45u16.to_le_bytes());
    reg.extend_from_slice(&45u16.to_le_bytes());
    reg.extend_from_slice(&0u32.to_le_bytes());
    reg.extend_from_slice(&0u32.to_le_bytes());
    reg.extend_from_slice(&total.to_le_bytes());
    reg.extend_from_slice(&total.to_le_bytes());
    reg.extend_from_slice(&tam_cd.to_le_bytes());
    reg.extend_from_slice(&cd.to_le_bytes());
    let mut loc = Vec::new();
    loc.extend_from_slice(&[0x50, 0x4b, 0x06, 0x07]);
    loc.extend_from_slice(&0u32.to_le_bytes());
    loc.extend_from_slice(&pos64.to_le_bytes());
    loc.extend_from_slice(&1u32.to_le_bytes());
    let mut fim = zip.split_off(eocd);
    fim[8..10].copy_from_slice(&u16::MAX.to_le_bytes());
    fim[10..12].copy_from_slice(&u16::MAX.to_le_bytes());
    zip.extend_from_slice(&reg);
    zip.extend_from_slice(&loc);
    zip.extend_from_slice(&fim);
    zip
}

#[test]
fn entradas_demais_declaradas_sao_recusadas() {
    let z = com_zip64_declarando(ApkFalso::novo("a.b").montar(), 1_000_000_000);
    match ler_apk_bytes(&z) {
        Err(ErroApk::EntradasDemais(n)) => assert_eq!(n, 1_000_000_000),
        outro => panic!("esperava EntradasDemais, veio {outro:?}"),
    }
}

#[test]
fn entradas_demais_de_verdade_sao_recusadas() {
    let mut entradas: Vec<(String, Vec<u8>)> = ApkFalso::novo("a.b").entradas();
    for i in 0..65_537 {
        entradas.push((format!("x/{i}"), Vec::new()));
    }
    let z = zip_de(&entradas, false);
    assert!(matches!(ler_apk_bytes(&z), Err(ErroApk::EntradasDemais(_))));
}

#[test]
fn limite_exato_de_entradas_passa() {
    let mut entradas: Vec<(String, Vec<u8>)> = ApkFalso::novo("a.b").entradas();
    let faltam = 65_536 - entradas.len();
    for i in 0..faltam {
        entradas.push((format!("x/{i}"), Vec::new()));
    }
    let z = zip_de(&entradas, false);
    assert!(ler_apk_bytes(&z).is_ok());
}

proptest! {
    #![proptest_config(ProptestConfig::with_cases(256))]

    #[test]
    fn bytes_aleatorios_nao_entram_em_panico(b in proptest::collection::vec(any::<u8>(), 0..4096)) {
        let _ = ler_apk_bytes(&b);
    }

    #[test]
    fn bytes_aleatorios_com_cara_de_zip(mut b in proptest::collection::vec(any::<u8>(), 22..4096)) {
        // força um EOCD no fim para chegar mais fundo no leitor de zip
        let n = b.len();
        b[n - 22..n - 18].copy_from_slice(&[0x50, 0x4b, 0x05, 0x06]);
        b[n - 2..].copy_from_slice(&[0, 0]);
        let _ = ler_apk_bytes(&b);
    }

    #[test]
    fn mutacoes_do_apk_nao_entram_em_panico(
        trocas in proptest::collection::vec((any::<usize>(), any::<u8>()), 1..24)
    ) {
        let mut b = apk_pequeno();
        for (i, v) in trocas {
            let n = b.len();
            b[i % n] = v;
        }
        let _ = ler_apk_bytes(&b);
    }

    #[test]
    fn manifesto_aleatorio_em_zip_valido(m in proptest::collection::vec(any::<u8>(), 0..2048)) {
        let b = ApkFalso::novo("a.b").manifesto_bruto(m).comprimir(false).montar();
        let _ = ler_apk_bytes(&b);
    }

    #[test]
    fn mutacoes_do_manifesto_e_arsc_em_zip_valido(
        trocas in proptest::collection::vec((any::<usize>(), any::<u8>()), 1..16),
        no_arsc in any::<bool>(),
    ) {
        let base = ApkFalso::novo("com.exemplo.app")
            .rotulo_recurso("App", &[("en", "App")])
            .atividade_inicial(".P")
            .icone_adaptativo()
            .entradas_compactas(true)
            .modo_entradas(ModoEntradas::Offset16);
        let entradas = base.entradas();
        let nome = if no_arsc { "resources.arsc" } else { "AndroidManifest.xml" };
        let mut alvo = entradas.iter().find(|(n, _)| n == nome).expect("entrada").1.clone();
        for (i, v) in trocas {
            let n = alvo.len();
            alvo[i % n] = v;
        }
        let apk = if no_arsc { base.arsc_bruto(alvo) } else { base.manifesto_bruto(alvo) };
        let _ = ler_apk_bytes(&apk.comprimir(false).montar());
    }

    #[test]
    fn nomes_aleatorios_nunca_validam_caracteres_perigosos(s in ".{0,40}") {
        let perigoso = s.chars().any(|c| matches!(c, ' ' | '"' | '\'' | ';' | '|' | '&' | '`' | '\n' | '/' | '\\'));
        if perigoso {
            prop_assert!(!star_apk::nome_de_pacote_valido(&s));
            prop_assert!(!star_apk::nome_de_atividade_valido(&s));
        }
    }
}

#[test]
fn muitas_atividades_sao_limitadas_e_rapidas() {
    let mut apk = ApkFalso::novo("com.exemplo.app").atividade_inicial(".P");
    for i in 0..12_000 {
        apk = apk.atividade(&format!(".A{i}"), Some(0));
    }
    let inicio = std::time::Instant::now();
    let info = ler_apk_bytes(&apk.montar()).expect("apk");
    assert!(inicio.elapsed() < std::time::Duration::from_secs(20));
    assert_eq!(info.atividades.len(), 10_000);
    assert_eq!(info.atividade_inicial.as_deref(), Some("com.exemplo.app.P"));
    assert_eq!(info.orientacao, Some(star_apk::Orientacao::Paisagem));
}

/// arsc com `chunks` chunks de tipo para 0x7f/1, cada um com uma entrada compacta
/// que aponta para o próprio id 0x7f010000 (cenário de custo quadrático da revisão).
fn arsc_auto_referente(chunks: usize) -> Vec<u8> {
    let mut chunk = Vec::new();
    chunk.extend_from_slice(&0x0201u16.to_le_bytes());
    chunk.extend_from_slice(&24u16.to_le_bytes());
    chunk.extend_from_slice(&36u32.to_le_bytes());
    chunk.extend_from_slice(&[1, 0, 0, 0]);
    chunk.extend_from_slice(&1u32.to_le_bytes()); // contagem
    chunk.extend_from_slice(&28u32.to_le_bytes()); // início das entradas
    chunk.extend_from_slice(&4u32.to_le_bytes()); // tamanho da config
    chunk.extend_from_slice(&0u32.to_le_bytes()); // offset 0
    chunk.extend_from_slice(&0u16.to_le_bytes());
    chunk.extend_from_slice(&(0x0008u16 | (0x01 << 8)).to_le_bytes());
    chunk.extend_from_slice(&0x7f01_0000u32.to_le_bytes());
    let mut pacote = vec![0u8; 288];
    pacote[0..2].copy_from_slice(&0x0200u16.to_le_bytes());
    pacote[2..4].copy_from_slice(&288u16.to_le_bytes());
    pacote[8..12].copy_from_slice(&0x7fu32.to_le_bytes());
    for _ in 0..chunks {
        pacote.extend_from_slice(&chunk);
    }
    let n = u32::try_from(pacote.len()).expect("n");
    pacote[4..8].copy_from_slice(&n.to_le_bytes());
    let mut t = vec![0u8; 12];
    t[0..2].copy_from_slice(&2u16.to_le_bytes());
    t[2..4].copy_from_slice(&12u16.to_le_bytes());
    t[8..12].copy_from_slice(&1u32.to_le_bytes());
    t.extend(pacote);
    let n = u32::try_from(t.len()).expect("n");
    t[4..8].copy_from_slice(&n.to_le_bytes());
    t
}

#[test]
fn referencias_repetidas_contra_arsc_com_muitas_configuracoes_sao_rapidas() {
    use star_apk::fixtures::axml::{ElementoAxml, OpcoesAxml, ValorAxml, escrever_axml};
    let mut app = ElementoAxml::novo("application");
    for _ in 0..5_000 {
        app = app.filho(ElementoAxml::novo("activity").attr_android(
            "name",
            0x0101_0003,
            ValorAxml::Referencia(0x7f01_0000),
        ));
    }
    let raiz = ElementoAxml::novo("manifest")
        .attr("package", ValorAxml::Texto("com.a.b".into()))
        .filho(app);
    let manifesto = escrever_axml(
        &raiz,
        OpcoesAxml {
            utf8: false,
            mapa_recursos: true,
        },
    );
    let zip = zip_de(
        &[
            ("AndroidManifest.xml".into(), manifesto),
            ("resources.arsc".into(), arsc_auto_referente(200_000)),
        ],
        true,
    );
    let inicio = std::time::Instant::now();
    let info = ler_apk_bytes(&zip).expect("apk");
    // antes: custo atividades × chunks (minutos); agora o cache e o corte por tipo seguram
    assert!(
        inicio.elapsed() < std::time::Duration::from_secs(10),
        "levou {:?}",
        inicio.elapsed()
    );
    assert!(info.atividades.is_empty());
}
