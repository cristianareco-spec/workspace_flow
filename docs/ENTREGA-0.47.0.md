# Entrega da 0.47.0: APK Star

Versão 0.47.0, **publicada em 29/12/2026** a pedido do dono, para o trama se atualizar sozinho.

Pedido do dono em 28/12/2026: um APK Star próprio, dentro do plano tramapify. dev, com o núcleo em Rust e sem depender de programa de outra empresa.

## 1. O que entrou

| Peça | Onde ficou |
|---|---|
| Ficha de um APK | Menu, embaixo de tramapify. dev → **APK Star**. Solte o arquivo e veja nome, versão, em que Android roda, tamanho, assinatura e o que ele pede, com os acessos delicados primeiro |
| Aviso de controle do aparelho | App que pede acessibilidade, leitura de notificações, VPN ou administrador aparece com destaque |
| Programa em Rust | `star/`, montado junto do instalador. O trama confere a impressão dele antes de abrir |
| Editar ao vivo, para quem desenvolve | A tela aberta num Chrome deste computador aparece no Editor de telas, e a mudança vai para o código |
| Instalar, abrir e editar num celular | Está na tela, mas só aparece quando já existe um servidor `adb` rodando. **Em construção** |

## 2. Consertado no caminho

- Editor de telas: trocar o mesmo texto duas vezes antes de salvar perdia a segunda troca. O defeito já existia.
- Editor de telas: digitar de novo o texto original não voltava ao original. O defeito já existia.

- Revisão independente: 13 achados, todos consertados. O mais sério: a ficha dizia que um app não pedia acesso delicado quando ele pedia para controlar o aparelho.

## 3. O que foi conferido

- O programa em Rust: testes no Linux e num Windows de verdade (GitHub), com APKs montados pelos próprios testes.
- O instalador: montado e aberto num Windows de verdade, com o APK Star dentro.
- O trama inteiro, aberto em Linux: ler o APK, ligar num Chrome em tamanho de celular, mudar, salvar e conferir o arquivo no disco.

## 4. O que não foi conferido, e os limites

- Nenhum celular nem Android de verdade. Instalar, abrir e editar num aparelho só foi testado com um aparelho simulado.
- A edição pelo Chrome não foi testada em Windows.
- Os APKs dos testes são inventados. Falta passar uma leva de apps reais.
- O trama mostra o que está escrito no arquivo. Ele não diz se um app é seguro nem confere de quem é a assinatura.
- Usar um APK precisa de um Android. O caminho sem depender de outra empresa está em `docs/PLANO-APK-STAR.md`.
- Os consertos da revisão que ficaram fora da 0.46.0 (`docs/ENTREGA-0.46.0.md`, parte 3) continuam por fazer.
