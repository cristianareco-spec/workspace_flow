# Trama — roteiro do produto

Registro de tudo o que foi pedido, para nada se perder. Marque [x] quando entregar.

## Visão
Planejador de projetos de **qualquer área** (logística, tecnologia, software, implantação de sistemas,
agricultura/hortas/estufas, jardinagem, arquitetura, construção, coberturas e barracas, energia solar,
planejamento de empresas, código, automações e APIs), com gráficos de alto nível (referências:
dashboard de estufa "Greenhouse A1" e "SolarSync"), que ensina como as coisas funcionam e permite
montar e orçar o projeto peça a peça. SaaS self-service: núcleo aberto/grátis, planos Pro e Equipe.

## 0.9 — 3D realista e orçamento
- [x] Vista 3D com motor real (Three.js): luz do sol pela hora, sombras, noite com luminárias, materiais (vidro, ferro, alumínio, madeira, concreto, lona, policarbonato, filme, telha, sombrite).
- [x] Estruturas: estufa, cobertura, pergolado, tenda/barraca, galpão e usina solar no solo — vidro sim/não, perfil (metalon, cantoneira, tubo galvanizado, alumínio, madeira), cor, telhado, laterais, piso.
- [x] Vegetação: tomate, alface, morango, folhagens e flores em fileiras, vasos e bancadas, árvores ao redor; painéis solares e inversor.
- [ ] Bateria e modelos 3D detalhados (GLB com licença livre) — depende da pesquisa (docs/pesquisa.html, item 2).
- [x] Orçamento peça a peça: quantidade, unidade, preço editável, extras, margem/BDI, mão de obra, CSV, planilha no quadro; real/dólar/euro com cotação do dia.
- [x] Planta baixa em 3D realista (modo Realista e Corte na vista 3D), com luzes da casa inteligente.
- [x] IA monta, lê e edita estruturas e orçamentos (tipo estrutura); 5 modelos prontos em "3D e orçamento".
- [ ] Preços reais por região (SINAPI, fornecedores) — depende da pesquisa (item 3).

## 0.10 — Casa 3D em camadas (referências de arquitetura)
- [x] Casa a partir da planta: fundação com armadura, pisos com textura, paredes com acabamento no topo, portas com batente e folha, janelas e portas de correr com caixilho e vidro.
- [x] Móveis feitos por código: sofá, cama, mesa com cadeiras, armário, geladeira, fogão, pia com armários, vaso, box, TV com rack, carro, escada, piscina, árvore; decoração automática (tapete, mesa de centro, quadro, criados-mudos com abajur, pendente, plantas).
- [x] Telhados: laje com platibanda e claraboia em pirâmide, duas águas com oitões, quatro águas, uma água; telha cerâmica, shingle ou metálica; forro e tesouras de madeira.
- [x] Terreno gramado ou bloco de terra em corte; jardim com cerca viva, caminho de pedras, canteiros com flores, árvores e balizadores que acendem à noite.
- [x] Vista explodida (terreno › fundação › pavimento › estrutura › telhado › instalações).
- [x] Instalações: água fria, água quente, gás, elétrica e clima (ar-condicionado) com rotas até cada ponto; abas no rodapé.
- [x] Estilos: realista (dia, entardecer e noite), maquete branca, traço, planta azul com cotas e eixos, zonas coloridas (fundo escuro).
- [x] Rótulos flutuantes com linha guia (cômodos e dispositivos), minimapa da planta (clique leva a câmera ao cômodo), Corte.
- [x] Ficha do imóvel (área, quartos, suítes, banheiros, vagas), custo estimado da obra por padrão (R$/m² editável, real/dólar/euro) e simulador de financiamento (Price e SAC).
- [x] IA escolhe estilo, telhado, telhas, claraboia, terreno, jardim e padrão de acabamento.

### Referências de arquitetura (as 12 imagens) — o que já existe e o que falta
- [x] 1. Painel escuro do imóvel: casa à noite com luzes, abas de instalações (água, elétrica, gás, clima), manhã/tarde/noite, minimapa, quartos/banheiros, calculadora de financiamento. Falta: imóveis semelhantes e galeria de fotos.
- [x] 2. Corte branco sobre papel (maquete + Corte), vidro, escada e piscina.
- [x] 3. Paredes brancas e piso de madeira sobre planta azul com cotas (estilo Planta azul).
- [x] 4. Planta vista de cima com cotas e marcas de eixo (Planta azul/Traço + Vista de cima). Falta: anotações de zoneamento escritas à mão.
- [~] 5. Esboço → meio renderizado → renderizado: há Traço, Maquete e Realista; falta a transição animada entre eles na mesma imagem.
- [x] 6. Vista aérea de casa moderna com platibanda, claraboia em pirâmide, cerca viva, caminho de pedras, canteiros e árvores.
- [x] 7. Casa explodida com telhado, tesouras, paredes, laje e bloco de terra.
- [x] 8. Explodida com armadura na laje, grama e luzes de jardim.
- [x] 9. Tipos de telhado (duas águas, quatro águas, uma água, laje) com telha cerâmica, shingle e metálica. Falta: telhados em L e cruzados num só telhado (hoje cada bloco recebe o seu).
- [x] 10. Casa inteligente com cartões flutuantes ligados por linhas e dispositivos acesos.
- [x] 11. Zonas coloridas translúcidas com pins e rótulos em fundo escuro.
- [ ] 12. Vários pavimentos com dutos e tubulações no topo, vigas e pilares. Hoje: um pavimento, com instalações e tesouras; falta multi-andar, vigas/pilares e garagem em subsolo.
- [ ] Qualidade de foto (modelos GLB, materiais PBR escaneados, reflexos em tempo real) — depende da pesquisa de modelos com licença livre.

## 0.11 — Conexões e ajustes do canvas
- [x] Elementos novos chegam vazios (sem títulos, textos ou linhas de exemplo); o texto de ajuda some quando você digita.
- [x] Texto da nota cresce com o tamanho da nota (tamanho "A" automático; S/M/L/XL continuam fixos).
- [x] Editor de estilo como pop-up ao lado do elemento: nunca cortado, sem barra de rolagem, vira colunas quando falta altura.
- [x] Arquivo conectado (G): Google Docs, Planilhas, Apresentações, Formulários, Drive, Looker Studio, Agenda, Word, Excel, PowerPoint, OneDrive, Teams, Power BI, Notion, Trello, Jira, Figma, Miro, Airtable ou qualquer site — edição de verdade dentro do card; tela cheia; vários ao mesmo tempo.
- [x] Contas conectadas (Google pessoal/Workspace, Microsoft pessoal/365, Notion, Trello, Atlassian, Figma, Miro, Airtable): login na página oficial, o Trama nunca vê nem guarda senha; desconectar apaga a sessão.
- [x] Permissões do navegador embutido: câmera, microfone, notificações e localização só com sua autorização; downloads perguntam onde salvar.
- [x] Usar minha conta de IA (como o OpenBot): Claude Code, Codex (ChatGPT) e Gemini CLI instalados e logados no computador viram opção do chat, com as ferramentas do Trama; link para ver plano/créditos.
- [x] Servidores MCP extras: Google Stitch, GitHub, Notion ou comando local; chaves no cofre do app.
- [x] Guia de uso dentro do app (menu Ajuda) com prints, passos, dicas e ideias.
- [ ] Apps de desktop do Gemini/ChatGPT não compartilham login com outros programas — hoje o caminho é o CLI oficial.
- [ ] Testar login real Google/Microsoft no Windows (contas com bloqueio do administrador podem recusar).

## 0.12 — Horta, sítio e construções (1ª camada de referências)
- [x] Catálogo de 42 plantas (folhas, ervas, raízes, bulbos, frutos, trepadeiras, flores): ciclo, espaçamento, rebrota, vaso mínimo (5–20 L), treliça indicada, sol, altura, rendimento e dica.
- [x] Plantas desenhadas no 3D pela forma real: roseta, cabeça, tufo, raiz, arbusto, tomate com tutor, trepadeira, rasteira, morango, microverdes, flores.
- [x] 12 estruturas novas no estúdio 3D com orçamento: horta em canteiros, oficina com área coberta, celeiro com mezanino, ateliê com estufa, contêiner (fazenda vertical LED ou estufa), captação de chuva com IBC, galinheiro, composteira, lenheiro, adega de raízes, depósito de ferramentas, cabana.
- [x] Detalhes das referências: postes sobre pedra, chapa e sapata, mão-francesa, portas duplas em X, tesoura aparente, lucarna, galpão lateral, mezanino com escada e varanda, treliças (fio, arco, inclinada, trama entre estacas), calhas de morango, torre de ervas, filtro, ladrão, registro de latão.
- [x] Elemento Canteiro / vaso no quadro: desenho isométrico, plantas que cabem, ciclo, colheita pela data de plantio, rebrota, vaso mínimo, treliça e rendimento.
- [x] IA cria estruturas e canteiros novos (tipo canteiro e campos de cada estrutura).
- [x] 19 modelos "Horta e sítio" e tópicos no Guia de uso.
- [ ] Próximas camadas de referências (o dono vai enviar).

