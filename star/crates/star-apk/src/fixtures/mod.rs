//! APKs sintéticos para testes (feature `fixtures`).
//!
//! Nada aqui lê dado de fora: tudo é montado em memória. Uso típico:
//!
//! ```
//! use star_apk::fixtures::ApkFalso;
//! let bytes = ApkFalso::novo("com.exemplo.app")
//!     .rotulo_texto("Olá")
//!     .versao(3, "1.2")
//!     .sdk(24, 34)
//!     .atividade_inicial(".Principal")
//!     .permissao("android.permission.INTERNET")
//!     .icone_png(480)
//!     .abi("arm64-v8a")
//!     .assinatura_v2()
//!     .montar();
//! let info = star_apk::ler_apk_bytes(&bytes).unwrap();
//! assert_eq!(info.pacote, "com.exemplo.app");
//! ```

pub mod arsc;
pub mod axml;

use std::io::{Cursor, Write};
use std::path::Path;

use zip::CompressionMethod;
use zip::write::SimpleFileOptions;

use crate::ids;
use arsc::{ConfigArsc, DENSIDADE_QUALQUER, EscritorArsc, ModoEntradas, ValorArsc};
use axml::{ElementoAxml, OpcoesAxml, ValorAxml, escrever_axml};

/// Id do bloco de assinatura v2.
pub const ID_V2: u32 = 0x7109_871a;
/// Id do bloco de assinatura v3.
pub const ID_V3: u32 = 0xf053_68c0;
/// Id do bloco de assinatura v3.1.
pub const ID_V31: u32 = 0x1b93_ad61;
/// Cor de fundo usada pelo ícone adaptativo das fixtures.
pub const COR_FUNDO_ADAPTATIVO: u32 = 0xFF3D_DC84;

#[derive(Clone, Debug)]
enum Rotulo {
    Texto(String),
    Recurso {
        padrao: String,
        traducoes: Vec<(String, String)>,
    },
    Cadeia {
        saltos: usize,
        texto: String,
    },
    Referencia(u32),
}

struct Recursos {
    arsc: Option<Vec<u8>>,
    rotulo: Option<u32>,
    icone: Option<u32>,
    adaptativo: Option<(u32, u32)>,
}

#[derive(Clone, Debug)]
struct AtividadeFalsa {
    nome: String,
    orientacao: Option<i32>,
    inicial: bool,
}

/// Construtor de APK sintético.
#[derive(Clone, Debug)]
pub struct ApkFalso {
    pacote: String,
    rotulo: Option<Rotulo>,
    versao: Option<(u32, String)>,
    sdk: Option<(u32, u32)>,
    atividades: Vec<AtividadeFalsa>,
    aliases: Vec<(String, String)>,
    permissoes: Vec<String>,
    componentes: Vec<(&'static str, String, Option<String>)>,
    permissao_app: Option<String>,
    icones_png: Vec<u16>,
    icone_webp: bool,
    icone_adaptativo: bool,
    icone_vetor: bool,
    abis: Vec<String>,
    v1: bool,
    blocos: Vec<u32>,
    depuravel: Option<bool>,
    orientacao_inicial: Option<i32>,
    manifesto_utf8: bool,
    arsc_utf8: bool,
    mapa_recursos: bool,
    modo_entradas: ModoEntradas,
    compactas: bool,
    comprimir: bool,
    extras: Vec<(String, Vec<u8>)>,
    manifesto_bruto: Option<Vec<u8>>,
    arsc_bruto: Option<Vec<u8>>,
}

impl ApkFalso {
    /// APK mínimo com o pacote dado (o pacote não é validado: testes usam nomes inválidos).
    pub fn novo(pacote: &str) -> Self {
        ApkFalso {
            pacote: pacote.to_string(),
            rotulo: None,
            versao: None,
            sdk: None,
            atividades: Vec::new(),
            aliases: Vec::new(),
            permissoes: Vec::new(),
            componentes: Vec::new(),
            permissao_app: None,
            icones_png: Vec::new(),
            icone_webp: false,
            icone_adaptativo: false,
            icone_vetor: false,
            abis: Vec::new(),
            v1: false,
            blocos: Vec::new(),
            depuravel: None,
            orientacao_inicial: None,
            manifesto_utf8: false,
            arsc_utf8: true,
            mapa_recursos: true,
            modo_entradas: ModoEntradas::Normal,
            compactas: false,
            comprimir: true,
            extras: Vec::new(),
            manifesto_bruto: None,
            arsc_bruto: None,
        }
    }

