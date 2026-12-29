# Entrega da 0.47.1: segurança e microfone

Publicada em 29/12/2026: https://github.com/cristianareco-spec/workspace_flow/releases/tag/v0.47.1 · instalador: https://github.com/cristianareco-spec/workspace_flow/releases/download/v0.47.1/Trama-Setup-0.47.1.exe

Pedido do dono em 29/12/2026: "Use as skills de segurança, ok? O navegador precisa ser muito seguro". A revisão achou pontos fracos que já estavam nas versões publicadas. Por isso esta versão saiu antes das funções novas do navegador.

**Quem usa a 0.47.0 ou uma anterior deve atualizar.** Não há sinal de que alguém tenha usado esses pontos fracos, mas o trama também não tinha como registrar isso.

## 1. O que mudou para a pessoa

| Onde | Como ficou |
|---|---|
| Microfone e câmera | Funcionam nas páginas, com perguntas separadas. A aba mostra quando estão em uso. Se o Windows estiver bloqueando, o trama avisa e abre a configuração certa |
| Cadeado do endereço | Mostra o que você permitiu a cada site, e deixa mudar ou apagar |
| Certificado digital | Nenhum site recebe o seu sem você escolher |
| Downloads | O trama diz de que site veio, avisa quando é um programa com nome de documento e nunca abre nada sozinho |
| Arquivo `.html` do computador | Abre isolado: não lê outros arquivos e fica sem internet. A barra oferece "Permitir internet neste arquivo" |
| Quadro, card ou backup que vem de fora | Não roda programa sozinho. Página dentro de um card recebido só abre com o seu clique |
| Projeto de outra pessoa | Olhar e gravar não rodam mais programas escritos na configuração do Git do projeto |
| IA | Pergunta antes de abrir endereço que você não escreveu e antes de mandar dados a um serviço conectado. No resto pergunta menos: montar um quadro a partir de um site caiu de 7 perguntas para 1. As chaves dos serviços não ficam mais na pasta de trabalho dela |

## 2. O que muda de costume

- Ao restaurar um backup, os cards de código voltam sem a pasta do projeto. Escolha a pasta de novo.
- Gráfico ligado a uma planilha da internet pede um clique em "Buscar em…" na primeira vez depois da atualização.
- Relatório que usa internet e também arquivos da própria pasta só abre completo no navegador do computador.
- Os ganchos do Git (como o Husky) não rodam nos commits feitos pelo trama. No terminal, continuam.
- Projeto que troca o conteúdo dos arquivos com um programa próprio (filtro do Git que não seja LFS nem git-crypt), ou que assina o commit com um programa escrito na pasta dele, precisa gravar pelo terminal.
- Dentro de um submódulo, aparece só a versão nova dele, e não cada arquivo mexido.

## 3. Consertado no caminho

- Importar um espaço perdia o card de Vendas. O defeito já existia.
- Card com dados malformados não derruba mais o quadro inteiro.
- Download recusado não deixa pedaço de arquivo no disco, mesmo quando o Windows ainda o segura.
- Novidades de um projeto com o histórico refeito na internet: depois de uma recusa, dá para resolver e tentar de novo. Antes, o trama passava a recusar sempre.

## 4. O que foi conferido

- Uma auditoria e uma conferência independentes, com cada ponto fraco provado antes do conserto e testado depois.
- Uma rodada de ataque independente contra os primeiros consertos. No navegador, nada passou. Na IA e no Git passaram alguns casos, consertados em seguida.
- Uso normal comparado com a 0.47.0: chamada com microfone, downloads, abas, 90 leituras seguidas, atualização com os dados antigos.
- Nos testes, uma IA de mentira obedece a tudo que uma página manda: é o pior caso.

## 5. O que não foi conferido, e os limites

- **Os consertos feitos depois da rodada de ataque** (internet no arquivo local, rede interna, espera do certificado e a segunda leva da IA e do Git) só passaram pelos testes de quem os escreveu. Uma segunda rodada independente foi tentada e não rodou.
- Microfone, câmera e chamada usaram aparelhos simulados. Falta uma chamada de verdade, no Meet e no WhatsApp.
- Rede de empresa com senha no proxy foi simulada. Nela, e na leitura com o seu login, uma página ainda pode abrir uma ligação vazia com um endereço interno, sem mandar nem ler nada.
- Projeto numa unidade de rede com letra, como `Z:`, não é reconhecido como sendo da rede.
- O instalador ainda não é assinado, e a atualização automática confia no que está nas versões publicadas no GitHub. Existe uma proposta de atualização assinada com uma chave só do dono, a decidir.