## 0.12.1 — Navegador confiável e padrão
- [x] Identidade de navegador comum em todas as sessões (sem "Electron" no User-Agent).
- [x] Login do Google aceito: identidade Firefox só em accounts.google.com (UA, Client Hints e navigator).
- [x] "Entrar com Google/Microsoft" em janela própria (pop-up de OAuth de verdade).
- [x] Trama registrado como navegador no Windows (http, https, .html) e botão Tornar padrão.
- [x] Links de outros programas abrem numa aba (segunda instância e macOS open-url).

## 0.13 — Cena 3D, modo desenvolvedor e painéis estilo jogo
- [x] Cena 3D: catálogo de 49 peças, estúdio (girar, aproximar), estilos traço branco/realista/neon, fundo claro/escuro/transparente, rótulos, áreas e ligações; 11 modelos (usina solar, BESS, comunidade solar, armazém, logística, data center, arquitetura de dados, torre…).
- [x] Elementos de dev: Tela (celular, tablet, computador) com wireframe por blocos, Agente de IA que roda com o Claude/Codex/Gemini logado, Dado para linhagem.
- [x] Ligações com rótulo em pílula (TAP, SWIPE, ABRE) ou número.
- [x] 9 modelos "Dev e produto": cadastro por papel, app, player escuro, desafio numerado, IA de vídeos, tokens com alias, linhagem em raias, pipeline de agentes, roadmap.
- [x] Modo desenvolvedor: escolher a pasta de um projeto e desenhar telas, rotas, ligações, APIs e tabelas (Next, React Router, Expo, SvelteKit, Nuxt, Vue, Angular, Express, Prisma, SQL). Só leitura; abrir o arquivo no editor.
- [x] Widgets anel de meta, ranking, pessoa e cartaz; modo escuro; editor de dados dos widgets; modelos Painel HUD e Cartaz solar.
- [x] Novo espaço pergunta a área (dev, imóvel, solar, logística, dados, horta, geral) e recomenda modelos.
- [x] IA conhece cena, tela_app, agente, dado, widgets novos e rótulos de ligação.
- [ ] Gráficos: matriz de pontos (Site Power / eficiência), previsão do tempo, abas (Live/Dia/Semana/Mês/Ano).
- [ ] Modo dev, próxima etapa: a IA escreve o código nas pastas a partir das telas desenhadas.

## 0.14.0 — Desenvolver ao vivo no quadro (publicada junto com a 0.13)
- [x] Card de Terminal real (pty): Claude Code, Codex, Gemini CLI, Cursor Agent, shell, npm run dev, GitHub CLI; pasta do projeto, prompt pela barra, zoom de letra, tela cheia, histórico salvo só no computador.
- [x] Projeto ao vivo: acompanha a pasta, desenha telas, APIs e tabelas novas ligadas ao card; lista de arquivos alterados, ramo e commits.
- [x] GitHub: pull requests com CI e revisão (GitHub CLI logado ou token no cofre), desenhados no fluxo e ligados às telas que alteram.
- [x] Modelo "Estação de desenvolvimento ao vivo" e recomendação no Novo espaço (Dev e software).
- [x] Lacunas das referências: torre em corte refeita (núcleo em grelha, pele de vidro, andares abertos, cotas), selos com ícone, baterias em cilindro, casa solar com faixa de recursos, logística mais cheia, transição de energia em 3 etapas, painel escuro da casa em arame e widget Tela de mídia.
- [ ] Planta humanizada vista de cima com móveis realistas (referência do penthouse).
- [ ] A IA escreve o código a partir das telas desenhadas (do fluxo para a pasta).
- [ ] GitHub: comentários e checks em linha do tempo; Actions ao vivo.

## 0.15.0 — Elementos das referências, entrada local e equipe (sem servidor, publicada)
Decisão do dono: por enquanto tudo fica no GitHub e no computador, offline. Nada de servidor nem Supabase nesta fase.
- [x] Planta humanizada vista de cima: móveis por tipo de cômodo, piso de madeira, rótulos e medidas (modelo Penthouse humanizado).
- [x] Data center em andares ligados por faixas de cabos (ligação `faixa` nas cenas 3D).
- [x] Verduras e legumes desenhados nos cartazes de horta (widget `cultivos`, mais de 60 desenhos).
- [x] Prancha técnica das estruturas: perspectiva + frente, lateral e planta com cotas em vermelho.
- [x] Foto de fundo (arquivo ou câmera) em cartazes e cenas.
- [x] Marca em um só lugar: logo provisória em `public/brand/logo.svg`; a oficial entra trocando esse arquivo (e `build/icon.ico` para o instalador).
- [x] Tela Entrar: conta do dono na primeira abertura, perfis da equipe, PIN opcional guardado embaralhado (PBKDF2), Sair.
- [x] Papéis locais: Dono (tudo, não pode ser removido), Admin, Editor, Leitor (quadro só leitura).

## 0.20 — Agentes no código, Raio-X e QA (sem servidor, publicada na 0.20.0)

Feito:
- IA lê, busca, edita e roda o projeto pelo quadro, com permissão por pasta numa pergunta protegida e ponto de restauração antes da primeira edição.
- Arquivos de chaves, `.git` e workflows fora do alcance de qualquer agente.
- Card Raio-X: resposta com evidências conferidas contra o arquivo real.
- Card Relatório de QA e roteiro do agente de QA (`docs/QA-AGENTE.md`).
- Conectores prontos para Freefall e REA.

Falta testar em uso real:
- As janelas de permissão e a edição pelo agente dentro do app instalado no Windows.
- Freefall no Windows (prévia) com o Claude Desktop, seguindo `docs/QA-AGENTE.md`.
- REA conectado ao chat do Trama.

Ideias seguintes:
- Lista das permissões ativas em Ajustes, com botão de revogar (a ponte `agente:lista` e `agente:revogar` já existe).
- Achado de QA virar tarefa no cronograma com um clique.
- Raio-X de uma tela ao vivo (rede e eventos da página), além do código.

## 0.19 — Workspace de programação (sem servidor, publicada na 0.19.0)

- Feito: leitor de projeto assíncrono com progresso; quadro rico do projeto; cards Arquivos, Editor de código e Sessões na nuvem; pré-visualização em localhost; Expandir e alça de tamanho; cronograma em duas colunas; minimapa novo; marca do React Flow escondida.
- Não testado: app Windows instalado, `github:branches` com conta real, `claude --teleport` no terminal do card.
- Feito depois: ícones reais das linguagens, diff por arquivo nas sessões, Git no card de arquivos (commit e envio com confirmação) e chaves do `.env`.
- Feito depois: editor com várias abas, pastas ao lado, abrir/criar pelo nome, autocompletar por palavras.
- Feito depois (oficina de código): dividir o editor, ir para a definição e autocompletar por índice de símbolos, renomear e apagar, depurador JS/TS, "o que mudou" com desfazer por arquivo, pontos de restauração.
- Feito depois (edição visual): selecionar elementos na tela real (localhost), ajustar com o mouse e salvar na regra CSS; celular/tablet/desktop.
- Não testado: depurador e edição visual dentro do app Windows instalado (testados com Node puro e no navegador); edição visual num projeto real com Vite/Next.
- Limites: o índice de símbolos é por padrões de texto, não um language server (não entende tipos); depurador só JavaScript/TypeScript; a edição visual grava sozinha só em arquivos CSS, no resto entrega o pedido à IA.
- Feito depois (central de nuvem): ambientes da Vercel, Cloudflare e GitHub; telas publicadas no quadro; base do Supabase só leitura com alteração confirmada; edição direta no GitHub por ramo; botão Rodar.
- Não testado com contas reais: Vercel, Cloudflare e Supabase foram testados com respostas simuladas (formato das APIs conforme a documentação pública). Gravar no GitHub só foi testado simulado.
- Feito depois: Google Cloud Run (conta de serviço, só leitura), telas com endereço variável (campo de exemplo), mais tipos de sistema na lista de telas (React Router, Vue, Angular, Django, Laravel, Rails, Flask, FastAPI, Expo, HTML), edição visual em prévias publicadas gravando no ramo do GitHub, abrir pull request e juntar no principal pelo card.
- Limites: conexão por token colado (não é o login com um clique dos conectores do ChatGPT/Claude, que exige registrar o Trama como aplicativo em cada serviço); o token do Supabase vale para a conta inteira (a trava de só leitura é do Trama); a edição visual em prévia só acha a regra quando o nome da classe na tela é o mesmo do arquivo de estilo (Tailwind e CSS Modules vão para a IA); produção nunca é editada.
- Depois (nuvem): logs de publicação e de erros, login por OAuth, Neon/Postgres direto, comparar staging e produção lado a lado.
- Depois: language server de TypeScript, trocar de ramo e puxar (pull) pelo card, edição visual gravando classes do Tailwind, arrastar para mover elementos.
- Limite conhecido: não há API pública para ler a conversa de uma sessão do Claude Code na nuvem; o acompanhamento é pelos ramos no GitHub.

