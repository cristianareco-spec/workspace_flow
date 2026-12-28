//! Leitor de XML binário do Android (AXML), escrito à mão.
//!
//! Produz uma árvore em arena (`Documento`). Todo acesso é conferido; limites de elementos,
//! atributos e profundidade impedem que um arquivo hostil consuma memória sem fim.

use std::rc::Rc;

use crate::binario::{
    CHUNK_STRING_POOL, CHUNK_XML, CHUNK_XML_FIM_ELEMENTO, CHUNK_XML_INICIO_ELEMENTO,
    CHUNK_XML_MAPA_RECURSOS, SEM_INDICE, ler_chunk, tam, u8_em, u16_em, u32_em,
};
use crate::pool::{ORCAMENTO_PADRAO, Pool};
use crate::valor::{TIPO_NULO, TIPO_STRING, Valor};

/// Namespace dos atributos `android:`.
pub(crate) const NS_ANDROID: &str = "http://schemas.android.com/apk/res/android";

pub(crate) const LIMITE_ELEMENTOS: usize = 200_000;
pub(crate) const LIMITE_ATRIBUTOS: usize = 600_000;
pub(crate) const LIMITE_PROFUNDIDADE: usize = 256;

/// Erro de leitura do AXML (mensagem curta em português).
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct ErroAxml(pub &'static str);

#[derive(Debug, Clone)]
pub(crate) struct Atributo {
    pub ns: Option<Rc<str>>,
    pub nome: Rc<str>,
    pub id_recurso: Option<u32>,
    pub valor: Valor,
}

#[derive(Debug, Clone)]
pub(crate) struct Elemento {
    pub nome: Rc<str>,
    pub atributos: Vec<Atributo>,
    pub pai: Option<usize>,
    pub filhos: Vec<usize>,
}

impl Elemento {
    /// Atributo pelo resource id; se nenhum atributo tiver esse id, pelo nome entre os
    /// atributos sem resource id (caso de AXML sem resource map), no namespace `android`
    /// ou sem namespace.
    pub fn atributo(&self, id: u32, nome: &str) -> Option<&Valor> {
        self.atributos
            .iter()
            .find(|a| a.id_recurso == Some(id))
            .or_else(|| {
                self.atributos.iter().find(|a| {
                    a.id_recurso.is_none()
                        && &*a.nome == nome
                        && a.ns.as_deref().is_none_or(|ns| ns == NS_ANDROID)
                })
            })
            .map(|a| &a.valor)
    }

    /// Atributo sem namespace e sem resource id (ex.: `package` do `<manifest>`).
    pub fn atributo_simples(&self, nome: &str) -> Option<&Valor> {
        self.atributos
            .iter()
            .find(|a| a.id_recurso.is_none() && a.ns.is_none() && &*a.nome == nome)
            .or_else(|| {
                self.atributos
                    .iter()
                    .find(|a| a.id_recurso.is_none() && &*a.nome == nome)
            })
            .map(|a| &a.valor)
    }
}

#[derive(Debug, Clone, Default)]
pub(crate) struct Documento {
    pub elementos: Vec<Elemento>,
}

impl Documento {
    /// Primeiro elemento de nível mais alto.
    pub fn raiz(&self) -> Option<(usize, &Elemento)> {
        self.elementos
            .iter()
            .enumerate()
            .find(|(_, e)| e.pai.is_none())
    }

    pub fn elemento(&self, i: usize) -> Option<&Elemento> {
        self.elementos.get(i)
    }

    /// Filhos diretos de `i` com o nome dado, em ordem.
    pub fn filhos_com_nome<'a>(
        &'a self,
        i: usize,
        nome: &'a str,
    ) -> impl Iterator<Item = (usize, &'a Elemento)> + 'a {
        self.elementos
            .get(i)
            .map(|e| e.filhos.as_slice())
            .unwrap_or(&[])
            .iter()
            .filter_map(move |&f| {
                let e = self.elementos.get(f)?;
                (&*e.nome == nome).then_some((f, e))
            })
    }
}

/// Lê um AXML completo.
pub(crate) fn ler_axml(b: &[u8]) -> Result<Documento, ErroAxml> {
    let cab = ler_chunk(b, 0, b.len()).ok_or(ErroAxml("cabeçalho do XML binário inválido"))?;
    if cab.tipo != CHUNK_XML {
        return Err(ErroAxml("não é XML binário do Android"));
    }
    let fim = cab.fim();
    let mut pos = cab.tam_cabecalho;

    let mut pool: Option<Pool<'_>> = None;
    let mut mapa: &[u8] = &[];
    let mut doc = Documento::default();
    let mut pilha: Vec<usize> = Vec::new();
    let mut total_atributos = 0usize;
    let vazio: Rc<str> = Rc::from("");

    while pos < fim {
        let c = ler_chunk(b, pos, fim).ok_or(ErroAxml("chunk do XML binário inválido"))?;
        let dados = c
            .fatia(b)
            .ok_or(ErroAxml("chunk do XML binário inválido"))?;
        match c.tipo {
            CHUNK_STRING_POOL => {
                if pool.is_none() {
                    pool = Some(
                        Pool::ler(dados, ORCAMENTO_PADRAO)
                            .map_err(|_| ErroAxml("string pool do XML inválido"))?,
                    );
                }
            }
            CHUNK_XML_MAPA_RECURSOS => {
                if mapa.is_empty() {
                    mapa = dados.get(c.tam_cabecalho..).unwrap_or(&[]);
                }
            }
            CHUNK_XML_INICIO_ELEMENTO => {
                let p = pool
                    .as_ref()
                    .ok_or(ErroAxml("elemento antes do string pool"))?;
                if doc.elementos.len() >= LIMITE_ELEMENTOS {
                    return Err(ErroAxml("elementos demais no XML"));
                }
                if pilha.len() >= LIMITE_PROFUNDIDADE {
                    return Err(ErroAxml("XML aninhado demais"));
                }
                let elemento = ler_elemento(
                    dados,
                    c.tam_cabecalho,
                    p,
                    mapa,
                    &vazio,
                    &mut total_atributos,
                )?;
                let indice = doc.elementos.len();
                let pai = pilha.last().copied();
                doc.elementos.push(Elemento { pai, ..elemento });
                if let Some(pai) = pai.and_then(|i| doc.elementos.get_mut(i)) {
                    pai.filhos.push(indice);
                }
                pilha.push(indice);
            }
            CHUNK_XML_FIM_ELEMENTO => {
                // tolerante: fim sem início é ignorado
                pilha.pop();
            }
            // namespaces, CDATA e tipos desconhecidos são pulados
            _ => {}
        }
        pos = c.fim();
    }
    if doc.elementos.is_empty() {
        return Err(ErroAxml("XML binário sem elementos"));
    }
    Ok(doc)
}

fn texto_opcional(p: &Pool<'_>, i: u32) -> Option<Rc<str>> {
    if i == SEM_INDICE { None } else { p.texto(i) }
}

fn ler_elemento(
    dados: &[u8],
    tam_cabecalho: usize,
    p: &Pool<'_>,
    mapa: &[u8],
    vazio: &Rc<str>,
    total_atributos: &mut usize,
) -> Result<Elemento, ErroAxml> {
    const ERRO: ErroAxml = ErroAxml("elemento do XML binário inválido");
    // ResXMLTree_attrExt logo depois do cabeçalho do nó
    let ext = tam_cabecalho;
    let nome = u32_em(dados, ext + 4).ok_or(ERRO)?;
    let inicio_attr = usize::from(u16_em(dados, ext + 8).ok_or(ERRO)?);
    let tam_attr = usize::from(u16_em(dados, ext + 10).ok_or(ERRO)?);
    let n_attr = usize::from(u16_em(dados, ext + 12).ok_or(ERRO)?);
    if n_attr > 0 && tam_attr < 20 {
        return Err(ERRO);
    }
    *total_atributos = total_atributos.saturating_add(n_attr);
    if *total_atributos > LIMITE_ATRIBUTOS {
        return Err(ErroAxml("atributos demais no XML"));
    }
    let base = ext.checked_add(inicio_attr).ok_or(ERRO)?;
    let mut atributos = Vec::with_capacity(n_attr.min(64));
    for k in 0..n_attr {
        let a = k
            .checked_mul(tam_attr)
            .and_then(|d| d.checked_add(base))
            .ok_or(ERRO)?;
        if a.checked_add(20).ok_or(ERRO)? > dados.len() {
            return Err(ERRO);
        }
        let a_ns = u32_em(dados, a).ok_or(ERRO)?;
        let a_nome = u32_em(dados, a + 4).ok_or(ERRO)?;
        let bruto = u32_em(dados, a + 8).ok_or(ERRO)?;
        let tipo = u8_em(dados, a + 15).ok_or(ERRO)?;
        let dado = u32_em(dados, a + 16).ok_or(ERRO)?;
        let id_recurso = tam(a_nome)
            .and_then(|i| i.checked_mul(4))
            .and_then(|i| u32_em(mapa, i))
            .filter(|&id| id != 0);
        let mut valor = Valor::de_res_value(tipo, dado, Some(p));
        // string sem valor tipado conferível: usa o rawValue
        if matches!(valor, Valor::Nulo)
            && (tipo == TIPO_STRING || tipo == TIPO_NULO)
            && bruto != SEM_INDICE
        {
            if let Some(t) = p.texto(bruto) {
                valor = Valor::Texto(t);
            }
        }
        atributos.push(Atributo {
            ns: texto_opcional(p, a_ns),
            nome: texto_opcional(p, a_nome).unwrap_or_else(|| Rc::clone(vazio)),
            id_recurso,
            valor,
        });
    }
    Ok(Elemento {
        nome: texto_opcional(p, nome).unwrap_or_else(|| Rc::clone(vazio)),
        atributos,
        pai: None,
        filhos: Vec::new(),
    })
}

#[cfg(test)]
mod testes {
    use super::*;
    use crate::fixtures::axml::{AtributoAxml, ElementoAxml, OpcoesAxml, ValorAxml, escrever_axml};
    use crate::ids;
    use proptest::prelude::*;

    fn exemplo() -> ElementoAxml {
        ElementoAxml::novo("manifest")
            .attr("package", ValorAxml::Texto("com.exemplo.app".into()))
            .attr_android("versionCode", ids::VERSION_CODE, ValorAxml::Inteiro(7))
            .filho(
                ElementoAxml::novo("application")
                    .attr_android("label", ids::LABEL, ValorAxml::Referencia(0x7f01_0000))
                    .attr_android("debuggable", ids::DEBUGGABLE, ValorAxml::Booleano(true))
                    .filho(
                        ElementoAxml::novo("activity")
                            .attr_android("name", ids::NAME, ValorAxml::Texto(".Principal".into()))
                            .attr_android(
                                "screenOrientation",
                                ids::SCREEN_ORIENTATION,
                                ValorAxml::Hex(1),
                            ),
                    ),
            )
    }

    #[test]
    fn le_arvore_em_todas_as_combinacoes() {
        for utf8 in [false, true] {
            for mapa in [false, true] {
                let b = escrever_axml(
                    &exemplo(),
                    OpcoesAxml {
                        utf8,
                        mapa_recursos: mapa,
                    },
                );
                let doc = ler_axml(&b).expect("axml válido");
                let (ri, raiz) = doc.raiz().expect("raiz");
                assert_eq!(&*raiz.nome, "manifest");
                assert_eq!(
                    raiz.atributo_simples("package").and_then(Valor::como_texto),
                    Some("com.exemplo.app")
                );
                assert_eq!(
                    raiz.atributo(ids::VERSION_CODE, "versionCode")
                        .and_then(Valor::como_inteiro),
                    Some(7)
                );
                let (ai, app) = doc
                    .filhos_com_nome(ri, "application")
                    .next()
                    .expect("application");
                assert_eq!(
                    app.atributo(ids::LABEL, "label"),
                    Some(&Valor::Referencia(0x7f01_0000))
                );
                assert_eq!(
                    app.atributo(ids::DEBUGGABLE, "debuggable"),
                    Some(&Valor::Booleano(true))
                );
                let (_, act) = doc
                    .filhos_com_nome(ai, "activity")
                    .next()
                    .expect("activity");
                assert_eq!(
                    act.atributo(ids::NAME, "name").and_then(Valor::como_texto),
                    Some(".Principal")
                );
                assert_eq!(
                    act.atributo(ids::SCREEN_ORIENTATION, "screenOrientation")
                        .and_then(Valor::como_inteiro),
                    Some(1)
                );
                let attr_ns = act.atributos.first().and_then(|a| a.ns.as_deref());
                assert_eq!(attr_ns, Some(NS_ANDROID));
                if mapa {
                    assert_eq!(act.atributos[0].id_recurso, Some(ids::NAME));
                } else {
                    assert_eq!(act.atributos[0].id_recurso, None);
                }
            }
        }
    }

    #[test]
    fn id_tem_precedencia_sobre_nome() {
        // atributo "name" falso sem id e o verdadeiro com id
        let e = ElementoAxml::novo("activity")
            .com_atributo(AtributoAxml {
                ns: None,
                nome: "name".into(),
                id_recurso: None,
                valor: ValorAxml::Texto("falso".into()),
            })
            .attr_android("qualquer", ids::NAME, ValorAxml::Texto("verdadeiro".into()));
        let b = escrever_axml(
            &e,
            OpcoesAxml {
                utf8: false,
                mapa_recursos: true,
            },
        );
        let doc = ler_axml(&b).expect("axml");
        let (_, raiz) = doc.raiz().expect("raiz");
        assert_eq!(
            raiz.atributo(ids::NAME, "name").and_then(Valor::como_texto),
            Some("verdadeiro")
        );
    }

    /// Conferência byte a byte de `<m package="p"/>` contra o layout documentado em
    /// `ResourceTypes.h` (pool UTF-16, sem resource map, sem namespace).
    #[test]
    fn bytes_conferidos_a_mao() {
        let e = ElementoAxml::novo("m").attr("package", ValorAxml::Texto("p".into()));
        let b = escrever_axml(
            &e,
            OpcoesAxml {
                utf8: false,
                mapa_recursos: true,
            },
        );
        #[rustfmt::skip]
        let esperado: Vec<u8> = vec![
            // ResXMLTree_header: RES_XML_TYPE, headerSize 8, size 160
            0x03, 0x00, 0x08, 0x00, 0xA0, 0x00, 0x00, 0x00,
            // ResStringPool_header: tipo 1, headerSize 28, size 72
            0x01, 0x00, 0x1C, 0x00, 0x48, 0x00, 0x00, 0x00,
            0x03, 0x00, 0x00, 0x00, // stringCount = 3
            0x00, 0x00, 0x00, 0x00, // styleCount = 0
            0x00, 0x00, 0x00, 0x00, // flags = 0 (UTF-16)
            0x28, 0x00, 0x00, 0x00, // stringsStart = 40
            0x00, 0x00, 0x00, 0x00, // stylesStart = 0
            // offsets: "m" em 0, "package" em 6, "p" em 24
            0x00, 0x00, 0x00, 0x00, 0x06, 0x00, 0x00, 0x00, 0x18, 0x00, 0x00, 0x00,
            // "m": len 1, 'm', NUL
            0x01, 0x00, 0x6D, 0x00, 0x00, 0x00,
            // "package": len 7, chars, NUL
            0x07, 0x00, 0x70, 0x00, 0x61, 0x00, 0x63, 0x00, 0x6B, 0x00, 0x61, 0x00, 0x67, 0x00,
            0x65, 0x00, 0x00, 0x00,
            // "p": len 1, 'p', NUL
            0x01, 0x00, 0x70, 0x00, 0x00, 0x00,
            // alinhamento a 4 bytes
            0x00, 0x00,
            // ResXMLTree_node START_ELEMENT: tipo 0x0102, headerSize 16, size 56
            0x02, 0x01, 0x10, 0x00, 0x38, 0x00, 0x00, 0x00,
            0x01, 0x00, 0x00, 0x00, // lineNumber 1
            0xFF, 0xFF, 0xFF, 0xFF, // comment: nenhum
            // ResXMLTree_attrExt
            0xFF, 0xFF, 0xFF, 0xFF, // ns: nenhum
            0x00, 0x00, 0x00, 0x00, // name = "m"
            0x14, 0x00, 0x14, 0x00, // attributeStart 20, attributeSize 20
            0x01, 0x00, 0x00, 0x00, // attributeCount 1, idIndex 0
            0x00, 0x00, 0x00, 0x00, // classIndex 0, styleIndex 0
            // ResXMLTree_attribute
            0xFF, 0xFF, 0xFF, 0xFF, // ns: nenhum
            0x01, 0x00, 0x00, 0x00, // name = "package"
            0x02, 0x00, 0x00, 0x00, // rawValue = "p"
            0x08, 0x00, 0x00, 0x03, // Res_value: size 8, res0 0, TYPE_STRING
            0x02, 0x00, 0x00, 0x00, // data = "p"
            // END_ELEMENT: tipo 0x0103, headerSize 16, size 24
            0x03, 0x01, 0x10, 0x00, 0x18, 0x00, 0x00, 0x00,
            0x01, 0x00, 0x00, 0x00, 0xFF, 0xFF, 0xFF, 0xFF,
            0xFF, 0xFF, 0xFF, 0xFF, 0x00, 0x00, 0x00, 0x00,
        ];
        assert_eq!(b, esperado);
        let doc = ler_axml(&esperado).expect("axml");
        let (_, raiz) = doc.raiz().expect("raiz");
        assert_eq!(&*raiz.nome, "m");
        assert_eq!(
            raiz.atributo_simples("package").and_then(Valor::como_texto),
            Some("p")
        );
    }

    #[test]
    fn recusa_lixo_e_limites() {
        assert!(ler_axml(&[]).is_err());
        assert!(ler_axml(&[0x03, 0, 8, 0, 8, 0, 0, 0]).is_err());
        assert!(ler_axml(b"<?xml version=\"1.0\"?><manifest/>").is_err());
        // profundidade excessiva
        let mut e = ElementoAxml::novo("x");
        for _ in 0..(LIMITE_PROFUNDIDADE + 2) {
            e = ElementoAxml::novo("x").filho(e);
        }
        let b = escrever_axml(&e, OpcoesAxml::default());
        assert_eq!(ler_axml(&b).err(), Some(ErroAxml("XML aninhado demais")));
    }

    #[test]
    fn todo_corte_do_axml_nao_entra_em_panico() {
        let b = escrever_axml(
            &exemplo(),
            OpcoesAxml {
                utf8: true,
                mapa_recursos: true,
            },
        );
        for n in 0..b.len() {
            let _ = ler_axml(&b[..n]);
        }
        let b = escrever_axml(
            &exemplo(),
            OpcoesAxml {
                utf8: false,
                mapa_recursos: true,
            },
        );
        for n in 0..b.len() {
            let _ = ler_axml(&b[..n]);
        }
    }

    #[test]
    fn indices_apontando_para_string_enorme_respeitam_o_orcamento() {
        // muitos índices distintos apontando para a mesma string grande: sem orçamento,
        // seriam milhares de decodificações de 30 000 unidades cada
        let mut e = ElementoAxml::novo("e").attr("grande", ValorAxml::Texto("x".repeat(30_000)));
        for i in 0..3000 {
            e = e.attr(&format!("a{i}"), ValorAxml::Texto(format!("v{i}")));
        }
        let mut b = escrever_axml(&e, OpcoesAxml::default());
        let pool = 8usize;
        let n = u32::from_le_bytes(b[pool + 8..pool + 12].try_into().expect("4")) as usize;
        let alvo: [u8; 4] = b[pool + 28 + 4..pool + 32 + 4].try_into().expect("4"); // índice 1
        for i in 0..n {
            let p = pool + 28 + 4 * i;
            b[p..p + 4].copy_from_slice(&alvo);
        }
        let inicio = std::time::Instant::now();
        let r = ler_axml(&b);
        assert!(inicio.elapsed() < std::time::Duration::from_secs(10));
        let doc = r.expect("estrutura continua válida");
        assert_eq!(doc.elementos.len(), 1);
    }

    proptest! {
        #[test]
        fn bytes_aleatorios_nao_entram_em_panico(b in proptest::collection::vec(any::<u8>(), 0..2048)) {
            let _ = ler_axml(&b);
        }

        #[test]
        fn mutacoes_nao_entram_em_panico(
            trocas in proptest::collection::vec((any::<usize>(), any::<u8>()), 1..16)
        ) {
            let mut b = escrever_axml(&exemplo(), OpcoesAxml { utf8: false, mapa_recursos: true });
            for (i, v) in trocas {
                let n = b.len();
                b[i % n] = v;
            }
            let _ = ler_axml(&b);
        }
    }
}