    /// Rótulo literal no manifesto.
    pub fn rotulo_texto(mut self, texto: &str) -> Self {
        self.rotulo = Some(Rotulo::Texto(texto.to_string()));
        self
    }

    /// Rótulo `@string/app_name` com valor padrão e traduções `(idioma[-rPAÍS], texto)`,
    /// ex.: `&[("en", "Hello"), ("pt-rBR", "Oi")]`.
    pub fn rotulo_recurso(mut self, padrao: &str, traducoes: &[(&str, &str)]) -> Self {
        self.rotulo = Some(Rotulo::Recurso {
            padrao: padrao.to_string(),
            traducoes: traducoes
                .iter()
                .map(|(i, t)| (i.to_string(), t.to_string()))
                .collect(),
        });
        self
    }

    /// Rótulo que passa por `saltos` referências até chegar ao texto.
    pub fn rotulo_em_cadeia(mut self, saltos: usize, texto: &str) -> Self {
        self.rotulo = Some(Rotulo::Cadeia {
            saltos: saltos.max(1),
            texto: texto.to_string(),
        });
        self
    }

    /// Rótulo como referência crua (para usar com [`ApkFalso::arsc_bruto`]).
    pub fn rotulo_referencia(mut self, id: u32) -> Self {
        self.rotulo = Some(Rotulo::Referencia(id));
        self
    }

    pub fn versao(mut self, codigo: u32, nome: &str) -> Self {
        self.versao = Some((codigo, nome.to_string()));
        self
    }

    pub fn sdk(mut self, min: u32, alvo: u32) -> Self {
        self.sdk = Some((min, alvo));
        self
    }

    /// Atividade com filtro MAIN + LAUNCHER.
    pub fn atividade_inicial(mut self, nome: &str) -> Self {
        self.atividades.push(AtividadeFalsa {
            nome: nome.to_string(),
            orientacao: None,
            inicial: true,
        });
        self
    }

    /// Atividade comum, com orientação opcional (valor do enum do Android).
    pub fn atividade(mut self, nome: &str, orientacao: Option<i32>) -> Self {
        self.atividades.push(AtividadeFalsa {
            nome: nome.to_string(),
            orientacao,
            inicial: false,
        });
        self
    }

    /// `activity-alias` com filtro de launcher apontando para `alvo`.
    pub fn alias_inicial(mut self, alias: &str, alvo: &str) -> Self {
        self.aliases.push((alias.to_string(), alvo.to_string()));
        self
    }

    /// Orientação (`screenOrientation`) da atividade inicial.
    pub fn orientacao(mut self, valor: i32) -> Self {
        self.orientacao_inicial = Some(valor);
        self
    }

    pub fn permissao(mut self, nome: &str) -> Self {
        self.permissoes.push(nome.to_string());
        self
    }

    /// `<service>` com o `android:permission` dado.
    pub fn servico(mut self, nome: &str, permissao: Option<&str>) -> Self {
        self.componentes
            .push(("service", nome.to_string(), permissao.map(str::to_string)));
        self
    }

    /// `<receiver>` com o `android:permission` dado.
    pub fn receptor(mut self, nome: &str, permissao: Option<&str>) -> Self {
        self.componentes
            .push(("receiver", nome.to_string(), permissao.map(str::to_string)));
        self
    }

    /// `android:permission` do `<application>`, que vale para os componentes sem o seu.
    pub fn permissao_da_aplicacao(mut self, nome: &str) -> Self {
        self.permissao_app = Some(nome.to_string());
        self
    }

    /// Ícone PNG `@mipmap/ic_launcher` na densidade dada (pode chamar várias vezes).
    pub fn icone_png(mut self, densidade: u16) -> Self {
        self.icones_png.push(densidade);
        self
    }

    /// Ícone WebP `@mipmap/ic_launcher` em xxxhdpi.
    pub fn icone_webp(mut self) -> Self {
        self.icone_webp = true;
        self
    }

