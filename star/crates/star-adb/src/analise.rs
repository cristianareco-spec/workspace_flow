//! Funções puras: leem o texto que o adb e o aparelho devolvem.
//!
//! Tudo aqui trata a entrada como hostil: limites de linhas e de tamanho,
//! nada de índice sem conferir, nada de pânico.

use serde::Serialize;

use crate::erro::limpar_texto;
use crate::validacao::{montar_componente, nome_de_pacote_valido, nome_de_soquete_valido};

/// Máximo de linhas lidas de qualquer saída.
const MAX_LINHAS: usize = 100_000;
/// Máximo de aparelhos numa lista.
const MAX_APARELHOS: usize = 256;
/// Máximo de soquetes de depuração devolvidos.
const MAX_SOQUETES: usize = 64;
/// Máximo de caminhos de um pacote (APK base + divisões).
const MAX_CAMINHOS: usize = 256;
/// Tamanho máximo de cada valor de texto guardado.
const MAX_VALOR: usize = 256;

/// Um aparelho da lista do `adb devices -l`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Aparelho {
    pub serial: String,
    /// Estado como o adb escreve: `device`, `offline`, `unauthorized`,
    /// `no permissions`, `recovery`, `sideload`, `bootloader`, `authorizing`...
    pub estado: String,
    /// Explicação extra que o adb dá junto do estado (por exemplo em `no permissions`).
    pub detalhe: Option<String>,
    pub modelo: Option<String>,
    pub produto: Option<String>,
    pub aparelho: Option<String>,
    /// Porta USB (`usb:1-1`), quando o adb informa.
    pub usb: Option<String>,
    /// `transport_id`.
    pub transporte: Option<u64>,
}

impl Aparelho {
    /// O aparelho está pronto para comandos (`device`).
    pub fn pronto(&self) -> bool {
        self.estado == "device"
    }
}

/// Resultado de um comando no aparelho (`shell,v2`).
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct SaidaShell {
    pub saida: String,
    pub erro: String,
    pub codigo: i32,
}

/// De que tipo é um soquete de depuração.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum TipoSoquete {
    /// `@webview_devtools_remote_<pid>`.
    Webview,
    /// `@chrome_devtools_remote`.
    Chrome,
    /// `@<x>_devtools_remote` de outro navegador ou app.
    Outro,
}

/// Um soquete de DevTools achado em `/proc/net/unix`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct SoqueteDepuracao {
    /// Nome do soquete abstrato, sem o `@`.
    pub nome: String,
    /// Pronto para `encaminhar`: `localabstract:<nome>`.
    pub remoto: String,
    pub tipo: TipoSoquete,
    pub pid: Option<u32>,
    pub pacote: Option<String>,
}

/// Cita um argumento para o `sh` do aparelho: aspas simples em volta e cada
/// `'` vira `'\''`. Dentro de aspas simples o `sh` não interpreta nada.
pub fn citar_shell(argumento: &str) -> String {
    let mut saida = String::with_capacity(argumento.len() + 2);
    saida.push('\'');
    for c in argumento.chars() {
        if c == '\'' {
            saida.push_str("'\\''");
        } else {
            saida.push(c);
        }
    }
    saida.push('\'');
    saida
}

/// Chaves que o `devices -l` escreve depois do estado.
const CHAVES_APARELHO: [&str; 5] = ["usb", "product", "model", "device", "transport_id"];

fn chave_de_propriedade(token: &str) -> Option<(&'static str, &str)> {
    let (chave, valor) = token.split_once(':')?;
    CHAVES_APARELHO
        .iter()
        .find(|c| **c == chave)
        .map(|c| (*c, valor))
}

/// Estados que o adb escreve depois do serial (`ConnectionState` do adb).
/// `no permissions` começa pela palavra `no`.
const ESTADOS_CONHECIDOS: [&str; 13] = [
    "device",
    "offline",
    "unauthorized",
    "authorizing",
    "connecting",
    "recovery",
    "rescue",
    "sideload",
    "bootloader",
    "host",
    "detached",
    "unknown",
    "no",
];

