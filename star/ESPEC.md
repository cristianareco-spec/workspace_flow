# APK Star — especificação do núcleo em Rust (v0.1)

O APK Star roda e edita apps Android a partir do trama (área tramapify. dev). Este núcleo é um programa à parte,
`apk-star`, que o trama abre e com quem conversa por JSON em linhas (stdin/stdout). Ele não abre porta.

Regras gerais

- Rust estável (edição 2024, MSRV 1.85), só `std::thread` (sem tokio). Comentários e nomes em português quando
  natural, como o resto do trama. Sem `unsafe`. Sem `unwrap()`/`expect()` em caminho que lê dado de fora.
- Todo APK é dado hostil: limites de tamanho e de quantidade, nada de laço sem fim, nada de índice sem conferir.
  Erro vira `Err`, nunca pânico. Nenhum APK de terceiros nos testes: os testes montam os próprios APKs.
- Saída para pessoas em português, frases curtas, "trama" minúsculo.
- Nada de rede além de 127.0.0.1/localhost. Nada baixa ou executa programa.

## Crates

### `star-apk` — leitor de APK

`pub fn ler_apk(caminho: &Path) -> Result<ApkInfo, ErroApk>` e `pub fn ler_apk_bytes(bytes: &[u8]) -> Result<ApkInfo, ErroApk>`.