    /// Ícone adaptativo `@mipmap/ic_launcher` em `anydpi-v26`: fundo `@color/…`
    /// ([`COR_FUNDO_ADAPTATIVO`]) e frente `@mipmap/ic_launcher_foreground` (PNG).
    pub fn icone_adaptativo(mut self) -> Self {
        self.icone_adaptativo = true;
        self
    }

    /// Ícone vetorial `@drawable/ic_vetor` (substitui o mipmap como ícone do app).
    pub fn icone_vetor(mut self) -> Self {
        self.icone_vetor = true;
        self
    }

    /// Biblioteca nativa `lib/<abi>/x.so`.
    pub fn abi(mut self, abi: &str) -> Self {
        self.abis.push(abi.to_string());
        self
    }

    /// Arquivos `META-INF/CERT.SF` e `META-INF/CERT.RSA` falsos.
    pub fn assinatura_v1(mut self) -> Self {
        self.v1 = true;
        self
    }

    /// Bloco de assinatura falso com o id v2.
    pub fn assinatura_v2(mut self) -> Self {
        self.blocos.push(ID_V2);
        self
    }

    /// Bloco de assinatura falso com o id v3.
    pub fn assinatura_v3(mut self) -> Self {
        self.blocos.push(ID_V3);
        self
    }

    /// Par com id arbitrário no bloco de assinatura.
    pub fn par_no_bloco(mut self, id: u32) -> Self {
        self.blocos.push(id);
        self
    }

    pub fn depuravel(mut self, sim: bool) -> Self {
        self.depuravel = Some(sim);
        self
    }

    /// String pool do manifesto em UTF-8 (padrão: UTF-16, como o aapt2).
    pub fn manifesto_utf8(mut self, sim: bool) -> Self {
        self.manifesto_utf8 = sim;
        self
    }

    /// String pool global do ARSC em UTF-8 (padrão) ou UTF-16.
    pub fn arsc_utf8(mut self, sim: bool) -> Self {
        self.arsc_utf8 = sim;
        self
    }

    /// Manifesto sem resource map (atributos resolvidos só pelo nome).
    pub fn sem_mapa_de_recursos(mut self) -> Self {
        self.mapa_recursos = false;
        self
    }

    pub fn modo_entradas(mut self, modo: ModoEntradas) -> Self {
        self.modo_entradas = modo;
        self
    }

    pub fn entradas_compactas(mut self, sim: bool) -> Self {
        self.compactas = sim;
        self
    }

    /// Comprime as entradas com deflate (padrão) ou guarda sem compressão.
    pub fn comprimir(mut self, sim: bool) -> Self {
        self.comprimir = sim;
        self
    }

    /// Entrada extra qualquer no zip.
    pub fn arquivo(mut self, nome: &str, bytes: Vec<u8>) -> Self {
        self.extras.push((nome.to_string(), bytes));
        self
    }

    /// Troca o `AndroidManifest.xml` por bytes crus.
    pub fn manifesto_bruto(mut self, bytes: Vec<u8>) -> Self {
        self.manifesto_bruto = Some(bytes);
        self
    }

    /// Troca o `resources.arsc` por bytes crus.
    pub fn arsc_bruto(mut self, bytes: Vec<u8>) -> Self {
        self.arsc_bruto = Some(bytes);
        self
    }