/// Separa o serial do resto da linha. O adb escreve `%-22s %s`, e o serial pode ter
/// espaço (nome mDNS renomeado: `adb-X-Y (2)._adb-tls-connect._tcp`). Por isso o
/// serial vai até o primeiro estado conhecido, a partir do segundo token; sem estado
/// conhecido, o serial é o primeiro token (estado novo que o leitor não conhece).
fn separar_serial(linha: &str) -> Option<(&str, Vec<&str>)> {
    // tokens com a posição de cada um na linha
    let mut tokens: Vec<(usize, &str)> = Vec::new();
    let mut inicio: Option<usize> = None;
    for (i, c) in linha.char_indices() {
        match (c.is_whitespace(), inicio) {
            (true, Some(a)) => {
                tokens.push((a, linha.get(a..i)?));
                inicio = None;
            }
            (false, None) => inicio = Some(i),
            _ => {}
        }
    }
    if let Some(a) = inicio {
        tokens.push((a, linha.get(a..)?));
    }
    let (_, primeiro) = *tokens.first()?;
    let estado = tokens.iter().enumerate().skip(1).find(|(i, (_, t))| {
        if *t == "no" {
            tokens
                .get(i + 1)
                .is_some_and(|(_, p)| p.starts_with("permissions"))
        } else {
            ESTADOS_CONHECIDOS.contains(t)
        }
    });
    match estado {
        Some((i, &(inicio, _))) => {
            let serial = linha.get(..inicio)?.trim_end();
            Some((serial, tokens.iter().skip(i).map(|(_, t)| *t).collect()))
        }
        None => Some((primeiro, tokens.iter().skip(1).map(|(_, t)| *t).collect())),
    }
}

