# Plano do APK Star

Frente separada, no branch `claude/apk-star`. O núcleo é em Rust (`star/`, regras em `star/ESPEC.md`) e o trama fala com
ele por JSON em linhas. Fica na área tramapify. dev.

## O que o dono pediu

- 28/12/2026: um APK Star próprio, ligado ao trama, tendo o ApkStart (MIT) como referência, em Rust. Depois, um iOS Star.
- 28/12/2026: "poder ir editando o apk em tempo real, com conexão ao código", como no Editor de telas.
- 28/12/2026: "ele deve abrir apks em geral, não só o que eu desenvolver": usar APKs no dia a dia e, às vezes, testar os
  que a pessoa criar com as ferramentas do trama.
- 28/12/2026: "ele vai estar dentro do plano tramapify dev". Entra na lista do plano dev, junto da Frota e do Debug, e o
  código fica fechado, sem licença aberta.
- 28/12/2026: "a ideia é que a trama seja independente, que ele não dependa de outros pacotes, ainda mais que não são dele".

## Independência (regra desta frente)

- A pessoa instala o trama e mais nada. Nenhuma função pronta do APK Star pede programa de outra empresa.
- Biblioteca aberta que vai compilada dentro do trama pode, com o aviso de licença junto.
- Sem emulador do Google. `star/ESPEC-EMULADOR.md` fica só como registro do que foi estudado.
- Para falar com o celular, a meta é o nosso próprio cliente em Rust, direto por Wi-Fi, no lugar do programa `adb`.
- Para rodar o app no computador sem depender do Google, o caminho é o Android aberto dentro do trama. É um projeto grande,
  a estudar à parte, e muitos apps não abrem sem os serviços do Google.

## Dois usos, o mesmo núcleo

| Uso | O que a pessoa faz | O que precisa |
|---|---|---|
| Usar | Abre qualquer APK e usa numa janela, com ícone e atalho | Android rodando no computador, ou o celular dela |
| Criar | Testa o próprio app, vê os erros e edita a tela ao vivo | O mesmo, mais o código e um app com depuração ligada |

Para usar um APK de verdade é preciso um Android em algum lugar: emulador, celular ou outro computador. Edição ao vivo só vale para app com o código da
pessoa e tela feita em web (WebView com depuração). App de outra pessoa abre, roda e mostra a ficha; não é alterado.

## Onde o Android roda (a decidir antes de vender)

| Caminho | A favor | Contra |
|---|---|---|
| Emulador do Google | Abre mais apps; imagem com Play Store; traduz app feito só para ARM | A licença do SDK proíbe redistribuir e fala em uso para desenvolver apps. A pessoa baixa e aceita. Uso geral num produto pago pede parecer jurídico |
| Android aberto (AOSP) em máquina virtual | Pode ir junto com o trama, cumpridas as licenças abertas | Sem Play Services e sem tradução de ARM pronta: muito app não abre. Mais trabalho |
| Celular da pessoa, por cabo ou Wi-Fi | Todo app que roda no celular; não pesa no computador | Precisa do celular por perto e da depuração USB ligada |

Os três falam adb, então o núcleo é o mesmo.

**Decisão de 28/12/2026:** o dono não consegue testar o emulador no PC atual, então ele espera (`star/ESPEC-EMULADOR.md`
guarda o desenho). Segue primeiro o que não precisa de Android nem de nada do Google: ler APK, a tela do APK Star e a
edição ao vivo, provada com o Chrome, que fala o mesmo protocolo do WebView.

## Limites que não dependem do trama

- Banco, alguns jogos e apps de vídeo podem recusar emulador. O trama não burla essa checagem.
- O emulador precisa de virtualização ligada no Windows.
- APK é programa de terceiro: mostrar permissões e assinatura antes de instalar, e instalar só com o sim da pessoa.
- Nada de baixar runtime de espelho de terceiros: só da origem, com a soma conferida.
- Nunca apagar os dados de um app sem perguntar.

## Etapas

- [x] 1. Núcleo em Rust: ler APK, falar adb, ligar na tela do app. 241 testes, revisão com 9 achados corrigidos. Ainda não
  foi provado num aparelho Android de verdade.
- [x] 2. Ponte com o trama e a tela do APK Star: escolher o APK e ver a ficha (0.47.0). Instalar e abrir está pronto no código, mas
  sem prova num Android de verdade.
- [ ] 3. (parada) Android no computador: achar o emulador, conferir a virtualização, baixar com aceite, ligar e desligar.
- [ ] 4. Uso diário: janela própria, ícone, atalho, abrir com dois cliques no `.apk`, som, teclado e arquivos.
- [ ] 5. (pela metade: funciona com o Chrome, falta o celular) Criar: edição ao vivo ligada ao código (vem logo depois da 2), erros do app no Debug.
- [ ] 6. iOS Star: app companheiro ou teste por um Mac. App de iPhone não roda no Windows.

## Navegador do trama em Rust (pergunta de 28/12/2026)

Proposta: não trocar o motor. Quem desenha a página é o Chromium, e é nele que está quase todo o peso; reescrever em
Rust a parte do trama em volta dele não muda isso. O Servo, motor em Rust, ainda não abre a web inteira com a mesma
fidelidade. Trocar o Electron por Tauri continuaria usando um Chromium no Windows (WebView2) e perderia peças de que o
Copiloto, o Debug e o Editor de telas dependem. O caminho é medir memória e tempo de abrir, soltar aba parada e passar
para Rust só o que a medida apontar (bloqueio de anúncios, busca no histórico, leitura de arquivos grandes).