- ZIP: crate `zip` (só deflate). Limites: no máximo 65 536 entradas; `AndroidManifest.xml` e `resources.arsc`
  até 32 MiB descomprimidos; ícone até 8 MiB; o leitor confere o tamanho real lido (não confia no declarado).
  Nome de entrada com `..`, `\`, começo em `/` ou letra de drive é ignorado para ícones.
- AXML (XML binário do Android), escrito à mão, com todos os acessos conferidos: string pool UTF-8 e UTF-16
  (prefixos de 1 e 2 unidades), resource map, namespaces, START/END_ELEMENT, atributos com valor tipado
  (string, referência, booleano, inteiro decimal/hex, float, dimensão, cor). Mapeia atributos `android:` pelo
  resource id (0x01010003 name, 0x01010001 label, 0x01010002 icon, 0x0101021b versionCode, 0x0101021c
  versionName, 0x0101020c minSdkVersion, 0x01010270 targetSdkVersion, 0x0101001e screenOrientation,
  0x0101000f debuggable, 0x01010003 name) e também pelo nome quando não houver resource map.
- ARSC (`resources.arsc`), escrito à mão: tabela, pacotes, typeSpec/type, configurações (densidade, idioma),
  entradas simples, complexas (pular sem quebrar), `FLAG_SPARSE` (0x01), `FLAG_OFFSET16` (0x02) e entradas
  `FLAG_COMPACT` (0x0008 na entrada). Resolve referência `@0x7f…` seguindo cadeias até 6 saltos.
  Texto: prefere a configuração padrão. Arquivo (ícone): prefere a maior densidade; `anydpi` só quando não há outra.
- `ApkInfo` (serde, campos em português, `snake_case`):
  `pacote`, `versao_nome`, `versao_codigo: u64`, `sdk_min`, `sdk_alvo`, `rotulo` (texto resolvido ou nulo),
  `atividade_inicial` (MAIN+LAUNCHER, aceitando `activity-alias` com `targetActivity`, nome completo com o pacote),
  `atividades: Vec<String>`, `permissoes: Vec<String>`,
  `vinculos: Vec<String>` (o `android:permission` de cada `service` e `receiver`: é onde aparecem acessibilidade, leitura de
  notificações, VPN e administrador), `acessos_cortados: bool` (não coube tudo nas listas), `orientacao: Option<"retrato"|"paisagem">`
  (valores do Android: landscape=0, portrait=1, sensorLandscape=6, sensorPortrait=7, reverseLandscape=8,
  reversePortrait=9, userLandscape=11, userPortrait=12; retrato = {1,7,9,12}, paisagem = {0,6,8,11}, o resto não
  conta; a atividade inicial pesa 4x; empate = nulo), `abis: Vec<String>` (pastas `lib/*/`), `depuravel: bool`,
  `assinaturas: { v1: bool, v2: bool, v3: bool }` (v1 = META-INF/*.RSA|DSA|EC; v2/v3 = APK Signing Block antes do
  diretório central, ids 0x7109871a e 0xf05368c0/0x1b93ad61), `icone: Option<Icone>` com `caminho`, `tipo`
  ("png" | "webp" | "adaptativo" | "vetor" | "outro"), `bytes_base64` (só png/webp) e, para adaptativo,
  `camadas: { fundo, frente }` com o caminho ou a cor de cada uma, `tamanho_bytes: u64`, `sha256: String`.
- Validação: `nome_de_pacote_valido` (`^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)+$`, até 255) e
  `nome_de_atividade_valido` (mesmo formato, aceita `$` só entre partes de classe interna, nunca espaço, aspas,
  `;`, `|`, `&`, `` ` ``). O `ApkInfo` só sai com pacote válido; atividade inválida vira nula.
- `fixtures` (feature `fixtures`, também usada pelos testes): monta APKs sintéticos: escritor de AXML e de ARSC
  (com configurações de densidade e idioma, entradas compactas e esparsas), ícone PNG mínimo válido, ícone
  adaptativo, `lib/arm64-v8a/x.so`, bloco de assinatura falso v2. Testes: casos normais, cada campo, e robustez
  (proptest: bytes aleatórios e cortes em qualquer ponto não dão pânico; zip bomba recusado).

### `star-adb` — conversa com o servidor do adb

Fala o protocolo do servidor do adb (TCP, padrão 127.0.0.1:5037; a porta vem de parâmetro). Mensagem = 4 dígitos
hexa de tamanho + texto; resposta `OKAY` ou `FAIL` + tamanho hexa + texto.

- `Adb::novo(porta: u16)`, `aparelhos() -> Vec<Aparelho>` (`host:devices-l`; `serial`, `estado`, `modelo`,
  `produto`, `aparelho`, `transporte`), `versao_servidor()` (`host:version`).
- `shell(serial, argv: &[&str]) -> SaidaShell { saida: String, erro: String, codigo: i32 }` usando `shell,v2,raw:`
  (pacotes: id 1 stdout, 2 stderr, 3 exit). Cada argumento passa por `citar_shell` (aspas simples, `'` vira `'\''`).
- `instalar(serial, caminho)`: `exec:cmd package install -S <tamanho>` enviando o arquivo em seguida; sucesso
  quando a resposta contém `Success`; erro traduzido (`INSTALL_FAILED_*` → frase em português).
- `abrir_app(serial, pacote)`: valida o pacote, resolve a atividade com
  `cmd package resolve-activity --brief -c android.intent.category.LAUNCHER <pacote>` (última linha `pkg/.Act`),
  valida e roda `am start -n <componente>`.
- `parar_app`, `desinstalar` (`pm uninstall`), `caminhos_do_pacote` (`pm path`).
- `encaminhar(serial, remoto) -> u16`: `host-serial:<s>:forward:tcp:0;<remoto>` devolve a porta escolhida
  (resposta `OKAY` + `OKAY` + tamanho + porta). `remoto` só aceita `localabstract:<nome>` com nome
  `[A-Za-z0-9_.-]+`. `desencaminhar(serial, porta)`.
- `webviews(serial) -> Vec<SoqueteDepuracao>`: lê `cat /proc/net/unix` e acha `@webview_devtools_remote_<pid>`,
  `@chrome_devtools_remote` e `@<x>_devtools_remote`; para cada pid tenta o pacote em `/proc/<pid>/cmdline`.
- Funções puras testadas à parte: `citar_shell`, `ler_lista_aparelhos`, `ler_atividade_resolvida`,
  `ler_soquetes_unix`, `traduzir_erro_instalacao`.
- Testes com um servidor de adb falso em 127.0.0.1:0 dentro do teste (thread), cobrindo OKAY/FAIL, shell v2,
  forward e install.

### `star-cdp` — Chrome DevTools Protocol (WebView do Android, Chrome)

- `alvos(porta: u16) -> Vec<Alvo>`: HTTP GET `http://127.0.0.1:<porta>/json/list` escrito à mão sobre
  `TcpStream` (sem crate de HTTP), resposta até 4 MiB; `Alvo { id, tipo, titulo, url, ws }`.
- `Sessao::ligar(ws_url, avisos: Sender<Evento>) -> Sessao`: só aceita `ws://127.0.0.1:<porta>/…` ou
  `ws://localhost:<porta>/…`. Thread que lê mensagens: resposta com `id` vai para quem espera; evento (`method`)
  vai para o canal. `enviar(metodo, params, prazo) -> Result<Value>` com id crescente. `fechar()`.
- Lista de métodos permitidos (o resto é recusado): `Runtime.enable`, `Runtime.evaluate`, `Runtime.addBinding`,
  `Runtime.removeBinding`, `Page.enable`, `Page.reload`, `Page.navigate` (só http(s) local ou mesma origem),
  `Page.captureScreenshot`, `Page.startScreencast`, `Page.stopScreencast`, `Page.screencastFrameAck`,
  `Input.dispatchMouseEvent`, `Input.dispatchKeyEvent`, `Input.insertText`, `Emulation.setDeviceMetricsOverride`,
  `DOM.getDocument`, `Log.enable`.
- Testes: servidor WebSocket falso (tungstenite) em thread; e, se `STAR_CHROME` apontar para um Chrome, um teste
  de verdade com `--headless=new --remote-debugging-port=0` (porta lida do `DevToolsActivePort` no
  `--user-data-dir` temporário), que avalia `1+1` e recebe um `Runtime.bindingCalled`.

### `apk-star` — o programa (binário)

- `apk-star --stdio`: lê uma requisição JSON por linha e responde uma linha por requisição, na ordem em que
  terminam (cada requisição pode rodar numa thread). Pânico numa requisição vira erro dela (`catch_unwind`).
  - Requisição: `{"id": 1, "metodo": "apk.ler", "params": {...}}`
  - Resposta: `{"id": 1, "ok": true, "resultado": ...}` ou `{"id": 1, "ok": false, "erro": {"codigo": "...", "mensagem": "..."}}`
  - Aviso (sem id): `{"aviso": "cdp.evento", "dados": {...}}`
  - Linha acima de 16 MiB é recusada. stdout só tem JSON; registros vão para stderr.
- Métodos: `versao` (`{versao, protocolo: 1}`), `apk.ler {caminho}`, `adb.aparelhos {porta?}`,
  `adb.instalar {serial, caminho, porta?}`, `adb.abrir {serial, pacote, porta?}`, `adb.parar`,
  `adb.webviews {serial, porta?}`, `adb.encaminhar {serial, soquete, porta?}` → `{porta_local}`,
  `adb.desencaminhar`, `cdp.alvos {porta}`, `cdp.ligar {ws}` → `{sessao}`, `cdp.enviar {sessao, metodo, params}`,
  `cdp.desligar {sessao}`. Avisos: `cdp.evento {sessao, metodo, params}` e `cdp.fechou {sessao}`.
  Ao fechar o stdin, o programa fecha as sessões e sai com 0.
- Uso direto por pessoas: `apk-star ler <arquivo.apk>` (JSON bonito), `apk-star aparelhos`, `apk-star --versao`.
- Testes: rodar o binário de verdade (`env!("CARGO_BIN_EXE_apk-star")`) com APKs das fixtures.