## 0.19 — Painel de operação com alertas (sem servidor, publicada na 0.19.0)

- Widget `operacao`: placas com valor, alerta na que está abaixo do esperado, cartão com ação e Criar tarefa ligada ao painel. Modelo "Painel de operação do plano".

## 0.18.0 — Interface nova, integrações, CRM de vendas e dia a dia (sem servidor, publicada)

- Tela de integrações com permissões claras; barra lateral recolhível; abas de espaços; menu do botão direito; janela Configurar card; conversa com a IA flutuante; movimento geral.
- CRM: HubSpot e Pipedrive só leitura (testados contra respostas falsas, não com conta real), Notion como CRM. Salesforce fica para depois (hoje: CSV ou MCP).
- Cards do dia a dia (resumo, linha do tempo, hábito, calendário) e modelos de vendas e de direção de arte.
- Funil sem moldura de card.

## 0.17.0 — Conversas, avisos, dados reais, gestão de projetos e automações n8n (sem servidor, publicada; inclui a 0.16)

- [x] Painel Conversas com 14 serviços em sessão isolada; Abrir no Chrome (o Electron já é Chromium e segue atualizado)
- [x] Avisos na tela: mensagens (ponte de notificação do próprio site) e deploys do GitHub Actions; prévia, som e serviços em Ajustes
- [x] Card de base do Notion e lista do ClickUp (status e nova tarefa)
- [x] Fontes de dados: Meta Ads, Google Ads, ClickUp, CSV e Do quadro; gráfico vazio avisa "Sem dados"; gráfico Rosca
- [x] Modelos de gestão: condomínio, obra, arquitetura e software; acabamento dos cards
- [x] Automações com o n8n: passos no quadro, conversão quadro ↔ n8n (com IA e Sim/Não), API pública (criar, atualizar, ligar, execuções, webhook), card do fluxo, modelos, avisos de falha, MCP do n8n
- [ ] Testar Meta, Google Ads, ClickUp e n8n com contas reais (precisa das chaves da pessoa)

## 0.16 — Área de marketing (sem servidor, publicada na 0.17.0)
- [x] Área Marketing no Novo espaço com 8 modelos: estratégia completa, estrutura de gestão, funil e metas, personas e jornada, plano de 90 dias com calendário, automações, plano de campanha e painel escuro.
- [x] Assistente de estratégia: 8 perguntas e o quadro sai montado, com metas calculadas por segmento (funil, valor dos clientes, CAC, retorno, verba por canal).
- [x] Elementos novos: funil (conversão automática), persona e calendário de conteúdo por canal.
- [x] O chat do Claude monta a mesma estratégia (ferramenta `montar_estrategia_marketing`).
- [ ] Próximo: ligar o painel a dados reais (Meta Ads, Google Ads, GA4) quando houver servidor; testes A/B registrados no quadro.

## Depois — com servidor (adiado por decisão do dono)
- [ ] Contas na nuvem: e-mail e senha, Google, link mágico, "esqueci a senha"; o dono definido no servidor.
- [ ] Organização com convite por e-mail e link; planos (Grátis, Pro, Equipe) com limites.
- [ ] Registro de atividades; espaços na nuvem com permissão por espaço; edição em tempo real; pagamento.

## 0.18 — Mapear sistemas
- [ ] Colar um link e o Trama traz o site em várias abas, com cada parte explicada (abas, botões, detalhes, tecnologia).
- [ ] Login do próprio usuário no navegador embutido (autorizado por ele); percorre as telas, captura, zoom, clicável, explicações por módulo; planejar rota e próximas páginas.
- [ ] Explicar como uma IA, automação, API ou código funciona (fluxo e conexões).
- [ ] Senha nunca guardada pelo Trama; só a sessão do navegador local.

## 0.19 — Proteção do código
- [ ] Núcleo open source básico; funções Pro no servidor.
- [ ] Proteção contra cópia: código ofuscado/compilado, instalador assinado, verificação de integridade.

## Já entregue
- 0.1–0.7: canvas, IA (Claude/ChatGPT/Gemini/MCP), navegador, tela ao vivo, copiloto, diagramas, plantas.
- 0.8: cards ricos, hub, apps, grupos, pins, widgets, ligações com estilo, botões +, vista 3D isométrica, casa inteligente.
- 0.9: motor 3D realista, Estrutura 3D com estúdio e orçamento em três moedas, planta em 3D realista.
- 0.10: casa 3D em camadas, estilos de prancha, vista explodida, instalações, custo da obra e financiamento.
- 0.14: terminal de verdade, projeto ao vivo e GitHub no quadro.
- 0.12–0.13: horta e sítio, navegador confiável, Cena 3D, modo desenvolvedor, painéis estilo jogo e Novo espaço com modelos.
- 0.11: elementos vazios, nota com texto automático, editor em pop-up, arquivos conectados (Google, Microsoft, BI, Notion, Trello), contas, IA com a sua conta, MCP extras e Guia de uso.
- 0.12: catálogo de plantas, 12 estruturas de horta e sítio no 3D, elemento Canteiro, 19 modelos Horta e sítio.

## 0.21 — Correções do QA (publicada na 0.21.0)

Feito:
- Editar visual grava no estado certo, mostra a prévia e desfaz no código.
- Rodar confere Node, gerenciador, dependências e porta antes de subir; falha aparece como falha.
- Raio-X sem ruído de arquivos de trava e com a linha em destaque.
- Conector pelo meio do card, seta que liga ao soltar no card, Checklist editável, busca no Criar aqui.
- Lista de status, nota longa, colar repetido, aviso ao apagar, Enquadrar, janela estreita e quadro vazio.
- Tela inicial com exemplos marcados e atividade real; Ajuda com busca e cinco tópicos novos.

Ficou de fora desta rodada:
- Ícone de "não pode ligar" (não foi preciso: todo card aceita seta).

Falta testar em uso real:
- Tudo acima no app instalado no Windows: diagnóstico do Rodar sem pnpm, seletor de pasta abrindo na última pasta, Desfazer no código.

## 0.22 — Espaço de dev pronto (publicada na 0.22.0)

Feito:
- Abrir o projeto monta Arquivos, Editor, Terminal, Interface e Raio-X na mesma pasta.
- Rodar acerta a porta do card de Interface; cards de dev novos herdam a pasta.
- A IA cria o card de interface (tipo `interface`).

Falta testar em uso real:
- Abrir uma pasta de verdade no app do Windows, clicar em Rodar e ver a Interface carregar.

## 0.45.0 — Conserto automático: quebrou, o próprio agente arruma (publicada)

Pedido do dono em 25/12/2026: o Debug acha, o agente conserta e o trama confere sozinho. É a fase 2 da Frota.

- [x] O agente termina e o trama roda os testes do projeto numa cópia à parte. A falha volta para ele, até 3 vezes.
- [x] Só vai para o agente o que ele quebrou: o trama testa também a versão sem o trabalho.
- [x] A pessoa liga por projeto e vê os comandos antes. O que publica, instala ou mexe em banco não roda sozinho.
- [x] Cartão, detalhe, conversa e Workspace mostram o andamento. A pergunta de juntar conta o resultado.
- [x] No Debug, juntou o conserto: o trama abre as mesmas telas sozinho e diz se o problema sumiu. Continua, um clique manda de novo.

Ficou para depois:

- [ ] Conserto pelo GitHub: a falha da verificação e os comentários do pull request voltam para o agente daquele trabalho.
- [ ] Contar o resultado da conferência no resumo que a IA do trama lê da Frota.

Entraram junto, pedidos pelo dono enquanto usava o trama (25/12/2026):

- [x] Debug: nome comprido de tela não cai mais por cima do vizinho.
- [x] Navegador: nenhum botão embaixo dos botões da janela no monitor grande.
- [x] Navegador: a janelinha de "Entrar com…" abre, e link de outra aba funciona nas conversas, nos cards e na gaveta.
- [x] Navegador: quando o Google recusa a entrada, o trama explica e oferece o navegador do computador.
- [x] Navegador: o endereço digitado não some enquanto a página carrega.

Próximos pedidos do dono, na ordem combinada (25 e 26/12/2026):

1. Na 0.46.0 (publicada):
   - [x] Botão "Navegador" na tela dos espaços, ao lado da busca, com as abas abertas à vista também dentro do espaço, e uma página inicial própria.
   - [x] O trama vê quando o repositório clonado tem novidade no GitHub e atualiza sem clonar de novo. Mostra os pull requests e leva as telas novas para o workspace.