    /// Recursos (ARSC) e os ids do rótulo, do ícone e das camadas do ícone adaptativo.
    fn recursos(&self) -> Recursos {
        let mut e = EscritorArsc::novo(&self.pacote)
            .utf8(self.arsc_utf8)
            .modo_entradas(self.modo_entradas)
            .entradas_compactas(self.compactas);
        let mut usado = false;
        let mut rotulo = None;
        match &self.rotulo {
            Some(Rotulo::Recurso { padrao, traducoes }) => {
                usado = true;
                let id = e.adicionar(
                    "string",
                    "app_name",
                    ConfigArsc::padrao(),
                    ValorArsc::Texto(padrao.clone()),
                );
                for (qual, texto) in traducoes {
                    let mut partes = qual.split("-r");
                    let mut cfg = ConfigArsc::padrao().idioma(partes.next().unwrap_or(""));
                    if let Some(p) = partes.next() {
                        cfg = cfg.pais(p);
                    }
                    e.adicionar("string", "app_name", cfg, ValorArsc::Texto(texto.clone()));
                }
                rotulo = Some(id);
            }
            Some(Rotulo::Cadeia { saltos, texto }) => {
                usado = true;
                let ids: Vec<u32> = (0..*saltos)
                    .map(|k| e.id("string", &format!("rotulo_{k}")))
                    .collect();
                for k in 0..ids.len() {
                    let valor = match ids.get(k + 1) {
                        Some(prox) => ValorArsc::Referencia(*prox),
                        None => ValorArsc::Texto(texto.clone()),
                    };
                    e.adicionar(
                        "string",
                        &format!("rotulo_{k}"),
                        ConfigArsc::padrao(),
                        valor,
                    );
                }
                rotulo = ids.first().copied();
            }
            _ => {}
        }
        let mut icone = None;
        let mut adaptativo = None;
        for &d in &self.icones_png {
            usado = true;
            let caminho = format!("res/mipmap-{}-v4/ic_launcher.png", qualificador(d));
            icone = Some(e.adicionar(
                "mipmap",
                "ic_launcher",
                ConfigArsc::padrao().densidade(d),
                ValorArsc::Texto(caminho),
            ));
        }
        if self.icone_webp {
            usado = true;
            icone = Some(e.adicionar(
                "mipmap",
                "ic_launcher",
                ConfigArsc::padrao().densidade(640),
                ValorArsc::Texto("res/mipmap-xxxhdpi-v4/ic_launcher.webp".into()),
            ));
        }
        if self.icone_adaptativo {
            usado = true;
            let cor = e.adicionar(
                "color",
                "ic_launcher_background",
                ConfigArsc::padrao(),
                ValorArsc::Cor(COR_FUNDO_ADAPTATIVO),
            );
            let frente = e.adicionar(
                "mipmap",
                "ic_launcher_foreground",
                ConfigArsc::padrao().densidade(640),
                ValorArsc::Texto("res/mipmap-xxxhdpi-v4/ic_launcher_foreground.png".into()),
            );
            adaptativo = Some((cor, frente));
            icone = Some(e.adicionar(
                "mipmap",
                "ic_launcher",
                ConfigArsc::padrao().densidade(DENSIDADE_QUALQUER).sdk(26),
                ValorArsc::Texto("res/mipmap-anydpi-v26/ic_launcher.xml".into()),
            ));
        }
        if self.icone_vetor {
            usado = true;
            icone = Some(e.adicionar(
                "drawable",
                "ic_vetor",
                ConfigArsc::padrao(),
                ValorArsc::Texto("res/drawable/ic_vetor.xml".into()),
            ));
        }
        Recursos {
            arsc: usado.then(|| e.montar()),
            rotulo,
            icone,
            adaptativo,
        }
    }

    /// Manifesto em AXML.
    pub fn manifesto_axml(&self) -> Vec<u8> {
        let r = self.recursos();
        self.manifesto_com(r.rotulo, r.icone)
    }

