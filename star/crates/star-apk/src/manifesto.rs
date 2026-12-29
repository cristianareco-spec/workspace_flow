//! Modelo do manifesto: lê a árvore AXML e resolve valores pelo ARSC.

use std::collections::HashSet;

use crate::Orientacao;
use crate::arsc::{Proposito, Tabela};
use crate::axml::{Documento, Elemento};
use crate::erro::{ErroApk, trecho};
use crate::ids;
use crate::validacao::{nome_de_atividade_valido, nome_de_pacote_valido};
use crate::valor::Valor;

/// Tamanho máximo (em caracteres) de rótulo e nome de versão devolvidos.
pub(crate) const LIMITE_TEXTO: usize = 1024;
/// Máximo de atividades e de permissões listadas.
pub(crate) const LIMITE_LISTA: usize = 10_000;

const ACAO_MAIN: &str = "android.intent.action.MAIN";
const CATEGORIA_LAUNCHER: &str = "android.intent.category.LAUNCHER";

#[derive(Debug, Clone, Default)]
pub(crate) struct Manifesto {
    pub pacote: String,
    pub versao_nome: Option<String>,
    pub versao_codigo: u64,
    pub sdk_min: Option<u32>,
    pub sdk_alvo: Option<u32>,
    pub rotulo: Option<String>,
    pub atividade_inicial: Option<String>,
    pub atividades: Vec<String>,
    pub permissoes: Vec<String>,
    pub vinculos: Vec<String>,
    pub acessos_cortados: bool,
    pub orientacao: Option<Orientacao>,
    pub depuravel: bool,
    /// Valor cru do `android:icon` (da aplicação ou, sem ele, da atividade inicial).
    pub icone: Option<Valor>,
}

struct Resolvedor<'t, 'a> {
    tabela: Option<&'t Tabela<'a>>,
}

impl Resolvedor<'_, '_> {
    fn valor(&self, v: Option<&Valor>, p: Proposito) -> Option<Valor> {
        match v? {
            r @ Valor::Referencia(_) => self.tabela?.resolver(r, p),
            outro => Some(outro.clone()),
        }
    }

    fn texto(&self, v: Option<&Valor>) -> Option<String> {
        let v = self.valor(v, Proposito::Texto)?;
        let t = v.como_texto()?;
        Some(limitar(t))
    }

    fn inteiro(&self, v: Option<&Valor>) -> Option<i64> {
        self.valor(v, Proposito::Texto)?.como_inteiro()
    }

    fn booleano(&self, v: Option<&Valor>) -> Option<bool> {
        self.valor(v, Proposito::Texto)?.como_booleano()
    }
}

fn limitar(t: &str) -> String {
    t.chars().take(LIMITE_TEXTO).collect()
}

/// Nome completo de um componente: `.X` e `X` (sem ponto) ganham o pacote na frente.
pub(crate) fn nome_completo(pacote: &str, nome: &str) -> String {
    if nome.starts_with('.') {
        format!("{pacote}{nome}")
    } else if !nome.contains('.') {
        format!("{pacote}.{nome}")
    } else {
        nome.to_string()
    }
}

/// Nome de permissão aceitável: curto e só `[A-Za-z0-9_.-]`.
fn permissao_valida(p: &str) -> bool {
    !p.is_empty()
        && p.len() <= 255
        && p.bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'_' | b'.' | b'-'))
}

/// Guarda a permissão uma vez só. `false` quando ela é nova e não coube na lista.
fn guardar_permissao(lista: &mut Vec<String>, vistas: &mut HashSet<String>, p: String) -> bool {
    if !permissao_valida(&p) || vistas.contains(&p) {
        return true;
    }
    if lista.len() >= LIMITE_LISTA {
        return false;
    }
    vistas.insert(p.clone());
    lista.push(p);
    true
}

/// Classifica um valor de `screenOrientation` do Android.
pub(crate) fn classificar_orientacao(v: i64) -> Option<Orientacao> {
    match v {
        1 | 7 | 9 | 12 => Some(Orientacao::Retrato),
        0 | 6 | 8 | 11 => Some(Orientacao::Paisagem),
        _ => None,
    }
}

/// Pontua orientações `(valor, é a atividade inicial)`: a inicial pesa 4x; empate é nulo.
pub(crate) fn pontuar_orientacao(itens: &[(i64, bool)]) -> Option<Orientacao> {
    let (mut retrato, mut paisagem) = (0u64, 0u64);
    for &(v, inicial) in itens {
        let peso = if inicial { 4 } else { 1 };
        match classificar_orientacao(v) {
            Some(Orientacao::Retrato) => retrato += peso,
            Some(Orientacao::Paisagem) => paisagem += peso,
            None => {}
        }
    }
    match retrato.cmp(&paisagem) {
        std::cmp::Ordering::Greater => Some(Orientacao::Retrato),
        std::cmp::Ordering::Less => Some(Orientacao::Paisagem),
        std::cmp::Ordering::Equal => None,
    }
}