2. Na 0.47.0, passou na frente a pedido do dono (28/12/2026):
   - [x] APK Star: ler um APK e mostrar a ficha dele, com o núcleo em Rust, no plano tramapify. dev (`docs/PLANO-APK-STAR.md`).
   - [x] Editar ao vivo uma tela aberta num Chrome deste computador.
   - [ ] Usar, instalar e editar num Android de verdade, sem programa de outra empresa.
   Na 0.47.1, antes das funções novas do navegador: segurança e microfone (`docs/ENTREGA-0.47.1.md`).
   - [x] Revisão de segurança do app e consertos.
   - [ ] Atualização assinada com uma chave só do dono (a decidir).
   - [ ] Trocar `file://` por um endereço próprio do app, levando os dados guardados.
   Na 0.48.0, passou na frente do navegador a pedido do dono (29/12/2026): o elemento Jornada (`docs/ENTREGA-0.48.0.md`).
   Na 0.49.0, as Conexões da IA por MCP, pedidas em 26/12/2026 (`docs/ENTREGA-0.49.0.md`).
   - [x] Papéis nas raias, fases nas colunas, passos e setas que se arrumam; texto simples de ida e volta; modelos prontos.
   - [x] A IA cria, lê e muda uma parte só da jornada.
   - [x] Conferir no app do Windows e tirar a foto do tópico do guia.
   Na próxima:
   - [x] Os consertos da revisão que ficaram fora da 0.46.0, na 0.48.0 (`docs/ENTREGA-0.48.0.md`, parte 2).
   - [ ] Conexões MCP para as ferramentas que o trama conecta, e para as de desenvolvimento, como Vercel e Supabase. Só leitura no começo, e a pessoa libera o resto.
3. Sessão ao vivo: acompanhar no workspace um agente que está trabalhando fora do trama, com arquivos, código, terminal e fios em movimento.
   - [ ] Neste computador, ao vivo. Na nuvem, pelo que o GitHub mostra: não há API pública para ler os passos de uma sessão do Claude Code na nuvem.
4. O navegador para a pessoa e para a IA:
   Pedido em 29/12/2026, adiado para depois da Jornada:
   - [x] Microfone funcionando nas páginas (0.47.1).
   - [ ] Perfis, cada um com a sua conta do Google.
   - [ ] Cores do navegador separadas das cores do trama.
   - [ ] Aba anônima e pesquisa anônima.
   - [ ] Grupos de abas, e um grupo trancado com senha para guardar pesquisas e páginas.
   - [ ] O que os navegadores de IA têm, com Rust onde fizer diferença.
   - [ ] A IA lê a página como lista de elementos e acerta de primeira, com as ideias do Freefall (código aberto, MIT).
   - [ ] Trabalhar no Chrome da própria pessoa, com a permissão dela a cada conexão. É o caminho para o Google aceitar a entrada.
   - [ ] Detector de arquivos: um número no navegador diz quantos vídeos, imagens e arquivos a página tem.
   - [ ] Baixador rápido em Rust: partes ao mesmo tempo, pausar e continuar, fila, vídeo em pedaços e torrent. Vídeo protegido e YouTube ficam de fora.
   - [ ] Bloqueador de anúncios e favoritos em pasta com senha.
   - [ ] Auditoria de segurança em cada etapa do navegador, antes de publicar.
5. [ ] Google Workspace dentro do trama: Drive, Docs, Planilhas, Apresentações, Gmail e Agenda.
6. [ ] Trama Bots: programa próprio, com identidade própria, começando pela ilha de avisos no Windows.

## 0.44.1 — As quatro pendências da lista (publicada)

Pedido do dono em 25/12/2026: fazer o que estava anotado como limite, e publicar.

- [x] Versão web: recarregar dentro de um espaço não deixa mais a página em branco.
- [x] Contas do navegador do trama cifradas no disco, sem ninguém precisar entrar de novo.
- [x] As últimas caixas do Windows saíram: as licenças aparecem numa camada do trama que só a pessoa responde.
- [x] Fotos antigas do guia tiradas de novo, com as telas de hoje.
- [x] Novelos: o agente do trama lê a ficha do cartão Casa.
- [x] O que as fotos mostraram: o projeto da pessoa abre com os números dele, escolher um card não mexe no que está dentro, e os cards cujos estilos brigavam entre si.

## 0.44.0 — Debug: cada tela do sistema, e o que está quebrado nela (publicada)

Pedido do dono em 24/12/2026: entrar num sistema, mapear todas as telas no workspace, caçar o que está quebrado em cada uma e acompanhar a saúde de tela, interface e API, com segurança, para a pessoa e para a IA.

- [x] A pessoa entra na página do próprio sistema (neste computador ou de teste). O trama abre cada tela, com a animação de tramar, e cada uma vira uma aba com foto e saúde.
- [x] Caça em cada tela: erro no programa, pedido que falhou, link que não leva a lugar nenhum, imagem quebrada, texto cortado, demora, chave secreta à mostra. Cada problema tem prova, lugar na foto e, quando dá, a linha do código.
- [x] Conserto pela Frota e conferência das mesmas telas depois: resolvido, novo, continua.
- [x] A API do sistema: lê a descrição (OpenAPI, Swagger, Postman), confere cada chamada que só busca dados e mostra a saúde ao lado das telas.
- [x] Segurança: só leitura, senha nunca lida, resultado cifrado neste computador ou só na memória, produção só com a palavra da pessoa.
- [x] Caminho da IA: ela lê o sistema inteiro em pouco texto, propõe o conserto e confere, com a licença da pessoa por sistema.
- [x] Ícone próprio do Debug, no estilo do trama, e o logo do agente se mexendo na aba que ele conserta.
- [x] Duas revisões independentes, uma pela segurança e outra pelo acerto: 32 achados, todos consertados, com testes novos.

Ficou para depois:

- [ ] Telas a que só se chega apertando um botão: gravar enquanto a pessoa navega, ou uma IA que aperta com licença.
- [ ] Telas do código que nenhum link abre: juntar a leitura das rotas do projeto com a passada.
- [ ] As chamadas da API como abas no quadro, com fio até as telas que usam.
- [ ] Conferir sozinho de tempos em tempos, e avisar quando uma tela boa quebrar.
- [ ] Olhar também na largura de celular (depois da validação do app de celular).
- [ ] Levar o conserto para produção: hoje segue o caminho que já existe (juntar na Frota e publicar).

## 0.43.0 — Telas do projeto: Editor de telas, parte 2 (publicada com a 0.44.0)

- [x] O leitor do código acha as telas (Next, React Router, Remix, Vue Router, TanStack Router, Nuxt, SvelteKit e sites em HTML simples) e cada uma vira um cartão, na aba Telas do projeto por dentro.
- [x] Endereço certo em cada tipo de projeto: arquivo de rotas do React Router 7, molduras e pastas de rota do Remix e do TanStack, pedaços paralelos e janelas que interceptam do Next. Redirecionamento e página de erro não viram cartão.
- [x] Projeto sem rotas no código: a entrada vira o cartão `/`, e a tela achada só pela pasta aparece marcada "sem endereço", sem retrato. O trama não inventa endereço pelo nome do arquivo.
- [x] Retrato de cada tela, tirado por uma janela que ninguém vê, só em endereços deste computador. Renova sozinho quando o código muda.
- [x] Endereço com código (`/pedido/:id`): exemplo tirado do próprio código, ou escolhido pela pessoa e guardado só neste computador.
- [x] Do cartão para o Editor de telas, o código, o mapa e o pedido a um agente. Aviso de uma vez nas Pastas: "Achei N telas neste projeto."
- [x] A IA lista as telas e abre uma no editor, só com a licença de ler o projeto. Não roda o projeto, não recebe o exemplo digitado nem as fotos.
- [x] Login feito no Editor de telas vale para os retratos (a mesma sessão, só das páginas do projeto). Tela de sair fica sem retrato.
- [x] Páginas do projeto só ganham câmera, microfone, avisos ou localização com a palavra da pessoa. Página embutida só entra em três sessões.
- [x] Projeto parado com o terminal aberto: a janela diz que parou, mostra "Ver o terminal" e acorda sozinha quando o projeto volta.

Ficou para depois:

- [ ] Renovar sozinho os retratos depois que a pessoa entra pelo Editor de telas (hoje ela clica em "Atualizar").
- [ ] A IA abrir uma tela na cópia de uma tarefa (hoje ela trabalha no projeto), e os fios entre os cartões mostrarem o sentido.
- [ ] Fios em páginas Vue e Svelte (os links escritos no modelo da página), e telas de projetos Astro e Angular.
- [ ] O seletor "Ir para outra tela" do Editor de telas passar a usar o leitor novo (hoje usa o da parte 1).

## 0.42.1 — Ajustes pedidos pelo dono antes da parte 2 (publicada com a 0.44.0)

- [x] Pergunta de "Descartar" da Frota e de "Fechar sem salvar" no visual do trama, sem a caixa do Windows e sem texto cortado.
- [x] Janela "Modelos prontos" com o mesmo visual do "Criar aqui".
- [x] Barra lateral reorganizada: IA, conversas, comentários, sino e tema no alto de toda tela. A lua vira sol, com passagem suave de um tema ao outro.
- [x] Frota: falar com o agente pela conversa da tarefa (com fila enquanto ele trabalha), cartão que estica, letra maior e ícone do agente se mexendo.
- [x] Editor de telas: esticar e mexer com mais conforto, e um caminho para a IA mexer como prévia, sem salvar.
- [x] Revisão independente da conversa da Frota, com os achados consertados (fila grande, entrega que falhou, ordem dos recados, rolagem e foco).