    fn manifesto_com(&self, rotulo_id: Option<u32>, icone_id: Option<u32>) -> Vec<u8> {
        let mut raiz =
            ElementoAxml::novo("manifest").attr("package", ValorAxml::Texto(self.pacote.clone()));
        if let Some((codigo, nome)) = &self.versao {
            raiz = raiz
                .attr_android(
                    "versionCode",
                    ids::VERSION_CODE,
                    ValorAxml::Inteiro(i32::try_from(*codigo).unwrap_or(i32::MAX)),
                )
                .attr_android(
                    "versionName",
                    ids::VERSION_NAME,
                    ValorAxml::Texto(nome.clone()),
                );
        }
        if let Some((min, alvo)) = self.sdk {
            raiz = raiz.filho(
                ElementoAxml::novo("uses-sdk")
                    .attr_android(
                        "minSdkVersion",
                        ids::MIN_SDK_VERSION,
                        ValorAxml::Inteiro(i32::try_from(min).unwrap_or(0)),
                    )
                    .attr_android(
                        "targetSdkVersion",
                        ids::TARGET_SDK_VERSION,
                        ValorAxml::Inteiro(i32::try_from(alvo).unwrap_or(0)),
                    ),
            );
        }
        for p in &self.permissoes {
            raiz = raiz.filho(ElementoAxml::novo("uses-permission").attr_android(
                "name",
                ids::NAME,
                ValorAxml::Texto(p.clone()),
            ));
        }
        let mut app = ElementoAxml::novo("application");
        match (&self.rotulo, rotulo_id) {
            (Some(Rotulo::Texto(t)), _) => {
                app = app.attr_android("label", ids::LABEL, ValorAxml::Texto(t.clone()));
            }
            (Some(Rotulo::Referencia(id)), _) => {
                app = app.attr_android("label", ids::LABEL, ValorAxml::Referencia(*id));
            }
            (_, Some(id)) => {
                app = app.attr_android("label", ids::LABEL, ValorAxml::Referencia(id));
            }
            _ => {}
        }
        if let Some(id) = icone_id {
            app = app.attr_android("icon", ids::ICON, ValorAxml::Referencia(id));
        }
        if let Some(p) = &self.permissao_app {
            app = app.attr_android("permission", ids::PERMISSION, ValorAxml::Texto(p.clone()));
        }
        if let Some(d) = self.depuravel {
            app = app.attr_android("debuggable", ids::DEBUGGABLE, ValorAxml::Booleano(d));
        }
        let filtro = || {
            ElementoAxml::novo("intent-filter")
                .filho(ElementoAxml::novo("action").attr_android(
                    "name",
                    ids::NAME,
                    ValorAxml::Texto("android.intent.action.MAIN".into()),
                ))
                .filho(ElementoAxml::novo("category").attr_android(
                    "name",
                    ids::NAME,
                    ValorAxml::Texto("android.intent.category.LAUNCHER".into()),
                ))
        };
        for a in &self.atividades {
            let mut el = ElementoAxml::novo("activity").attr_android(
                "name",
                ids::NAME,
                ValorAxml::Texto(a.nome.clone()),
            );
            let orientacao = if a.inicial {
                self.orientacao_inicial.or(a.orientacao)
            } else {
                a.orientacao
            };
            if let Some(o) = orientacao {
                el = el.attr_android(
                    "screenOrientation",
                    ids::SCREEN_ORIENTATION,
                    ValorAxml::Inteiro(o),
                );
            }
            if a.inicial {
                el = el.filho(filtro());
            }
            app = app.filho(el);
        }
        for (alias, alvo) in &self.aliases {
            app = app.filho(
                ElementoAxml::novo("activity-alias")
                    .attr_android("name", ids::NAME, ValorAxml::Texto(alias.clone()))
                    .attr_android(
                        "targetActivity",
                        ids::TARGET_ACTIVITY,
                        ValorAxml::Texto(alvo.clone()),
                    )
                    .filho(filtro()),
            );
        }
        for (tag, nome, permissao) in &self.componentes {
            let mut el = ElementoAxml::novo(tag).attr_android(
                "name",
                ids::NAME,
                ValorAxml::Texto(nome.clone()),
            );
            if let Some(p) = permissao {
                el = el.attr_android("permission", ids::PERMISSION, ValorAxml::Texto(p.clone()));
            }
            app = app.filho(el);
        }
        raiz = raiz.filho(app);
        if !self.mapa_recursos {
            tirar_ids(&mut raiz);
        }
        escrever_axml(
            &raiz,
            OpcoesAxml {
                utf8: self.manifesto_utf8,
                mapa_recursos: self.mapa_recursos,
            },
        )
    }