fn nome_attr(e: &Elemento, r: &Resolvedor<'_, '_>) -> Option<String> {
    r.texto(e.atributo(ids::NAME, "name"))
}

/// O elemento tem `<intent-filter>` com MAIN e LAUNCHER?
fn e_launcher(doc: &Documento, i: usize, r: &Resolvedor<'_, '_>) -> bool {
    doc.filhos_com_nome(i, "intent-filter").any(|(fi, _)| {
        let tem = |tag: &str, alvo: &str| {
            doc.filhos_com_nome(fi, tag)
                .any(|(_, e)| nome_attr(e, r).as_deref() == Some(alvo))
        };
        tem("action", ACAO_MAIN) && tem("category", CATEGORIA_LAUNCHER)
    })
}

fn desativado(e: &Elemento, r: &Resolvedor<'_, '_>) -> bool {
    r.booleano(e.atributo(ids::ENABLED, "enabled")) == Some(false)
}

pub(crate) fn extrair(doc: &Documento, tabela: Option<&Tabela<'_>>) -> Result<Manifesto, ErroApk> {
    let r = Resolvedor { tabela };
    let (ri, raiz) = doc
        .raiz()
        .ok_or_else(|| ErroApk::ManifestoInvalido("sem elemento raiz".into()))?;
    if &*raiz.nome != "manifest" {
        return Err(ErroApk::ManifestoInvalido(format!(
            "a raiz é {}, não manifest",
            trecho(&raiz.nome)
        )));
    }
    let pacote = r
        .texto(raiz.atributo_simples("package"))
        .ok_or(ErroApk::SemPacote)?;
    if !nome_de_pacote_valido(&pacote) {
        return Err(ErroApk::PacoteInvalido(trecho(&pacote)));
    }
    let mut m = Manifesto {
        pacote,
        ..Default::default()
    };
    m.versao_nome = r.texto(raiz.atributo(ids::VERSION_NAME, "versionName"));
    let codigo = r
        .inteiro(raiz.atributo(ids::VERSION_CODE, "versionCode"))
        .map(|v| v & 0xFFFF_FFFF)
        .and_then(|v| u64::try_from(v).ok())
        .unwrap_or(0);
    let maior = raiz
        .atributos
        .iter()
        .find(|a| &*a.nome == "versionCodeMajor")
        .and_then(|a| r.inteiro(Some(&a.valor)))
        .map(|v| v & 0xFFFF_FFFF)
        .and_then(|v| u64::try_from(v).ok())
        .unwrap_or(0);
    m.versao_codigo = (maior << 32) | codigo;

    if let Some((_, sdk)) = doc.filhos_com_nome(ri, "uses-sdk").next() {
        let como_u32 = |v: Option<i64>| v.and_then(|x| u32::try_from(x).ok());
        m.sdk_min = como_u32(r.inteiro(sdk.atributo(ids::MIN_SDK_VERSION, "minSdkVersion")));
        m.sdk_alvo = como_u32(r.inteiro(sdk.atributo(ids::TARGET_SDK_VERSION, "targetSdkVersion")));
    }

    // conjuntos para não repetir sem custo quadrático
    let mut vistas: HashSet<String> = HashSet::new();
    for tag in [
        "uses-permission",
        "uses-permission-sdk-23",
        "uses-permission-sdk-m",
    ] {
        for (_, e) in doc.filhos_com_nome(ri, tag) {
            if let Some(p) = nome_attr(e, &r) {
                m.acessos_cortados |= !guardar_permissao(&mut m.permissoes, &mut vistas, p);
            }
        }
    }

    let Some((ai, app)) = doc.filhos_com_nome(ri, "application").next() else {
        return Ok(m);
    };
    m.depuravel = r.booleano(app.atributo(ids::DEBUGGABLE, "debuggable")) == Some(true);
    m.rotulo = r.texto(app.atributo(ids::LABEL, "label"));
    m.icone = app.atributo(ids::ICON, "icon").cloned();

    // O que os serviços e receptores exigem de quem os chama. É por aqui, e não por `uses-permission`, que um app
    // pede acessibilidade, leitura de notificações, VPN e administração do aparelho. Os desativados contam: o
    // próprio app pode ligá-los depois. A permissão da aplicação vale para o componente que não declara a sua.
    let mut vinculos_vistos: HashSet<String> = HashSet::new();
    let da_aplicacao = r.texto(app.atributo(ids::PERMISSION, "permission"));
    for tag in ["service", "receiver"] {
        for (_, e) in doc.filhos_com_nome(ai, tag) {
            let p = r
                .texto(e.atributo(ids::PERMISSION, "permission"))
                .or_else(|| da_aplicacao.clone());
            if let Some(p) = p {
                m.acessos_cortados |= !guardar_permissao(&mut m.vinculos, &mut vinculos_vistos, p);
            }
        }
    }

    // atividades e a inicial (activity ou activity-alias, na ordem do documento)
    let mut inicial: Option<(String, usize)> = None;
    let mut atividades_vistas: HashSet<String> = HashSet::new();
    let mut orientacoes: Vec<(String, i64)> = Vec::new();
    let filhos = doc.elemento(ai).map(|e| e.filhos.as_slice()).unwrap_or(&[]);
    for &fi in filhos {
        let Some(e) = doc.elemento(fi) else { continue };
        match &*e.nome {
            "activity" => {
                let Some(nome) = nome_attr(e, &r).map(|n| nome_completo(&m.pacote, &n)) else {
                    continue;
                };
                if !nome_de_atividade_valido(&nome) {
                    continue;
                }
                // cada nome conta uma vez (a primeira declaração) na lista e na orientação;
                // o conjunto é limitado pelo número de elementos do documento
                let nova = atividades_vistas.insert(nome.clone());
                if nova {
                    if let Some(o) =
                        r.inteiro(e.atributo(ids::SCREEN_ORIENTATION, "screenOrientation"))
                    {
                        orientacoes.push((nome.clone(), o));
                    }
                }
                if inicial.is_none() && !desativado(e, &r) && e_launcher(doc, fi, &r) {
                    inicial = Some((nome.clone(), fi));
                }
                if nova && m.atividades.len() < LIMITE_LISTA {
                    m.atividades.push(nome);
                }
            }
            "activity-alias" => {
                if inicial.is_some() || desativado(e, &r) || !e_launcher(doc, fi, &r) {
                    continue;
                }
                let alvo = r
                    .texto(e.atributo(ids::TARGET_ACTIVITY, "targetActivity"))
                    .map(|n| nome_completo(&m.pacote, &n));
                if let Some(alvo) = alvo.filter(|a| nome_de_atividade_valido(a)) {
                    inicial = Some((alvo, fi));
                }
            }
            _ => {}
        }
    }
    if let Some((nome, i)) = &inicial {
        if m.rotulo.is_none() {
            m.rotulo = doc
                .elemento(*i)
                .and_then(|e| r.texto(e.atributo(ids::LABEL, "label")));
        }
        if m.icone.is_none() {
            m.icone = doc
                .elemento(*i)
                .and_then(|e| e.atributo(ids::ICON, "icon").cloned());
        }
        m.atividade_inicial = Some(nome.clone());
    }
    let itens: Vec<(i64, bool)> = orientacoes
        .iter()
        .map(|(n, o)| (*o, m.atividade_inicial.as_deref() == Some(n.as_str())))
        .collect();
    m.orientacao = pontuar_orientacao(&itens);
    Ok(m)
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn nomes_completos() {
        assert_eq!(nome_completo("a.b", ".X"), "a.b.X");
        assert_eq!(nome_completo("a.b", "X"), "a.b.X");
        assert_eq!(nome_completo("a.b", "c.d.X"), "c.d.X");
    }

    #[test]
    fn orientacao_pontuada() {
        use Orientacao::*;
        for v in [1, 7, 9, 12] {
            assert_eq!(classificar_orientacao(v), Some(Retrato));
        }
        for v in [0, 6, 8, 11] {
            assert_eq!(classificar_orientacao(v), Some(Paisagem));
        }
        for v in [-1, 2, 3, 4, 5, 10, 13, 14] {
            assert_eq!(classificar_orientacao(v), None);
        }
        assert_eq!(pontuar_orientacao(&[]), None);
        assert_eq!(pontuar_orientacao(&[(1, false), (0, false)]), None);
        // a inicial pesa 4x: 4 retrato contra 3 paisagem
        assert_eq!(
            pontuar_orientacao(&[(1, true), (0, false), (6, false), (8, false)]),
            Some(Retrato)
        );
        // 4 contra 4 é empate
        assert_eq!(
            pontuar_orientacao(&[(1, true), (0, false), (6, false), (8, false), (11, false)]),
            None
        );
        assert_eq!(
            pontuar_orientacao(&[(4, true), (11, false)]),
            Some(Paisagem)
        );
    }

    #[test]
    fn permissoes() {
        assert!(permissao_valida("android.permission.INTERNET"));
        assert!(permissao_valida("com.x.permission.C2D_MESSAGE"));
        assert!(!permissao_valida("a b"));
        assert!(!permissao_valida(""));
        assert!(!permissao_valida("x;rm -rf"));
    }
}