Pedidos do dono em 24/12/2026, ainda sem data:

- [ ] Ligar por MCP ou por chave: Notion, Vercel, Supabase, Google Cloud, Firebase, ChatGPT, Codex e Gemini (com geração de imagem para arrastar para a tela).
- [ ] Biblioteca de estilos prontos dentro do Editor de telas (entra na parte 3).
- [ ] Avisos dos agentes por fora do trama, no alto da tela do computador.
- [ ] App para Mac e para Linux. Celular só depois da validação.
- [ ] Reuniões: levar para o trama o que o agente ouviu numa reunião.
- [x] Quadro comum com muitos fluxos ficava lento no zoom (relato do dono). O valor do zoom morava na raiz do quadro, e cada passo refazia a aparência de tudo: 2.353 dos 2.358 elementos. Agora mora só na visão geral das fases, a única que usa: 2 por passo. Num quadro com 192 elementos e 356 ligações, de 23 para 54 quadros por segundo. Teste: `tests/zoom-leve-0.43.mjs`.
- [x] Porta ocupada por outro programa: "Tentar de novo" não rodava nada depois de liberar a porta. Achado na rodada do Windows e consertado. Teste: `tests/terminal-porta-0.43.mjs`.
- [x] Outras caixas do Windows que ainda apareciam: confirmações de Novelos, Espaços, Ajustes e cards de código, e os pedidos de permissão dos agentes (0.44.1).
- [ ] Mover e reordenar partes da tela arrastando, no Editor de telas.

## 0.43.0 — Puxar o fio e história do quadro (publicada com a 0.44.0)

Estudo do archify a pedido do dono: trazer a ideia, com acabamento e elementos do trama.

- [x] Puxar o fio: alcance de um elemento (de onde vem, aonde leva) e o caminho até outro, com o novelo desenrolando a lã.
- [x] História do quadro: sugerida, editável, guardada, contada em "Apresentar" e escrita pela IA (`contar_historia`).
- [x] A página do espaço exportada conta a história, sem internet e com senha.

Ficou para depois:

- [ ] Vídeo da história, para mandar no WhatsApp e nas redes.
- [ ] Saúde do código no "Por dentro": peças que dependem uma da outra em círculo e arquivos de que tudo depende.
- [ ] Os novelos também escreverem histórias, quando o "Desfazer" deles cobrir isso.

## 0.42 — Editor de telas (em construção)

Mexer na interface com a mão, vendo o código mudar ao lado, e salvar sem a IA no meio.

- [x] Parte 1, mexer e salvar (publicada na 0.42.0): clicar num elemento da tela real, esticar, mudar espaço, cor, degradê, sombra, borda e texto. O trama acha a linha do código, mostra a mudança ao lado e grava só ela. Abre como janela solta no workspace da Frota, com o código ao lado ou em outra janela. Detalhes e provas em `docs/ENTREGA-0.42.md`.
- [x] Parte 2, telas sozinhas (0.43.0, publicada com a 0.44.0): ao trazer um projeto, o trama acha as telas no código e cada uma vira um cartão do workspace, na aba Telas do projeto por dentro. Com o projeto no ar, uma janela que ninguém vê tira o retrato de cada tela, só em endereços deste computador. Do cartão sai o Editor de telas, o mapa, o código e o pedido a um agente. A IA lista as telas e abre uma no editor, sem rodar nem mudar nada. Detalhes e provas em `docs/ENTREGA-0.43.0.md`.
- [ ] Parte 3, peças e IA: cartões, botões e modelos prontos, combinações de cor e sombra, opções da IA ao vivo na tela, os estados (carregando, vazio, erro, pronto) e "Achar erros" (texto em cima de texto, texto cortado, pouco contraste, espaço desigual).
- [ ] Parte 4, o sistema inteiro: juntar "Mapear sistema" (0.32) e "Tela por tela" dos Ambientes (0.19) no Workspace da Frota, com cada tela ligada ao arquivo que a faz.

Pedidos do dono em 23/12/2026, ainda sem data:

- [ ] Skills de design para os agentes: Claude, Codex, Cursor e os outros recebem um caminho pronto para criar telas bonitas, e o conteúdo do trama (cards, textos, fluxos) pode virar tela.
- [ ] Navegador para agentes: a IA lê a página aberta no trama como uma lista de elementos e clica, preenche e digita certo na primeira vez. Regra para toda tela nova: uma porta para a mão e outra para a IA.
- [ ] Ligar qualquer agente ou bot de fora na Frota, com as mesmas regras de permissão.

## 0.41 — Frota (publicada na 0.41.2)

Feito:
- Agentes em paralelo (Claude Code, Codex, Cursor, Antigravity e GitHub Copilot), cada um numa cópia do projeto, com quadro ao vivo, permissão por comando e junção só com a aprovação da pessoa.
- Workspace da Frota: teia ao vivo, fios que mostram o estado, cartões que abrem no lugar, em janela ou por dentro, edição e terminal na cópia do agente.
- Projeto que já existe abre com partes, linguagens e total de linhas.
- Card da Frota em qualquer espaço e no quadro do projeto de código.
- IA do Trama olha, dá parecer e propõe tarefas.
- Conversa com a IA ao lado do Workspace: o quadro, a barra e as janelas se arrumam no espaço que sobra.
- Carregamento "tramando".
- Todo título com conteúdo embaixo ganha uma marca.
- Várias assinaturas juntas: cada tarefa com um agente, e outro continua quando o limite de um plano acaba.
- Conversa da tarefa em balões, que não se perde, e permissão lembrada por projeto.
- Agentes em dia: aviso de versão nova e um botão para atualizar todos.
- Primeira abertura: uma pergunta, a preparação dos agentes e o projeto trazido de um repositório, de uma pasta ou do zero.
- Ferramentas e agentes com logo de verdade; menu Criar aqui com o retrato de cada card.
- Kit do app: planos, guarda, carregamentos e os personagens de pelúcia; plano tramapify. dev com a logo animada.
- Jeitos de trabalhar: onze estratégias de uso na Ajuda.

Falta testar em uso real:
- No Windows, com cada um dos cinco agentes logado: começar, permitir, ajustar, juntar e continuar depois de fechar o app.
- Um projeto grande (mais de mil arquivos) com três agentes ou mais.
- A entrada na conta do Google pelo navegador do trama.
- O botão de atualizar os agentes, no Windows e no Mac, com versões novas de verdade.
- Os personagens num computador com placa de vídeo.

Pequenos acertos vistos na revisão (já eram assim antes da 0.41):
- [ ] Rede da empresa em 1024 px: o campo de endereço passa da borda.
- [ ] Ajustes em 1024×640: a página inteira rola 20 px.
- [ ] Nota com subtítulo de duas linhas: uma linha fica em cima da outra. Nota alinhada à direita: as bolinhas da lista ficam na outra ponta.
- [ ] CRM, aba Hoje, até 1100 px: o nome do cliente fica solto no meio do cartão.
- [ ] Documento e importação do pipe em 1024 px: o conteúdo largo aparece cortado.
- [ ] Criar novelo: os botões de modelo pronto estão sem estilo.
- [ ] Menu lateral: a marca de seleção desliza mesmo com "menos movimento".
- [ ] Espaços e Tela ao vivo em 1024 px: os filtros e a barra de endereço ficam apertados.
- [x] Versão do navegador: recarregar a página dentro de um espaço mostrava a tela em branco. Consertado na 0.44.1.

Próximas fases da Frota:
- [x] Fase 2, conserto automático: quando o teste falha, o agente recebe o erro e tenta de novo, com limite (0.45.0). Falta a parte do GitHub.
- [ ] Fase 3, chefe: o Mestre de obras divide o pedido e o Fiscal revisa antes de chegar em você.
- [ ] Fase 4, o nosso a mais: aprovar vendo a tela antes e depois.
- [ ] Depois: acompanhar pelo celular e rodar na nuvem.

## 0.41 — Projeto de casa peça por peça (publicada na 0.41.2)