    /// Entradas do zip, na ordem em que serão gravadas.
    pub fn entradas(&self) -> Vec<(String, Vec<u8>)> {
        let r = self.recursos();
        let mut v: Vec<(String, Vec<u8>)> = Vec::new();
        let manifesto = match &self.manifesto_bruto {
            Some(b) => b.clone(),
            None => self.manifesto_com(r.rotulo, r.icone),
        };
        v.push(("AndroidManifest.xml".into(), manifesto));
        match (&self.arsc_bruto, r.arsc) {
            (Some(b), _) => v.push(("resources.arsc".into(), b.clone())),
            (None, Some(b)) => v.push(("resources.arsc".into(), b)),
            _ => {}
        }
        v.push(("classes.dex".into(), b"dex\n035\0".to_vec()));
        for &d in &self.icones_png {
            // lado pequeno de propósito (4 px por mdpi): mantém as fixtures leves
            let lado = u32::from(d.clamp(120, 640) / 40).max(3);
            v.push((
                format!("res/mipmap-{}-v4/ic_launcher.png", qualificador(d)),
                png_minimo(lado, lado),
            ));
        }
        if self.icone_webp {
            v.push((
                "res/mipmap-xxxhdpi-v4/ic_launcher.webp".into(),
                webp_minimo(),
            ));
        }
        if let Some((cor, frente)) = r.adaptativo {
            let xml = ElementoAxml::novo("adaptive-icon")
                .filho(ElementoAxml::novo("background").attr_android(
                    "drawable",
                    ids::DRAWABLE,
                    ValorAxml::Referencia(cor),
                ))
                .filho(ElementoAxml::novo("foreground").attr_android(
                    "drawable",
                    ids::DRAWABLE,
                    ValorAxml::Referencia(frente),
                ));
            v.push((
                "res/mipmap-anydpi-v26/ic_launcher.xml".into(),
                escrever_axml(
                    &xml,
                    OpcoesAxml {
                        utf8: false,
                        mapa_recursos: true,
                    },
                ),
            ));
            v.push((
                "res/mipmap-xxxhdpi-v4/ic_launcher_foreground.png".into(),
                png_minimo(9, 9),
            ));
        }
        if self.icone_vetor {
            let xml = ElementoAxml::novo("vector")
                .attr_android("width", 0x0101_0159, ValorAxml::Dimensao(0x1801))
                .attr_android("height", 0x0101_0155, ValorAxml::Dimensao(0x1801))
                .filho(
                    ElementoAxml::novo("path")
                        .attr_android("fillColor", 0x0101_0404, ValorAxml::Cor(0xFF00_0000))
                        .attr_android(
                            "pathData",
                            0x0101_0405,
                            ValorAxml::Texto("M0,0h24v24h-24z".into()),
                        ),
                );
            v.push((
                "res/drawable/ic_vetor.xml".into(),
                escrever_axml(
                    &xml,
                    OpcoesAxml {
                        utf8: false,
                        mapa_recursos: true,
                    },
                ),
            ));
        }
        for abi in &self.abis {
            v.push((format!("lib/{abi}/x.so"), b"\x7fELF".to_vec()));
        }
        if self.v1 {
            v.push((
                "META-INF/MANIFEST.MF".into(),
                b"Manifest-Version: 1.0\r\n".to_vec(),
            ));
            v.push((
                "META-INF/CERT.SF".into(),
                b"Signature-Version: 1.0\r\n".to_vec(),
            ));
            v.push(("META-INF/CERT.RSA".into(), vec![0x30, 0x82, 0x00, 0x00]));
        }
        v.extend(self.extras.iter().cloned());
        v
    }

    /// Monta o APK (zip) em memória.
    pub fn montar(&self) -> Vec<u8> {
        let zip = zip_de(&self.entradas(), self.comprimir);
        if self.blocos.is_empty() {
            zip
        } else {
            inserir_bloco_assinatura(zip, &bloco_assinatura(&self.blocos))
        }
    }