/// Lê a resposta de `host:devices-l` (ou a saída de `adb devices -l`).
///
/// Formato: `serial   estado [usb:X] [product:X] [model:X] [device:X] [transport_id:N]`.
/// Aceita estado com várias palavras (`no permissions (...); see [...]`) e
/// valores com espaço (o que vier sem chave é juntado ao valor anterior).
pub fn ler_lista_aparelhos(texto: &str) -> Vec<Aparelho> {
    let mut lista = Vec::new();
    for linha in texto.lines().take(MAX_LINHAS) {
        if lista.len() >= MAX_APARELHOS {
            break;
        }
        let linha = linha.trim();
        if linha.is_empty()
            || linha.starts_with('*')
            || linha.starts_with("List of devices")
            || linha.starts_with("adb ")
            || linha.len() > 4096
            || linha.chars().any(|c| c.is_control() && c != '\t')
        {
            continue;
        }
        let Some((serial, resto)) = separar_serial(linha) else {
            continue;
        };
        let inicio_props = resto
            .iter()
            .position(|t| chave_de_propriedade(t).is_some())
            .unwrap_or(resto.len());
        let estado_bruto = resto.get(..inicio_props).unwrap_or(&[]).join(" ");
        if estado_bruto.is_empty() {
            continue;
        }
        let (estado, detalhe) = match estado_bruto.strip_prefix("no permissions") {
            Some(resto_estado) => {
                let detalhe = resto_estado.trim().trim_start_matches(';').trim();
                (
                    "no permissions".to_string(),
                    (!detalhe.is_empty()).then(|| limpar_texto(detalhe, MAX_VALOR)),
                )
            }
            None => (limpar_texto(&estado_bruto, MAX_VALOR), None),
        };

        let mut aparelho = Aparelho {
            serial: limpar_texto(serial, MAX_VALOR),
            estado,
            detalhe,
            modelo: None,
            produto: None,
            aparelho: None,
            usb: None,
            transporte: None,
        };
        let mut valores: Vec<(&'static str, String)> = Vec::new();
        for token in resto.get(inicio_props..).unwrap_or(&[]) {
            match chave_de_propriedade(token) {
                Some((chave, valor)) => valores.push((chave, valor.to_string())),
                None => {
                    if let Some((_, valor)) = valores.last_mut() {
                        if valor.len() < MAX_VALOR * 4 {
                            valor.push(' ');
                            valor.push_str(token);
                        }
                    }
                }
            }
        }
        for (chave, valor) in valores {
            let valor = limpar_texto(&valor, MAX_VALOR);
            if valor.is_empty() {
                continue;
            }
            match chave {
                "usb" => aparelho.usb = Some(valor),
                "product" => aparelho.produto = Some(valor),
                "model" => aparelho.modelo = Some(valor),
                "device" => aparelho.aparelho = Some(valor),
                "transport_id" => aparelho.transporte = valor.parse().ok(),
                _ => {}
            }
        }
        lista.push(aparelho);
    }
    lista
}

/// Lê a saída de `cmd package resolve-activity --brief ...`: a última linha não
/// vazia é `pacote/.Atividade` (ou `pacote/nome.Completo`). Devolve o componente
/// com o nome completo da atividade, já validado, ou `None`.
pub fn ler_atividade_resolvida(texto: &str) -> Option<String> {
    let ultima = texto
        .lines()
        .take(MAX_LINHAS)
        .map(str::trim)
        .filter(|l| !l.is_empty())
        .last()?;
    let (pacote, atividade) = ultima.split_once('/')?;
    if atividade.contains('/') {
        return None;
    }
    montar_componente(pacote, atividade)
}

/// Lê a saída de `cmd package query-activities --brief ...`: blocos com uma linha
/// `priority=...` e uma linha `pacote/.Atividade`. Devolve o primeiro componente
/// válido que seja do `pacote` pedido, com o nome completo da atividade.
pub fn ler_atividade_do_pacote(texto: &str, pacote: &str) -> Option<String> {
    texto
        .lines()
        .take(MAX_LINHAS)
        .map(str::trim)
        .filter_map(|l| {
            let (p, atividade) = l.split_once('/')?;
            if p != pacote || atividade.contains('/') {
                return None;
            }
            montar_componente(p, atividade)
        })
        .next()
}

/// Bit `__SO_ACCEPTCON` da coluna `Flags` de `/proc/net/unix`: soquete escutando.
const SO_ACCEPTCON: u32 = 0x0001_0000;

fn classificar_soquete(nome: &str) -> Option<(TipoSoquete, Option<u32>, Option<String>)> {
    if !nome_de_soquete_valido(nome) {
        return None;
    }
    if let Some(prefixo) = nome.strip_suffix("_devtools_remote") {
        if prefixo.is_empty() {
            return None;
        }
        return Some(match prefixo {
            "chrome" => (TipoSoquete::Chrome, None, None),
            "webview" => (TipoSoquete::Webview, None, None),
            outro => (
                TipoSoquete::Outro,
                None,
                nome_de_pacote_valido(outro).then(|| outro.to_string()),
            ),
        });
    }
    // `<x>_devtools_remote_<pid>`
    let (antes, pid) = nome.rsplit_once('_')?;
    let prefixo = antes.strip_suffix("_devtools_remote")?;
    if prefixo.is_empty() || pid.is_empty() || !pid.chars().all(|c| c.is_ascii_digit()) {
        return None;
    }
    let pid: u32 = pid.parse().ok().filter(|p| *p > 0)?;
    let tipo = match prefixo {
        "webview" => TipoSoquete::Webview,
        "chrome" => TipoSoquete::Chrome,
        _ => TipoSoquete::Outro,
    };
    Some((tipo, Some(pid), None))
}

/// Lê `/proc/net/unix` e acha os soquetes de DevTools que estão escutando:
/// `@webview_devtools_remote_<pid>`, `@chrome_devtools_remote` e
/// `@<x>_devtools_remote`. Repetidos saem uma vez só, na ordem em que aparecem.
/// O pacote fica nulo aqui (o `Adb::webviews` completa pelo pid).
pub fn ler_soquetes_unix(texto: &str) -> Vec<SoqueteDepuracao> {
    let mut lista: Vec<SoqueteDepuracao> = Vec::new();
    for linha in texto.lines().take(MAX_LINHAS) {
        if lista.len() >= MAX_SOQUETES {
            break;
        }
        // Num RefCount Protocol Flags Type St Inode Path
        let campos: Vec<&str> = linha.split_whitespace().collect();
        let (Some(flags), Some(caminho)) = (campos.get(3), campos.get(7)) else {
            continue;
        };
        if campos.len() != 8 {
            continue;
        }
        match u32::from_str_radix(flags, 16) {
            Ok(f) if f & SO_ACCEPTCON != 0 => {}
            _ => continue,
        }
        let Some(nome) = caminho.strip_prefix('@') else {
            continue;
        };
        let Some((tipo, pid, pacote)) = classificar_soquete(nome) else {
            continue;
        };
        if lista.iter().any(|s| s.nome == nome) {
            continue;
        }
        lista.push(SoqueteDepuracao {
            nome: nome.to_string(),
            remoto: format!("localabstract:{nome}"),
            tipo,
            pid,
            pacote,
        });
    }
    lista
}

/// Tira o pacote de `/proc/<pid>/cmdline`: o primeiro argumento (separado por
/// zero), sem o sufixo de processo (`com.x:remote` vira `com.x`).
pub fn pacote_do_cmdline(texto: &str) -> Option<String> {
    let primeiro = texto.split('\0').next()?.trim();
    let pacote = primeiro.split(':').next()?;
    nome_de_pacote_valido(pacote).then(|| pacote.to_string())
}

/// Lê a saída de `pm path <pacote>`: linhas `package:/data/app/.../base.apk`.
pub fn ler_caminhos_pacote(texto: &str) -> Vec<String> {
    texto
        .lines()
        .take(MAX_LINHAS)
        .filter_map(|l| l.trim().strip_prefix("package:"))
        .filter(|c| c.starts_with('/') && c.len() <= 4096 && !c.chars().any(char::is_control))
        .map(str::to_string)
        .take(MAX_CAMINHOS)
        .collect()
}

/// Lê a versão de `host:version`: número em hexa (`0029` = 41).
pub fn ler_versao_servidor(texto: &str) -> Option<u32> {
    let t = texto.trim();
    if t.is_empty() || t.len() > 8 || !t.chars().all(|c| c.is_ascii_hexdigit()) {
        return None;
    }
    u32::from_str_radix(t, 16).ok()
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn citar_simples() {
        assert_eq!(citar_shell(""), "''");
        assert_eq!(citar_shell("am"), "'am'");
        assert_eq!(citar_shell("it's"), "'it'\\''s'");
        assert_eq!(
            citar_shell("$(rm -rf /); `x` \"y\""),
            "'$(rm -rf /); `x` \"y\"'"
        );
        assert_eq!(citar_shell("''"), "''\\'''\\'''");
    }

    const LISTA_REAL: &str = "\
List of devices attached
emulator-5554          device product:sdk_gphone64_x86_64 model:sdk_gphone64_x86_64 device:emu64xa transport_id:1
R58M123456A            unauthorized usb:1-1 transport_id:2
emulator-5556          offline transport_id:3
0123456789ABCDEF       no permissions (missing udev rules? user is in the plugdev group); see [http://developer.android.com/tools/device.html] usb:3-2 transport_id:5
192.168.0.7:5555       device product:panther model:Pixel_7 device:panther transport_id:6
HT7A1B234567           device usb:1-1.4 product:beyond1lte model:Galaxy S10 device:beyond1 transport_id:7
";

    #[test]
    fn lista_de_aparelhos_real() {
        let l = ler_lista_aparelhos(LISTA_REAL);
        assert_eq!(l.len(), 6);

        assert_eq!(l[0].serial, "emulator-5554");
        assert_eq!(l[0].estado, "device");
        assert!(l[0].pronto());
        assert_eq!(l[0].produto.as_deref(), Some("sdk_gphone64_x86_64"));
        assert_eq!(l[0].modelo.as_deref(), Some("sdk_gphone64_x86_64"));
        assert_eq!(l[0].aparelho.as_deref(), Some("emu64xa"));
        assert_eq!(l[0].transporte, Some(1));
        assert_eq!(l[0].usb, None);

        assert_eq!(l[1].estado, "unauthorized");
        assert!(!l[1].pronto());
        assert_eq!(l[1].usb.as_deref(), Some("1-1"));
        assert_eq!(l[1].modelo, None);
        assert_eq!(l[1].transporte, Some(2));

        assert_eq!(l[2].estado, "offline");
        assert_eq!(l[2].transporte, Some(3));

        assert_eq!(l[3].serial, "0123456789ABCDEF");
        assert_eq!(l[3].estado, "no permissions");
        let detalhe = l[3].detalhe.as_deref().unwrap();
        assert!(detalhe.starts_with("(missing udev rules?"), "{detalhe}");
        assert!(detalhe.contains("[http://developer.android.com/tools/device.html]"));
        assert_eq!(l[3].usb.as_deref(), Some("3-2"));
        assert_eq!(l[3].transporte, Some(5));

        assert_eq!(l[4].serial, "192.168.0.7:5555");
        assert_eq!(l[4].modelo.as_deref(), Some("Pixel_7"));

        assert_eq!(l[5].modelo.as_deref(), Some("Galaxy S10"));
        assert_eq!(l[5].aparelho.as_deref(), Some("beyond1"));
        assert_eq!(l[5].usb.as_deref(), Some("1-1.4"));
    }

    #[test]
    fn lista_com_lixo_e_avisos_do_daemon() {
        let texto = "\
* daemon not running; starting now at tcp:5037
* daemon started successfully
List of devices attached

????????????           no permissions; see [http://developer.android.com/tools/device.html]
sozinho
emulator-5554\tdevice
x\u{1b}[31m  device
emulator-5558          recovery transport_id:abc
";
        let l = ler_lista_aparelhos(texto);
        assert_eq!(l.len(), 3, "{l:?}");
        assert_eq!(l[0].serial, "????????????");
        assert_eq!(l[0].estado, "no permissions");
        assert_eq!(
            l[0].detalhe.as_deref(),
            Some("see [http://developer.android.com/tools/device.html]")
        );
        assert_eq!(l[1].serial, "emulator-5554");
        assert_eq!(l[1].estado, "device");
        assert_eq!(l[2].estado, "recovery");
        assert_eq!(l[2].transporte, None);
    }

    #[test]
    fn serial_mdns_com_espaco() {
        let texto = "adb-26101FDH2001JB-Pm1zZK (2)._adb-tls-connect._tcp device product:panther model:Pixel_7 device:panther transport_id:4\n\
                     adb-ABC-xyz (3)._adb-tls-connect._tcp offline transport_id:5\n\
                     emulator-5554          no permissions; see [x] usb:1-1 transport_id:6\n\
                     serial-novo            estado_novo transport_id:7\n";
        let l = ler_lista_aparelhos(texto);
        assert_eq!(l.len(), 4, "{l:?}");
        assert_eq!(
            l[0].serial,
            "adb-26101FDH2001JB-Pm1zZK (2)._adb-tls-connect._tcp"
        );
        assert_eq!(l[0].estado, "device");
        assert!(l[0].pronto());
        assert_eq!(l[0].modelo.as_deref(), Some("Pixel_7"));
        assert_eq!(l[0].aparelho.as_deref(), Some("panther"));
        assert_eq!(l[0].transporte, Some(4));
        assert!(crate::validacao::serial_valido(&l[0].serial));
        assert_eq!(l[1].serial, "adb-ABC-xyz (3)._adb-tls-connect._tcp");
        assert_eq!(l[1].estado, "offline");
        assert_eq!(l[2].serial, "emulator-5554");
        assert_eq!(l[2].estado, "no permissions");
        assert_eq!(l[2].detalhe.as_deref(), Some("see [x]"));
        // estado desconhecido: o serial é o primeiro token
        assert_eq!(l[3].serial, "serial-novo");
        assert_eq!(l[3].estado, "estado_novo");
        assert_eq!(l[3].transporte, Some(7));
    }

    #[test]
    fn lista_vazia() {
        assert!(ler_lista_aparelhos("").is_empty());
        assert!(ler_lista_aparelhos("List of devices attached\n\n").is_empty());
    }

    #[test]
    fn lista_serializa() {
        let l = ler_lista_aparelhos("emulator-5554 device transport_id:1\n");
        let json = serde_json::to_value(&l).unwrap();
        assert_eq!(json[0]["serial"], "emulator-5554");
        assert_eq!(json[0]["transporte"], 1);
        assert!(json[0]["modelo"].is_null());
    }

    #[test]
    fn atividade_resolvida() {
        let real = "priority=0 preferredOrder=0 match=0x108000 specificIndex=-1 isDefault=false\n\
                    com.exemplo.app/.MainActivity\n";
        assert_eq!(
            ler_atividade_resolvida(real).as_deref(),
            Some("com.exemplo.app/com.exemplo.app.MainActivity")
        );
        assert_eq!(
            ler_atividade_resolvida("com.android.settings/com.android.settings.Settings\r\n\n")
                .as_deref(),
            Some("com.android.settings/com.android.settings.Settings")
        );
        assert_eq!(
            ler_atividade_resolvida("com.x/.Tela$Interna").as_deref(),
            Some("com.x/com.x.Tela$Interna")
        );
        assert_eq!(ler_atividade_resolvida("No activity found\n"), None);
        assert_eq!(ler_atividade_resolvida(""), None);
        assert_eq!(ler_atividade_resolvida("com.x/.Main; reboot"), None);
        assert_eq!(ler_atividade_resolvida("com.x/.Main/x"), None);
        assert_eq!(ler_atividade_resolvida("com.x/.Main`id`"), None);
        assert_eq!(ler_atividade_resolvida("com x/.Main"), None);
    }

    #[test]
    fn atividade_do_pacote_na_lista() {
        let t = "priority=0 preferredOrder=0 match=0x108000 specificIndex=-1 isDefault=true\n\
                 com.outro/.Main\n\
                 priority=0 preferredOrder=0 match=0x108000 specificIndex=-1 isDefault=false\n\
                 com.x/.Tela;reboot\n\
                 com.x/.Principal\n\
                 com.x/.Depuracao\n";
        assert_eq!(
            ler_atividade_do_pacote(t, "com.x").as_deref(),
            Some("com.x/com.x.Principal")
        );
        assert_eq!(ler_atividade_do_pacote(t, "com.y"), None);
        assert_eq!(ler_atividade_do_pacote("", "com.x"), None);
        assert_eq!(
            ler_atividade_do_pacote("No activities found\n", "com.x"),
            None
        );
    }

    const PROC_NET_UNIX: &str = "\
Num       RefCount Protocol Flags    Type St Inode Path
0000000000000000: 00000002 00000000 00010000 0001 01 26880 @webview_devtools_remote_12345
0000000000000000: 00000003 00000000 00000000 0001 03 26999 @webview_devtools_remote_12345
0000000000000000: 00000002 00000000 00010000 0001 01 31234 @chrome_devtools_remote
0000000000000000: 00000002 00000000 00010000 0001 01 31235 @com.opera.browser_devtools_remote
0000000000000000: 00000002 00000000 00010000 0001 01 31236 @jdwp-control
0000000000000000: 00000002 00000000 00010000 0001 01 31237 /dev/socket/zygote
0000000000000000: 00000002 00000000 00010000 0001 01 31238 @webview_devtools_remote_abc
0000000000000000: 00000002 00000000 00010000 0001 01 31239 @_devtools_remote
0000000000000000: 00000002 00000000 00010000 0001 01 31240 @evil;id_devtools_remote
0000000000000000: 00000002 00000000 00010000 0001 01 31241 @webview_devtools_remote_0
0000000000000000: 00000002 00000000 00010000 0001 01 31242 @chrome_devtools_remote_777
0000000000000000: 00000002 00000000 00000000 0001 01 31243 @webview_devtools_remote_999
0000000000000000: 00000002 00000000 00010000 0001 01 31244
";

    #[test]
    fn soquetes_unix_reais() {
        let s = ler_soquetes_unix(PROC_NET_UNIX);
        let nomes: Vec<&str> = s.iter().map(|x| x.nome.as_str()).collect();
        assert_eq!(
            nomes,
            [
                "webview_devtools_remote_12345",
                "chrome_devtools_remote",
                "com.opera.browser_devtools_remote",
                "chrome_devtools_remote_777",
            ]
        );
        assert_eq!(s[0].tipo, TipoSoquete::Webview);
        assert_eq!(s[0].pid, Some(12345));
        assert_eq!(s[0].remoto, "localabstract:webview_devtools_remote_12345");
        assert_eq!(s[0].pacote, None);
        assert_eq!(s[1].tipo, TipoSoquete::Chrome);
        assert_eq!(s[1].pid, None);
        assert_eq!(s[2].tipo, TipoSoquete::Outro);
        assert_eq!(s[2].pacote.as_deref(), Some("com.opera.browser"));
        assert_eq!(s[3].tipo, TipoSoquete::Chrome);
        assert_eq!(s[3].pid, Some(777));
        let json = serde_json::to_value(&s[0]).unwrap();
        assert_eq!(json["tipo"], "webview");
    }

    #[test]
    fn soquetes_limite_e_lixo() {
        let mut texto = String::new();
        for i in 1..1000 {
            texto.push_str(&format!(
                "0: 00000002 00000000 00010000 0001 01 1 @webview_devtools_remote_{i}\n"
            ));
        }
        assert_eq!(ler_soquetes_unix(&texto).len(), MAX_SOQUETES);
        assert!(ler_soquetes_unix("lixo\n\0\0\0\n: : : : : : : @x").is_empty());
        assert!(
            ler_soquetes_unix("0: 1 0 zz 1 1 1 @chrome_devtools_remote").is_empty(),
            "flags não hexa"
        );
        assert!(
            ler_soquetes_unix("0: 1 0 00010000 1 1 1 @webview_devtools_remote_99999999999")
                .is_empty(),
            "pid grande demais"
        );
    }

    #[test]
    fn cmdline() {
        assert_eq!(
            pacote_do_cmdline("com.exemplo.app\0").as_deref(),
            Some("com.exemplo.app")
        );
        assert_eq!(
            pacote_do_cmdline(
                "com.android.chrome:sandboxed_process0:org.chromium.content.app.SandboxedProcessService0:0\0"
            )
            .as_deref(),
            Some("com.android.chrome")
        );
        assert_eq!(
            pacote_do_cmdline("/system/bin/app_process64\0-Xzygote\0"),
            None
        );
        assert_eq!(pacote_do_cmdline(""), None);
        assert_eq!(pacote_do_cmdline("com.x;reboot\0"), None);
    }

    #[test]
    fn caminhos() {
        let t = "package:/data/app/~~AbC==/com.x-DeF==/base.apk\n\
                 package:/data/app/~~AbC==/com.x-DeF==/split_config.arm64_v8a.apk\n\
                 lixo\npackage:relativo\n";
        assert_eq!(
            ler_caminhos_pacote(t),
            [
                "/data/app/~~AbC==/com.x-DeF==/base.apk",
                "/data/app/~~AbC==/com.x-DeF==/split_config.arm64_v8a.apk"
            ]
        );
        assert!(ler_caminhos_pacote("").is_empty());
    }

    #[test]
    fn versao() {
        assert_eq!(ler_versao_servidor("0029"), Some(41));
        assert_eq!(ler_versao_servidor("0028\n"), Some(40));
        assert_eq!(ler_versao_servidor(""), None);
        assert_eq!(ler_versao_servidor("zz"), None);
        assert_eq!(ler_versao_servidor("123456789"), None);
    }
}
