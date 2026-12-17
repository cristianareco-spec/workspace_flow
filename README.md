# Trama

Workspace em canvas com zoom para montar implantações e trilhas de treinamento.
Não é preso a nenhuma empresa: nome, cores, equipe, fases e conteúdo inicial vêm de configuração,
para usar o mesmo código em qualquer app, sistema ou treinamento.

## Marca e conteúdo

Copie `.env.example` para `.env` e ajuste. Tudo é opcional.

| Variável | Padrão | O que muda |
| --- | --- | --- |
| `VITE_APP_NAME` | Trama | nome na aba e na marca |
| `VITE_APP_MARK` | primeira letra do nome | letra ou sigla do quadrado da marca e do favicon |
| `VITE_BRAND_ACCENT` | `#3A5CCC` | cor de acento (botões, seleção, etapas, conexões) |
| `VITE_BRAND_INK` | `#161B26` | cor de tinta; texto, bordas, fundos e sombras derivam dela |
| `VITE_TEAM_NAME` | Minha equipe | rótulo acima de "Espaços" |
| `VITE_USER_NAME` | Você | pessoa usando o app até o login entrar |
| `VITE_PHASES` | Descoberta, …, Hypercare | fases padrão de um espaço novo |
| `VITE_DEMO` | true | `false` começa vazio, sem o conteúdo de exemplo |

As cores entram em `src/config.ts` como variáveis CSS (`--accent`, `--ink`); os demais tokens
em `src/styles/tokens.css` são calculados a partir delas, nos temas claro e escuro.
O conteúdo de exemplo (empresa e pessoas inventadas) fica isolado em `src/demo/`.

## Rodar

```bash
npm install
npm run dev      # http://localhost:5173
npm run build
```

## App de desktop (Windows)

O mesmo código vira um app instalável com Electron.

- **Instalador pronto:** no GitHub, abra Actions > App Windows > a execução mais recente e baixe
  `Trama-instalador-windows` em Artifacts. Dentro está `Trama-Setup-<versão>.exe`.
  Para publicar em Releases, envie um commit com `[release]` na mensagem (ou uma tag `v*`);
  a versão vem do `package.json`.
- **Montar na sua máquina (Windows):** `npm install` e `npm run dist:win`; o `.exe` fica em `release/`.
- **Abrir sem instalar, para testar:** `npm run app`.

O instalador não tem assinatura digital ainda, então o Windows mostra o aviso do SmartScreen:
clique em "Mais informações" e depois em "Executar assim mesmo".

### Atualização automática

A partir da 0.2.0 o app procura versão nova no GitHub Releases ao abrir e a cada 4 horas,
baixa em segundo plano e mostra "Reiniciar e atualizar". Ajustes > Atualizações tem
"Procurar agora". Quem está na 0.1.0 instala a 0.2.0 uma vez, à mão.

### Onde ficam os dados

Tudo fica no computador, em `%APPDATA%\Trama` (Windows):

| Arquivo | Conteúdo |
| --- | --- |
| `dados.json` | espaços, quadros, pessoas, ajustes e registro da IA |
| `arquivos/` | PDFs, imagens e demais materiais enviados |
| `backups/` | uma cópia de `dados.json` por dia, últimos 14 dias |
| `chaves.bin` | chaves de IA, cifradas pelo Windows (safeStorage) |

Ajustes > Armazenamento abre a pasta, exporta um backup e restaura um backup.

## Inteligência artificial

Em Ajustes > Inteligência artificial, cole a chave de API do Claude (Anthropic), do ChatGPT
(OpenAI) ou do Gemini (Google) e escolha o modelo. No canvas, o botão de IA abre o painel:
descreva a implantação, o treinamento ou o planejamento e a IA monta fases, etapas, decisões,
marcos, checklists e o conteúdo de cada etapa. Tudo chega como rascunho tracejado:
**Aplicar**, **Revisar um a um** ou **Descartar**.

Sem chave, use **Colar resposta**: o app copia as instruções e o formato, você cola em
qualquer chat (claude.ai, ChatGPT, Gemini) e cola a resposta de volta.

No Claude, o app usa os *fallbacks* do servidor: se o modelo principal recusar um pedido,
a Anthropic tenta outro modelo automaticamente.

### Claude Desktop (MCP)

O app traz um servidor MCP. Em Ajustes > Conectar ao Claude Desktop, clique em
"Instalar no Claude Desktop" e reinicie o Claude Desktop. Ferramentas: `listar_espacos`,
`ler_mapa`, `criar_espaco`, `adicionar_ao_espaco`. O que o Claude cria também chega como
rascunho, e cada ação fica no registro da mesma tela.

## Stack

- React + TypeScript + Vite
- React Flow (`@xyflow/react`): canvas, zoom, conexões
- Motion: abertura do conteúdo (câmera 380ms + expansão 520ms)
- Electron + electron-builder: app de desktop e instalador do Windows
- Zustand: estado; salvo em `dados.json` no app de desktop e no `localStorage` no navegador
- pdf.js: leitura e recorte de PDFs
- electron-updater: atualização pelo GitHub Releases
- SDK da Anthropic, APIs da OpenAI e do Gemini: geração de mapas

## Estrutura

```
src/
  styles/tokens.css        cores, raios, sombras e tempos do design system (claro e escuro)
  styles/canvas.css        nós, portas, conexões, zoom semântico, painel de foco
  index.css                classes base: btn, tag, card, float, mono, av, trow, seg, toast
  components/icons.ts      ícones extraídos das telas do design
  data/types.ts            modelo: espaços, fases, tipos de elemento, saúde
  config.ts                marca e conteúdo configuráveis (lê o .env)
  demo/seed.ts             conteúdo de exemplo, carregado só com VITE_DEMO diferente de false
  data/store.ts            pessoas, espaços, quadro de cada espaço e atividade (vira o banco depois)
  screens/Espacos.tsx      tela 02
  screens/canvas/          canvas, conteúdo aberto, cronograma, trilha, painel de IA
  screens/Trilhas|Materiais|Pessoas|Ajustes.tsx
  ai/map.ts                mapa da IA -> rascunhos no canvas (layout)
  ai/mcp.ts                ferramentas MCP executadas no app
  platform.ts              ponte com o Electron (arquivos, IA, atualização)
electron/
  main.cjs                 janela, dados em disco, IA, atualização, ponte MCP
  ai.cjs                   chamadas ao Claude, ChatGPT e Gemini
  map-schema.json          instruções e formato do mapa gerado pela IA
  mcp-stdio.cjs            servidor MCP usado pelo Claude Desktop
```

## Atalhos do canvas

V selecionar · H mão · E etapa · D decisão · N nota · T texto · F fase · C conector
Espaço + arrastar move · Ctrl/⌘ + rolagem dá zoom · ⌘0 100% · ⌘Z desfazer · ⌘U enviar arquivo
Enter abre o material selecionado · Esc fecha · Delete apaga · duplo clique edita
