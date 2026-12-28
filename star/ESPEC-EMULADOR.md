# APK Star — o Android no computador (etapa 3)

> **Parado em 28/12/2026.** O dono não consegue testar o emulador no PC atual. Nada disto foi construído. A frente segue pelo
> que não precisa do Android nem do Google: ler APK, a tela do APK Star e a edição ao vivo.

Pedido do dono (28/12/2026): abrir APKs em geral, começando pelo emulador no PC. Alvo: Windows 10/11 x64. Linux x64 também
compila e roda, para os testes. As regras gerais de `ESPEC.md` valem aqui (sem `unsafe`, sem tokio, dado de fora é hostil,
português, erro nunca vira pânico). Diferença: só esta crate abre programas, e só o `emulator` e o `adb` de um SDK conhecido.

Quem faz o quê
- Rust (`star-emulador`): entende o repositório do Google, escolhe os pacotes, confere e abre os arquivos baixados,
  acha um SDK que a pessoa já tenha, escreve o aparelho virtual (AVD), liga, acompanha e desliga. Não usa a rede.
- trama (Electron): baixa por https, com o proxy e os certificados do sistema, e mostra a licença e as perguntas.

Licença
- O trama não leva nem espelha nada do Google. A pessoa baixa de `dl.google.com` no computador dela, depois de ler e aceitar.
- O aceite guarda o id, a sha256 do texto lido e a data. Texto novo pede aceite novo. Nada é baixado nem ligado (dos pacotes
  baixados pelo trama) sem aceite. A IA nunca aceita. Num SDK que já existe, a pessoa já aceitou pelo Android Studio.

Repositório (formato conferido em 28/12/2026)
- `https://dl.google.com/android/repository/repository2-3.xml`: `emulator` e `platform-tools`; url dos arquivos relativa a
  `https://dl.google.com/android/repository/`.
- `https://dl.google.com/android/repository/sys-img/google_apis_playstore/sys-img2-3.xml`: imagens; url relativa à pasta do XML.
- `<license id="…">texto</license>`; `<remotePackage path="…" obsolete="…">` com `<revision><major/><minor/><micro/>`,
  `<uses-license ref>`, `<channelRef ref>`, `<dependencies><dependency path><min-revision>`, `<archives><archive><complete>
  <size/><checksum type="sha1"/><url/></complete><host-os/><host-arch/>`. O mesmo `path` aparece mais de uma vez: a
  prévia vem em `channel-2` com `android-sdk-preview-license`, a estável em `channel-0` com `android-sdk-license`.
- Regras: só `channel-0`, não obsoleto, licença `android-sdk-license`, maior revisão (número por número), `host-os`
  windows/linux e `host-arch` x64 (o `platform-tools` não traz arch). Só https em `dl.google.com`, nome de arquivo simples.
- Imagem padrão: `system-images;android-<N>;google_apis_playstore;x86_64`, N inteiro, o maior até um teto que vem de
  parâmetro (padrão 36), conferindo a `min-revision` do emulador.

Pastas (tudo dentro de `raiz`, que o trama passa; ex.: `%APPDATA%/Trama/apk-star`)
- `sdk/emulator`, `sdk/platform-tools`, `sdk/system-images/android-N/google_apis_playstore/x86_64`, `baixados/`, `avd/`,
  `estado.json` (escrito num temporário e trocado). SDK da pessoa (`ANDROID_HOME`, `ANDROID_SDK_ROOT`,
  `%LOCALAPPDATA%\Android\Sdk`, `~/Android/Sdk`) é só leitura: nunca escrever nem apagar nele.

API pública
- `ler_repositorio(xml: &str, base: &str) -> Result<Repositorio, ErroEmulador>` e
  `escolher_pacotes(principal, imagens, sistema, teto_api) -> Result<Plano, _>`: `Plano { licenca: {id, texto, sha256},
  pacotes: Vec<Pacote { id, nome, versao, url, arquivo, tamanho, sha1, destino }>, total_bytes }`.
- `instalar_pacote(raiz, &Pacote, arquivo_baixado, progresso)`: confere tamanho e sha1, abre o zip numa pasta temporária ao
  lado (zip-slip, atalhos, limites; a imagem abre com vários GB: abrir em fluxo) e troca de lugar de uma vez. Falhou no
  meio: o que havia antes continua inteiro. Os zips trazem uma pasta de topo (`emulator/`, `platform-tools/`, `x86_64/`).
- `achar_sdk(raiz, ambiente) -> Situacao` com o que falta, de onde vem cada peça e as versões.
- `checar_computador(raiz, sdk) -> Checagem`: sistema, arquitetura, memória e disco livres (mínimos: 8 GB de memória, 12 GB
  de disco), e a aceleração por `emulator -accel-check` (com prazo). Cada problema: `codigo`, `grave: bool`, `frase`,
  `o_que_fazer`. Virtualização desligada: explicar a BIOS e o recurso "Plataforma do Hipervisor do Windows"; o APK Star não
  pede administrador nem muda o Windows.
- `escrever_avd(raiz, sdk, Perfil)`: escreve `trama.ini` e `trama.avd/config.ini` em `raiz/avd`. `Perfil` tem memória (22%
  da memória, entre 2 e 4 GB), núcleos (metade dos físicos, de 2 a 4), tela (retrato 1080x2400 a 420, paisagem 1920x1080 a
  240), disco de dados e idioma. Valores com quebra de linha são recusados. Não toca no disco de dados se o AVD já existe.
- `Emulador::ligar(raiz, sdk, Opcoes, avisos) -> Emulador`: porta par livre entre 5580 e 5680, servidor do adb próprio
  (porta própria, padrão 5038, para não brigar com o do Android Studio), `ANDROID_AVD_HOME`, `ANDROID_USER_HOME`,
  `ANDROID_SDK_ROOT` e `ANDROID_ADB_SERVER_PORT` só no processo filho. Argumentos em lista, sem terminal. Acompanha a
  saída (últimas linhas guardadas, com teto) e avisa `ligando`, `esperando_android`, `pronto`, `parou {motivo}`. Tenta
  `-gpu auto`, depois um modo por programa; nunca apaga dados para tentar de novo. Um só por vez.
- `esperar_pronto` recebe uma função que pergunta ao adb (quem liga à `star-adb` é o binário). `desligar()`: pede pelo adb
  (`emu kill`) e, no prazo, encerra só o processo que esta sessão abriu. Nunca mexe em emulador de outro programa.
- `apagar_tudo(raiz)`: só o que o APK Star criou dentro de `raiz`, com conferência do caminho.

Testes
- XML pequeno escrito à mão no mesmo formato (não copiar o texto da licença do Google). Zips montados no teste.
- Um `emulator` e um `adb` de mentira (binários de teste da crate) para ligar, cair, travar, demorar e desligar.
- O emulador de verdade não roda aqui (sem virtualização e sem aceite): fica para o computador do dono, e o relatório diz.