Feito:
- Desenho livre da casa: esticar paredes e cantos, cômodos com medida digitada; portas, janelas, escadas, pilares e móveis arrastados do catálogo com preço; telhado marcado em dois cantos.
- Cômodo como peça: dez prontos no catálogo, com o preço real nesta casa; levar, girar, copiar, medir e apagar o cômodo inteiro.
- Regras de projeto nas portas e na escada: por onde se entra em cada cômodo, para que lado a porta abre, espaço para começar e chegar, caminho livre entre as portas, janela onde a pessoa fica, porta livre de móveis. O que foge disso aparece em "Falta conferir".
- Custo ao vivo por peça, por etapa e por cômodo, com material e mão de obra; preços trocáveis na tela ou por planilha; comparação com CUB e SINAPI.
- Telhado, pilares e vigas acompanham as paredes. A viga cresce com o vão, e a sala aberta e a entrada da garagem ficam sem pilar no meio até 6 m (teto a 2,70 m ou mais).
- Tela de toque: botões e campos do tamanho do dedo, no celular (de pé e deitado) e no tablet; dois dedos dão zoom, e puxar perto da parede já estica.
- Teclado e leitor de tela: o foco segue a peça escolhida e cada mudança de valor é dita uma vez.
- Puxar as peças direto no 3D, pelas alças; a janela também sobe e desce. Lado a lado, o 3D cresce enquanto a parede é esticada na planta.
- Recado na hora quando uma mudança tira um cômodo da conta, com o nome dele e como voltar. Com mais de um pavimento, cada aviso diz de qual é.
- 3D igual à conta: telha, cumeeira, empena, mureta, piso e vão da escada têm a mesma medida nos dois. O telhado fecha em casa em L, T, U e H, e nas de parede inclinada um aviso diz quanto ele passa. A casa inteira cabe na tela em qualquer aparelho.
- Criar o projeto pelo celular: dedo parado no fundo do quadro abre o menu. A imagem exportada do quadro leva a planta ou a foto do 3D, como está no card.
- Nada se perde: a última mudança é guardada ao fechar, e o app avisa quando o navegador não consegue gravar.
- 3D da casa em camadas, lado a lado com a planta. Card no quadro, 2 modelos na galeria, planta do quadro vira projeto, IA cria e muda a casa.

Falta testar em uso real:
- No app instalado (Windows).
- Conferir os preços com uma cotação da sua região.

Depois:
- [ ] Tela de celular: fora do escopo por agora. O que já existe continua valendo, sem trabalho novo; acabamento e teste no aparelho ficam para outro momento.
- [ ] Foto da planta no fundo, com escala, para desenhar por cima.
- [ ] Escolher várias peças de uma vez para mover ou apagar.
- [ ] Terreno com desnível e corte de terra no custo.
- [ ] Exportar para outros programas de projeto (DXF e IFC).
- [ ] Telhado que acompanha parede inclinada.
- [ ] Andar por dentro da casa, na altura dos olhos.
- [ ] IA mexendo numa parede ou porta de cada vez, sem reenviar os cômodos.
- [ ] Mais de um cenário da mesma casa, lado a lado, para comparar custo.
- [ ] Preços por fornecedor e por cidade.
- [ ] Avisar quando o mesmo espaço está aberto em duas abas: a última a gravar vence. Vale para o app todo.

## 0.41 — Planos com o guarda, pelúcia nova e mutirão (publicada na 0.41.2)

Feito:
- Kit de planos aplicado nos lugares do mapa, com a cobrança desligada (`docs/PLANOS.md`).
- Travas só na criação; o que já existe continua abrindo, editando e exportando. A IA também respeita o plano.
- Licença assinada conferida offline (`scripts/licenca.mjs`), do plano trama ou do tramapify. dev.
- A pelúcia do guarda em todos os novelos (`src/three/pelo.ts`), com objeto, jeito e humor por ofício, e o desenho simples refeito.
- Sem placa de vídeo, o 3D sai de cena sozinho em vez de travar.
- Janela estreita: em Espaços nada fica cortado (filtros, botões e atividade); no quadro, o minimapa sobe para cima da barra. "Criar novelo" fica sempre à vista.
- Ícone novo do app ("t." no coral), gerado por `scripts/icone.mjs`.
- Orquestração de agentes (`docs/PLANO-ORQUESTRACAO.md`): motor e telas prontos (mutirão, receitas e rituais), com um fio por ajudante e a malha da entrega.
- Avisos de aprovação numa faixa fina, embaixo e no meio da tela, longe do botão de fechar. Dizem tudo o que vai ser gravado antes do seu "Permitir", e não tapam o campo em que você escreve para a IA.
- O campo da conversa com a IA cresce com o texto (antes só a última linha aparecia).
- Novelos andando pelo sistema: saem do card, rolam até o que estão lendo ou mudando de verdade, correm até o aviso quando precisam de você e voltam. Substitui o cursor de novelo da 0.37.
- O painel da etapa continua aberto, com o que você digitava, quando um novelo muda outro elemento do quadro (antes fechava e perdia o texto).

Modo dev, por dentro de um projeto (decidido pelo dono em 23/12: uma tela só, a da Frota):
- "Ver por dentro" do projeto tem quatro jeitos de ver: Pastas (quem usa quem, com os agentes em cima do que mexem), Mapa (qual tela chama qual API e em que dado ela mexe), Dados (quem lê e quem grava) e O que mudou. O da tarefa mostra cada passo do agente. **Não criar outra tela "Por dentro".**
- Cada ligação traz o arquivo e a linha. Dá para trocar entre o código do projeto e a cópia de cada agente, buscar, percorrer passo a passo e pedir uma mudança ali.
- O mapa se refaz sozinho quando o código muda, com o de antes na tela até o novo chegar, e só com alguém olhando. No modo leve, só avisa.
- O leitor só lê: nunca roda o projeto nem abre o `.env`. Da cópia de um agente a tela só conhece o nome (`frota:<id>`), nunca o caminho.
- O cartão "O que mudou" da tarefa conta o que mudou no funcionamento, antes de juntar.
- Uma API que sai, ou muda de endereço, com uma tela ainda chamando é o primeiro aviso: "Checkout ainda chama POST /api/pedidos, que não achei mais.", com a linha da chamada. O trama nunca diz que a tela parou de chamar quando quem saiu foi a API. Vale também para um link que ficou sem tela, um canal do Electron, uma tarefa com hora marcada e uma tabela que ficou sem definição.
- Provado no app de verdade, com um agente de mentira, num projeto comum e numa pasta de dentro de um repositório maior: do arquivo salvo ao mapa novo, de 1,5 a 2,5 segundos. Provado também num Windows de verdade, sem agente: 1,6 segundo.

No modo leve, o quadro voltou a andar junto com o mouse. Desde a 0.40 ele ficava 80 ms atrás.

Novelos andando em computador sem placa de vídeo: com quatro ao mesmo tempo, de 27 para 51 quadros por segundo. Cada troca de expressão redesenhava o bicho (165 ms); agora a imagem pronta fica guardada.

O aviso que aparece sozinho não pisca mais quando o card, ou a lista da tela Novelos, já mostra o mesmo pedido. Com "reduzir movimento", ele sai na hora em que você responde.

Falta medir:
- Os agentes da Frota trabalhando num Windows de verdade (o mapa e o aviso do disco já rodam lá, em "Testes no Windows", no GitHub).
- Um mutirão com IA de verdade (os testes usam IA simulada) e a memória no Windows com 2 e 3 novelos pela assinatura.
- O gasto real de um trabalho de novelo, em tokens, com a assinatura ou a chave do dono (aqui a medida foi em letras).
- A tela Novelos com 12 personagens num computador com placa de vídeo (aqui só há desenho por software).

Falta (decisões do dono):
- Ligar a cobrança, mostrar ou não o plano grátis e escolher o meio de pagamento.
- Criar as chaves da licença no computador de quem vende e gravar a chave pública no app.
- Login e Rede da empresa: com ou sem trava.
- Servidor da empresa (sincronização da equipe).

## 0.40.1 — Arrumação do beta (publicada na 0.41.2)

Feito:
- Barra do quadro sem nada sobreposto; comentários abaixo dos botões da janela.
- "resta 0% · já renovou" corrigido.
- Novelos e Pessoas e equipe reorganizados.
- Correções do teste no Windows: login do Claude conferido de verdade, Codex pelo `cmd` em UTF-8, nada cobrindo a barra do quadro, janelas de boas-vindas uma de cada vez.
- Card do agente: texto na largura toda, chip inteiro e botão "Entrar de novo" quando a sessão vence.

Falta testar no Windows: agentes de verdade (Claude e Codex), aprovar e desfazer.

## 0.40 — Leve (publicada)

Feito:
- Quadro desenha só o que aparece e simplifica no zoom afastado (zoom de 6 para mais de 50 quadros por segundo num espaço com 2400 elementos).
- Fase do pipe com altura fixa e rolagem própria: só os cards visíveis são desenhados.
- Gravação adiada, com gravação na hora ao fechar.
- Conversas paradas dormem, com limite pela memória do computador.
- Modo leve automático (4 GB ou menos) e em Ajustes → Desempenho.

Falta testar em uso real:
- Num computador de 4 GB: abrir um pipe grande e algumas conversas, e ver o modo leve ligado.

## 0.39 — Beta de verdade (beta, publicada)