    /// Monta e grava o APK em `caminho`.
    pub fn gravar(&self, caminho: &Path) -> std::io::Result<()> {
        std::fs::write(caminho, self.montar())
    }
}

fn tirar_ids(e: &mut ElementoAxml) {
    for a in &mut e.atributos {
        a.id_recurso = None;
    }
    for f in &mut e.filhos {
        tirar_ids(f);
    }
}

/// Qualificador de densidade usado nos nomes de pasta.
pub fn qualificador(d: u16) -> String {
    match d {
        0 => "nodensity".into(),
        120 => "ldpi".into(),
        160 => "mdpi".into(),
        213 => "tvdpi".into(),
        240 => "hdpi".into(),
        320 => "xhdpi".into(),
        480 => "xxhdpi".into(),
        640 => "xxxhdpi".into(),
        0xFFFE => "anydpi".into(),
        0xFFFF => "nodpi".into(),
        outra => format!("{outra}dpi"),
    }
}

/// Zip com as entradas dadas (deflate ou sem compressão).
pub fn zip_de(entradas: &[(String, Vec<u8>)], comprimir: bool) -> Vec<u8> {
    let mut w = zip::ZipWriter::new(Cursor::new(Vec::new()));
    let metodo = if comprimir {
        CompressionMethod::Deflated
    } else {
        CompressionMethod::Stored
    };
    let opcoes = SimpleFileOptions::default().compression_method(metodo);
    for (nome, bytes) in entradas {
        w.start_file(nome.as_str(), opcoes).expect("zip em memória");
        w.write_all(bytes).expect("zip em memória");
    }
    w.finish().expect("zip em memória").into_inner()
}

/// APK Signing Block com um par (id, 8 bytes) para cada id.
///
/// Layout: `u64 tamanho`, pares `u64 len | u32 id | valor`, `u64 tamanho`, `"APK Sig Block 42"`;
/// `tamanho` conta tudo menos o primeiro campo.
pub fn bloco_assinatura(ids: &[u32]) -> Vec<u8> {
    let mut pares = Vec::new();
    for &id in ids {
        pares.extend_from_slice(&12u64.to_le_bytes());
        pares.extend_from_slice(&id.to_le_bytes());
        pares.extend_from_slice(&[0u8; 8]);
    }
    let tamanho = u64::try_from(pares.len() + 8 + 16).unwrap_or(0);
    let mut b = Vec::new();
    b.extend_from_slice(&tamanho.to_le_bytes());
    b.extend_from_slice(&pares);
    b.extend_from_slice(&tamanho.to_le_bytes());
    b.extend_from_slice(b"APK Sig Block 42");
    b
}

/// Posição do EOCD (registro de fim do diretório central), se houver.
fn achar_eocd(zip: &[u8]) -> Option<usize> {
    (0..=zip.len().checked_sub(22)?)
        .rev()
        .find(|&i| zip[i..i + 4] == [0x50, 0x4b, 0x05, 0x06])
}

/// Insere `bloco` logo antes do diretório central e corrige o offset no EOCD.
pub fn inserir_bloco_assinatura(zip: Vec<u8>, bloco: &[u8]) -> Vec<u8> {
    let Some(eocd) = achar_eocd(&zip) else {
        return zip;
    };
    let mut cd = [0u8; 4];
    cd.copy_from_slice(&zip[eocd + 16..eocd + 20]);
    let cd = u32::from_le_bytes(cd) as usize;
    let mut saida = Vec::with_capacity(zip.len() + bloco.len());
    saida.extend_from_slice(&zip[..cd]);
    saida.extend_from_slice(bloco);
    saida.extend_from_slice(&zip[cd..]);
    let novo = u32::try_from(cd + bloco.len()).expect("zip pequeno");
    let e = eocd + bloco.len();
    saida[e + 16..e + 20].copy_from_slice(&novo.to_le_bytes());
    saida
}

/// Troca o tamanho descomprimido declarado de `nome` (cabeçalho local e diretório central).
/// Devolve se achou a entrada. Serve para testar declarações mentirosas.
pub fn alterar_tamanho_declarado(zip: &mut [u8], nome: &str, tamanho: u32) -> bool {
    let nome = nome.as_bytes();
    let mut achou = false;
    let mut i = 0usize;
    while i + 46 <= zip.len() {
        let assinatura = &zip[i..i + 4];
        if assinatura == [0x50, 0x4b, 0x03, 0x04] && i + 30 <= zip.len() {
            let n = usize::from(u16::from_le_bytes([zip[i + 26], zip[i + 27]]));
            if zip.get(i + 30..i + 30 + n) == Some(nome) {
                zip[i + 22..i + 26].copy_from_slice(&tamanho.to_le_bytes());
                achou = true;
            }
        } else if assinatura == [0x50, 0x4b, 0x01, 0x02] {
            let n = usize::from(u16::from_le_bytes([zip[i + 28], zip[i + 29]]));
            if zip.get(i + 46..i + 46 + n) == Some(nome) {
                zip[i + 24..i + 28].copy_from_slice(&tamanho.to_le_bytes());
                achou = true;
            }
        }
        i += 1;
    }
    achou
}

/// PNG RGBA válido (com CRC e zlib corretos) de `largura` x `altura`, todo verde.
pub fn png_minimo(largura: u32, altura: u32) -> Vec<u8> {
    let mut b = vec![0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a];
    let mut ihdr = Vec::new();
    ihdr.extend_from_slice(&largura.to_be_bytes());
    ihdr.extend_from_slice(&altura.to_be_bytes());
    ihdr.extend_from_slice(&[8, 6, 0, 0, 0]);
    chunk_png(&mut b, b"IHDR", &ihdr);
    let mut cru = Vec::new();
    let linha: Vec<u8> = std::iter::once(0u8) // filtro "nenhum"
        .chain(
            [0x3d, 0xdc, 0x84, 0xff]
                .iter()
                .copied()
                .cycle()
                .take(4 * largura as usize),
        )
        .collect();
    for _ in 0..altura {
        cru.extend_from_slice(&linha);
    }
    // zlib com blocos deflate "stored"
    let mut z = vec![0x78, 0x01];
    let blocos: Vec<&[u8]> = cru.chunks(0xFFFF).collect();
    for (i, bloco) in blocos.iter().enumerate() {
        z.push(u8::from(i + 1 == blocos.len()));
        let n = u16::try_from(bloco.len()).unwrap_or(0);
        z.extend_from_slice(&n.to_le_bytes());
        z.extend_from_slice(&(!n).to_le_bytes());
        z.extend_from_slice(bloco);
    }
    if blocos.is_empty() {
        z.extend_from_slice(&[1, 0, 0, 0xff, 0xff]);
    }
    z.extend_from_slice(&adler32(&cru).to_be_bytes());
    chunk_png(&mut b, b"IDAT", &z);
    chunk_png(&mut b, b"IEND", &[]);
    b
}

/// WebP sem perdas 1x1 (cabeçalho RIFF/WEBP/VP8L).
pub fn webp_minimo() -> Vec<u8> {
    let vp8l: [u8; 13] = [
        0x2f, 0x00, 0x00, 0x00, 0x00, 0x07, 0x10, 0x11, 0x11, 0x88, 0x88, 0xfe, 0x07,
    ];
    let mut b = Vec::new();
    b.extend_from_slice(b"RIFF");
    let tamanho = 4 + 8 + vp8l.len() + vp8l.len() % 2;
    b.extend_from_slice(&u32::try_from(tamanho).unwrap_or(0).to_le_bytes());
    b.extend_from_slice(b"WEBP");
    b.extend_from_slice(b"VP8L");
    b.extend_from_slice(&u32::try_from(vp8l.len()).unwrap_or(0).to_le_bytes());
    b.extend_from_slice(&vp8l);
    if vp8l.len() % 2 == 1 {
        b.push(0);
    }
    b
}

fn chunk_png(b: &mut Vec<u8>, tipo: &[u8; 4], dados: &[u8]) {
    b.extend_from_slice(&u32::try_from(dados.len()).unwrap_or(0).to_be_bytes());
    let inicio = b.len();
    b.extend_from_slice(tipo);
    b.extend_from_slice(dados);
    let crc = crc32(&b[inicio..]);
    b.extend_from_slice(&crc.to_be_bytes());
}

/// CRC-32 (polinômio 0xEDB88320), como o PNG pede.
pub fn crc32(dados: &[u8]) -> u32 {
    let mut crc = 0xFFFF_FFFFu32;
    for &byte in dados {
        crc ^= u32::from(byte);
        for _ in 0..8 {
            let mascara = (crc & 1).wrapping_neg();
            crc = (crc >> 1) ^ (0xEDB8_8320 & mascara);
        }
    }
    !crc
}

fn adler32(dados: &[u8]) -> u32 {
    let (mut a, mut b) = (1u32, 0u32);
    for &x in dados {
        a = (a + u32::from(x)) % 65521;
        b = (b + a) % 65521;
    }
    (b << 16) | a
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn crc32_conhecido() {
        // valor de referência do CRC-32 para "123456789"
        assert_eq!(crc32(b"123456789"), 0xCBF4_3926);
        // CRC do chunk IEND vazio é fixo
        let png = png_minimo(1, 1);
        assert_eq!(&png[png.len() - 4..], &[0xAE, 0x42, 0x60, 0x82]);
        assert_eq!(adler32(b"Wikipedia"), 0x11E6_0398);
    }

    #[test]
    fn bloco_de_assinatura_tem_layout_certo() {
        let b = bloco_assinatura(&[ID_V2]);
        assert_eq!(b.len(), 8 + 20 + 8 + 16);
        assert_eq!(&b[b.len() - 16..], b"APK Sig Block 42");
        assert_eq!(
            u64::from_le_bytes(b[0..8].try_into().expect("8")),
            (b.len() - 8) as u64
        );
    }
}