Feito:
- Conta nova por computador: dados de teste antigos vão para backups e o app começa limpo; a conta nova segue nas atualizações.
- App instalado sem nenhum exemplo: demonstração só na versão web. Modelos prontos sem dados inventados.
- Claude Code, Codex e Gemini achados no Windows (PATH do registro, pastas de instalação, apps), com "Procurar de novo" e "Escolher o programa".
- Comentários, busca, filtro de saúde, atividade, perfil, aparência e Conversas corrigidos.
- Compartilhar o trama e avaliar.
- Telas carregadas sob demanda (pacote principal 60% menor).

Falta testar em uso real:
- No Windows da empresa: ver Claude Code e Codex como instalados e logados; botões da janela livres; conta zerada depois de atualizar.

## 0.38 — Uso de verdade (publicada)

Feito:
- Acompanhamento dos novelos nas abas do card do quadro (só com dados reais); painel "Acompanhar" e exemplo falso removidos.
- Página Novelos usa a largura do monitor, com coluna "Criar" ao lado em telas grandes.
- Escolha do modelo da IA por novelo (Opus, Sonnet, Haiku, Fable ou outro).
- WhatsApp sem avisos de mensagens já lidas no celular.
- Sem a janela de chave de acesso da Meta a cada abertura.
- Kit da marca no app: voz única (`docs/VOZ.md`), avisos com texto animado (erro em rosa), estados com desenho de linhas e ponto coral, carregar projeto com o ponto na linha, agente "Tramando…".

## 0.37 — Processos montados do jeito da empresa + Plantonista (publicada)

- Novo espaço de processos sem desenho pronto: descrever (texto ou IA sem ferramentas), juntar padrões (comercial, implantação, CS, diretoria, dev, suporte, compras, RH, financeiro, marketing ou em branco), ajustar fases e ligar processos. O quadro nasce sem cards; título uma vez por processo.
- "Editar processo" no menu da fase: renomear, reordenar, acrescentar e tirar fases (com card, bloqueia), ligar e desligar de outro processo; um Desfazer só.
- Nome do processo só na primeira fase. Ordem das fases por ordenação topológica (atalho não adianta fase; retrabalho não trava).
- Plantonista: ronda sem IA e só de leitura (atrasados, com problema, parados, hoje e amanhã), a cada 30 min com o app aberto, aviso só quando há novidade.
- Estilos do card: 16 estilos só de CSS na cor do card (contorno, dividido, pilha, flutuante, brilho, deslocado, dobra, ingresso, tracejado, chanfrado, vidro, gradiente, embutido, topo, lateral, simples), grade de miniaturas no painel e a IA escolhendo por papel. Também nos cards do pipe: estilo escolhido no menu da fase, para o pipe inteiro. E nas notas, na cor de cada nota. Modelos prontos com estilos por papel; a faixa lateral saiu dos modelos.
- Fica para depois (ideias do estudo das bases do Notion): relação viva entre pipes ligados com rollup, fórmulas 2 (ifs, let, datas, listas, `diasNaFase`, `passouPor`), regras com condição e agenda, vistas salvas, calendário e linha do tempo do pipe, tipos novos (e-mail, telefone, arquivo, ID único), pipecard nos gráficos.

## 0.36 — Novelos em equipe, plano visível e Fiscal revisor (publicada na 0.36.0)

- Equipe: um novelo passa parte do trabalho para outro, com contrato menor (só o que os dois podem) e o mesmo orçamento.
- Plano visível no card, com passos marcados.
- Fiscal revisor confere a entrega antes de você e deixa o parecer; quem aprova é sempre você.
- Uma revisão por entrega (aprovar, desfazer e parar em cascata) e ficha com passou, recebeu, conferiu e pareceres.
- Fica para depois: Plantonista; setas no quadro mostrando quem passou para quem.

## 0.35 — Novelos: bichinhos de IA que trabalham no trama (publicada na 0.35.0)

- Novelos criados do zero ou por modelo, com nome, função, motor e poderes.
- Trabalham com a assinatura já logada (Claude, Codex, Gemini); chave de API como reserva; percentual do plano na página.
- Trava por ferramenta, prévia tracejada no quadro e desfazer por trabalho.
- Avatar de pelúcia 3D animado (novelo, urso, gato, pato), personalizável.
- Fica para depois (fase 2): novelos em equipe (delegar entre eles), Fiscal revisando antes de você, plano visível e Plantonista.

## 0.34 — Pipes no quadro + exportar o espaço como página + modelos de software (publicada na 0.34.0)

- Pipes soltos no quadro: fases como raias, cards como elementos que andam de fase, termômetro de gargalo e problema, pipes ligados por seta.
- Card em pop-up (médio ou grande): propriedades do pipe com fórmulas, @menção com foto, subtarefas, caminho, conexões e workspace próprio.
- Foto de perfil das pessoas (só neste computador).
- Regras automáticas por fase (exigir campos, preencher, responsável, estado, subtarefas, avisar, limpar), ao entrar e ao sair.
- Vista em tabela do pipe inteiro com filtros, edição na linha, somas e exportar CSV.
- Importar do Pipefy, Jira, Notion (CSV ou base conectada) e planilhas, para um pipe novo ou existente.
- Calendário do trama em todas as datas do app.
- Próximo nos pipes: regras com condição (só se o valor passar de X), automações de tempo (card parado há N dias) e sincronizar de volta com o Notion.

- Página `.html` única do quadro inteiro, offline, clicável, com busca, seções, apresentação e versão com senha.
- Modelos: Central de desenvolvimento com IA; Sistema financeiro seguro.
- Próximo: trazer a base do Notion classificada por Tipo e Plataforma (a IA sugere, a pessoa confirma, nada muda no Notion sem mandar).

## 0.33 — Identidade visual do trama e cores por espaço (publicada na 0.33.0)

- Guia da marca aplicado no app inteiro: logo animado, coral e tinta, Nunito e Inter embutidas, temas claro e escuro (preto de verdade), ícone do app e da aba, HTML exportado do manual e do boletim.
- Abertura com o logo no meio da tela e entrada redesenhada.
- Cores por espaço: destaque, setas e cada tipo de elemento.
- Tela inicial: miniatura real do quadro, sem títulos e botões de enchimento; app instalado começa vazio.
- Blindagem do app instalado (travas do Electron, integridade do app.asar, recusa de modo de inspeção, CSP), conferida no CI do Windows sem falso positivo.
- Rede da empresa: VPN, proxy e certificados do sistema em todos os conectores; token de serviço do Cloudflare Access por endereço; teste de caminho para o TI.
- Login da empresa: Google Workspace, Microsoft Entra ID e Keycloak (OpenID Connect com PKCE, sem servidor), papel pelos grupos, modo só pela conta da empresa com saída do dono.
- Sessões dos agentes: abrir pull request de dentro da sessão, interface ao vivo que recarrega quando o agente muda arquivos e fluxograma das telas ligado ao código; ícones reais dos agentes no app instalado.
- Fica para depois: tema de cores salvo como modelo para reaproveitar em outros espaços; cor por elemento individual além de notas, formas e setas (que já têm).

## 0.32 — Manual vivo: conferência e treinamento guiado (publicada na 0.32.0)

Aposta de produto: o Trama como **manual vivo de sistemas** (a tela real com explicações), para se diferenciar de quadros de desenho.
- Feito: conferência do manual (automática ao abrir e pelo botão Conferir), com sugestão de nome novo; treinamento guiado com modo Guiado e Prova, quatro tipos de passo e resultado por pessoa; avisos no card do quadro; dois tópicos no Guia.
- Limites conhecidos: confere só a tela aberta (botão que aparece depois de um clique precisa ser marcado como "fica escondido"); o treino roda aba por aba; os resultados ficam neste computador (sem servidor não há painel da equipe); se o clique certo leva a outra tela, a pessoa volta pelo aviso "Voltar para a tela".
- Falta conferir no app do Windows e com um sistema real logado (o teste automático usa uma página local).
- Próximos da aposta: IA que monta o manual navegando o sistema; conferir todas as telas do quadro de uma vez, sem abrir; treino que atravessa várias telas; primeiro uso em 5 minutos.
- Pedido do dono para depois: **CRM vivo** dentro do Trama, que ajude o vendedor a vender mais (não só guardar dados). Planejar antes de construir.

Também na 0.32:
- Mapear sistema: levantamento automático das telas (só leitura) e Manual do sistema com exportação em HTML offline, PDF e Word.
- CRM vivo: Hoje, Funil, Tabela e Números.
- Navegador dentro do Trama e aviso "o sistema mudou".
- Boletim de atualização: compara o mapa de antes com o de agora e mostra só o que mudou, com antes e depois, exportação em HTML offline e PDF, e prova rápida de cliques.

Fica para depois: boletim em Word; guardar no quadro quem fez a prova do boletim (hoje o comprovante é impresso pelo arquivo); histórico de boletins concluídos; IA escrevendo os textos do manual a partir do levantamento; percorrer sistemas que trocam de tela por botão; manual com senha; CRM na IA do quadro (hoje o tipo `crm` da IA é o card de HubSpot/Pipedrive); importar contatos de planilha no CRM.

## 0.31 — Reteste da 0.29 (publicada na 0.31.0)

- Feito (PR 2 do QA, ramo `claude/reteste-029`): aviso do pnpm visível no terminal e no subtítulo; card Comandos com aviso no título; Novidades do Guia em ordem; títulos das sessões dos agentes.
- Revisão de segurança: o texto do aviso é montado só com nomes fixos (gerenciador, script e porta numérica), vai entre aspas simples escapadas e, por garantia, perde caracteres de controle e aspas curvas; a limpeza de título lê no máximo 6000 caracteres; a leitura do Antigravity continua só leitura, com id validado.
- Falta conferir no app do Windows: o aviso amarelo aparecendo de fato no PowerShell.

## 0.30 — Ambiente da cena (publicada na 0.30.0)

- Feito: céu (dia, fim de tarde, noite) com luz da hora do dia; sombra de contato sob cada peça; partículas (poeira, chuva, neve, vagalumes) que andam com a cena viva; controles no estúdio; campos na IA; tópico no Guia.
- Correção junto: o estúdio não redesenhava a cena ao trocar o Fundo do card para escuro, e os nomes ficavam escuros sobre fundo escuro.
- Falta conferir no app do Windows (placa de vídeo de verdade): desempenho com chuva em cena grande e a aparência do céu no card.
- Fica para depois: nuvens, neblina com distância, reflexo no chão molhado.

## 0.29 — Sessões dos agentes e segundo reteste (publicada na 0.29.0)

Veio do ramo `claude/sessoes-locais` (PR 1, feito pela conversa de QA e revisado aqui).
- Feito: card "Sessões dos agentes" (conversas do Claude Code, Codex, Gemini CLI, Cursor Agent e Antigravity lidas do disco, só leitura; chat, arquivos mexidos, retomar no terminal com modelo e esforço); "Rodar agora" roda de novo no mesmo terminal quando o servidor parou; a Interface volta para a espera quando o servidor cai; navegador do Trama mostra "servidor parado" em vez de página branca; Projeto ao vivo só registra mudança real e distingue Criou / Mudou / Removido; aviso de gerenciador ausente no terminal e no card Comandos.
- Revisão de segurança: o card não recebe caminho de arquivo do quadro (só agente + id validado); o id e o modelo passam por expressão estrita antes de virar linha de terminal; saídas de ferramentas não entram no chat; nada sai do computador; o texto é exibido como texto (sem HTML).
- Atenção: o card mostra trechos de código que os agentes editaram (antes/depois). Fica só na tela, não é gravado no quadro nem exportado.
- Falta conferir no app do Windows: o que o QA ainda não retestou depois de juntar (ele testou no próprio ramo).
- As correções equivalentes que estavam neste ramo foram desfeitas (commit de reversão) para ficar com uma versão só.

## 0.28 — Reteste do QA (publicada na 0.28.0)

Reteste da 0.27.0 no Windows (19/12): D1, D2, D6, D7, D8 e D9 passaram.
- Feito: "Rodar agora" na Interface recebe o clique direto (a película do card cobria o botão); o status do terminal Rodar segue a porta de verdade ("subindo", "rodando", "servidor parado"); o Projeto ao vivo do espaço "Abrir meu projeto de código" já nasce acompanhando.
- Falta conferir no app do Windows: os três itens acima.
- Não mudado: o card Comandos mostra o texto real dos scripts do `package.json` (se o script chama pnpm, aparece pnpm). O aviso amarelo de "faltou pnpm" só aparece quando o projeto tem `pnpm-lock.yaml`; sem ele o Trama já usa npm direto.
- `tests/workspace-0.19.mjs` oscila (espera de um botão estoura de vez em quando); passa ao repetir.

## 0.27 — Correções do teste de dev no Windows (publicada na 0.27.0)

Achados da conversa de QA no app 0.26.0 instalado (19/12):
- Feito: painel Claude com sessão vencida mostra aviso em português, botão "Entrar de novo" e não mostra custo quando falha; "Rodar o projeto" confere o gerenciador e roda com npm quando falta pnpm/yarn/bun (avisa no terminal); o card deixa de dizer "falhou" quando um servidor sobe depois; Projeto ao vivo herda a pasta do quadro e já nasce acompanhando; Interface ganhou "Rodar agora" na espera do servidor; card criado na borda faz a tela andar para aparecer inteiro; terminal se arrasta pelo cabeçalho; com um terminal selecionado, o que se digita vai para o terminal (não vira atalho nem nota); terminal nasce do tamanho do card (primeira pintura); Sessões na nuvem explica a espera e troca "+0" por "nada novo", com o PR na linha.
- Falta conferir no app do Windows: tudo acima. Só o arrasto, a criação na borda e o Projeto ao vivo sem pasta foram testados na tela (`tests/dev-0.27.mjs`); o resto depende do app.
- Não feito: Ctrl+Z depois de uma nota criada por engano (não consegui reproduzir); estado "rodando/parada" da sessão na nuvem (o GitHub não informa).
- Ideias do QA para depois: cada sessão/ramo/PR virar card com status ao vivo e mover etapas quando o PR fecha; "o que mudou desde ontem" no espaço; painel Claude usar o Claude Code já logado no terminal.

## 0.26 — Estoque na cena e equipe (publicada na 0.26.0)

- Feito: estoque real na Cena 3D (digitado ou vindo de tabela/checklist), visão do gestor, espaço reservado, quem editou e quando, menções `[[Nome]]` na Rede, posição dos pontos da Rede guardada, barra de zoom fora do caminho da barra de ferramentas.
- Falta conferir no app do Windows: tudo acima (testado só no navegador de teste), em especial o card ao vivo redesenhando com estoque vindo de tabela do Notion/ClickUp real.
- Continua de fora: conta de empresa e sincronização entre computadores (precisa de servidor, ainda não autorizado; por isso "reservado" e a visão do gestor valem só dentro de um computador); Unity e repositórios de game (faltam os links); terminal com muitas abas (aguarda o teste de dev); técnicas do VisualKit na cena (sombras de contato, céu, partículas).

## 0.25 — Rede, aparência e cena ao vivo (publicada na 0.25.0)

- Feito: visão Rede (um espaço ou todos), aparência Branco/Preto puros e pontos, cena 3D ao vivo no card, correções do perfil e das barras de rolagem.
- Falta conferir no app do Windows: cor da janela no Preto/Branco, desempenho da Rede com espaço grande de verdade, cena ao vivo com placa de vídeo real.
- Avaliado e não adotado inteiro: `nexu-io/opengame` (estúdio de jogos por IA, 458 MB, preso à nuvem deles; não tem gráficos nem grafo). Vale como referência de técnica para a cena 3D: sombras de contato e céu (VisualKit), sombras recalculadas só quando algo muda, partículas (VfxKit). Licença Apache-2.0; manter o NOTICE se algum trecho for copiado. O catálogo de animações dele tem direitos de terceiros: não usar.
- Depois: quantidade real mexendo na cena (estoque → pilha de caixas); guardar posição dos pontos da Rede; ligações por menção (`[[nome]]`) entre notas; técnicas do VisualKit na cena; tela do gestor e conta de empresa (precisa de servidor, ainda não autorizado); terminal com muitas abas (aguarda o teste de dev).

## 0.24 — Construir peça por peça, equipe e arquivar (publicada na 0.24.0)

- Feito: peças de construção na Cena 3D com medidas, elevação, giro livre e material; desmontar construção pronta; esteira e veículos animados; perfil da pessoa; subtarefas no card; arquivar/excluir espaço; cartões de transferência; Guia redesenhado.
- Falta conferir no app do Windows: desempenho do 3D com muitas peças e o progresso de envio com arquivo grande gravado em disco.
- Depois (pedido do dono, ainda não feito): cena viva direto no card do quadro (hoje o movimento é só no estúdio); peças ligadas a dados reais (quantidade em estoque mudando a cena); a mesma lógica de "peça por peça" nas Estruturas (planta de casa) e nos projetos solares; importar modelos 3D de fora (glTF); tela do gestor com todos os espaços do time, espaços confidenciais e conta de empresa (precisa de servidor, ainda não autorizado).

## 0.23 — Manual em HTML com senha e importação (publicada na 0.24.0)

- Feito: exportar o espaço como manual `.html` (com subtelas, imagens e mapa), senha opcional (AES-256-GCM + PBKDF2), importar `.html`/`.trama.json` com animação, `.trama.json` versão 2 com subtelas, limpeza do arquivo na saída e na entrada.
- Falta conferir no app do Windows: imagens guardadas em disco (`trama://arquivos`) entrando no manual, e o "Salvar como" com `.html`.
- Depois: vídeo e documento anexado dentro do manual; escolher quais fases entram; marca do cliente na capa.

## 0.23 — Menu "Mais ferramentas" (publicada na 0.24.0)

Feito (no ramo de desenvolvimento):
- Em janela estreita, o que não é ferramenta de desenho vai para o menu de três pontinhos; a barra cabe inteira até 860 px.
