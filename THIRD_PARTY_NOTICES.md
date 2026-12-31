# Avisos de terceiros

O Trama usa ideias, comportamentos e, em poucos casos, trechos adaptados dos projetos abaixo.
Cada um traz a própria licença, que permite o uso desde que este aviso acompanhe o projeto.

## Bibliotecas em Rust do APK Star

O programa `apk-star` usa bibliotecas de código aberto (entre elas zip, serde, tungstenite e sha2). A lista completa, com o
texto de cada licença, é gerada por `scripts/impressao-star.mjs` e vai dentro do app instalado, em `resources/licencas`.

## ApkStart — https://github.com/routinemiku/apkstart

Referência de estudo do APK Star (MIT). Só as ideias foram aproveitadas; nenhum trecho foi copiado.

## affectUI — https://github.com/flohoeller/affectui

- **Adaptado do código aberto (MIT):** `comment-thread` (em `src/components/agentes/ComentarioThread.tsx`),
  `skeleton` e `shimmer-loader` (em `src/components/agentes/Esqueleto.tsx`), `notification-stack`
  (ideia da pilha em `src/components/agentes/CentralNotificacoes.tsx`). O código foi reescrito sem Tailwind,
  com os tokens de cor e os textos do Trama.
- **Recriados com código próprio, só a partir do comportamento visto no site** (são componentes "Pro" do
  affectUI, cujo código não é aberto; nenhum trecho foi copiado): agent-activity-log, agent-tree,
  agent-crew, agent-fleet, agent-org-chart, agent-handoff, agent-workbench, agent-board, agent-branches,
  agent-cursors, agent-island, agent-issue-stack, agent-loop, agent-state-machine, agent-task-queue,
  agent-time-split, trace-waterfall, approval-gates, blocked-on-you, decision-tree, decision-table,
  decision-pipeline, comments-panel, commit-trail, computer-use, a tela de onboarding e o fundo
  "Gradient Floor".

```
MIT License

Copyright (c) 2026 Florian Höller (adfects)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## EvilCharts — https://github.com/legions-developer/evilcharts

- **Recriado em SVG próprio (sem Recharts):** o visual dos gráficos (áreas com gradiente, linhas que brilham,
  barras com padrão, rosca e radial, dicas e entrada animada) em `src/components/agentes/Graficos.tsx`.

```
MIT License

Copyright (c) 2026 Gurbinder

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Ícones dos agentes de programação (`src/components/AgenteIcone.tsx`, `public/agentes/`)

As marcas pertencem às respectivas empresas. O Trama usa cada ícone só para dizer qual programa fez o trabalho, sem
vínculo com elas. De onde veio cada desenho:

- **Claude Code, Codex, Gemini, Cursor, GitHub Copilot e Devin:** Lobe Icons, https://github.com/lobehub/lobe-icons (MIT, © 2023 LobeHub).
- **opencode:** ícone do site oficial, https://opencode.ai (MIT, © 2025 opencode).
- **Antigravity:** Orca, https://github.com/stablyai/orca (MIT, © 2026 Lovecast Inc.).
- **Aider:** redesenhado a partir do ícone do site oficial, https://aider.chat (Apache License 2.0, http://www.apache.org/licenses/LICENSE-2.0).

## Pascal Editor — https://github.com/pascalorg/editor

- **Versão lida:** `297a880`, de 21/12/2026.
- **Algoritmos adaptados (MIT), reescritos para o trama:** encontro de paredes em ângulo, achar os cômodos
  pelo contorno das paredes, ordem de encaixe do cursor (canto, meio, cruzamento, parede e grade), pavimentos
  empilhados, separados ou só um, divisão do telhado em peças e medida da escada. Em `src/data/casa.ts` e no
  3D da casa.
- **Não usado:** os modelos 3D, as texturas, os ícones, os sons e a cena de exemplo do Pascal não têm licença
  de uso registrada (`ASSETS.md` deles) e não estão no trama. O cálculo de custo é próprio (o Pascal não tem).

```
MIT License

Copyright (c) 2023 LobeHub
Copyright (c) 2025 opencode
Copyright (c) 2026 Lovecast Inc.
Copyright (c) 2026 Pascal Group Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Archify — https://github.com/tt-a1i/archify

- **Só a ideia:** focar um elemento e o que ele alcança, traçar o caminho entre dois, e contar um diagrama passo a passo
  (`src/data/puxarFio.ts`, `src/screens/canvas/fio/` e o leitor em `src/data/quadroHtml.ts`), e o caminho da tela até o
  dado no "Por dentro" da Frota. O desenho, os textos e todo o código são do Trama; nenhum trecho foi copiado.
- O Archify é distribuído sob a licença Apache 2.0, com partes sob a licença MIT (Copyright (c) 2026 tt-a1i e (c) 2025 Cocoon AI).

## Logos das Conexões da IA (`src/data/logosConexoes.json`)

- **SVG Logos**, https://github.com/gilbarbara/logos (CC0 1.0), e **Simple Icons**, https://github.com/simple-icons/simple-icons (CC0 1.0, domínio público).
- **Devicon**, https://github.com/devicons/devicon, licença MIT, Copyright (c) 2015 konpa.
- As marcas são dos seus donos e aparecem só para identificar cada serviço.

## Logos das ferramentas (`src/components/FerramentaIcone.tsx`)

- **Notion, Meta, Google Ads, ClickUp, GitHub, Google, Figma, Slack, Discord, Claude e a letra do Pipedrive:** SVG Logos,
  https://github.com/gilbarbara/logos (CC0 1.0, domínio público).
- **Gmail, Telegram e Supabase:** SVG Logos, no mesmo endereço (CC0 1.0).
- **HubSpot, WhatsApp, n8n, Cloudflare e JavaScript:** Simple Icons, https://github.com/simple-icons/simple-icons (CC0 1.0, domínio público).
- **Git:** logo de Jason Long (CC BY 3.0, https://creativecommons.org/licenses/by/3.0/), https://git-scm.com/downloads/logos, no desenho do Simple Icons (CC0 1.0).
- **Google Planilhas:** refeito aqui com formas simples (duas folhas e uma cruz), nas cores do ícone que o Google usa desde 2026.
- **Vercel:** um triângulo desenhado aqui.
- **Microsoft:** quatro quadrados desenhados aqui, nas cores do site da empresa.

As licenças acima são dos desenhos. Os nomes e os logos são marcas das respectivas empresas e aparecem só para dizer com
qual ferramenta a pessoa se conecta. O Trama não é feito nem apoiado por elas. As cores foram conferidas com o ícone do
site de cada empresa em dezembro de 2026. O movimento é do Trama e acaba sempre com o logo como ele é.

## Letras (fontes)

As letras do Trama vêm de projetos abertos, sem mudança no desenho. Vão dentro do app e da versão web, sob a SIL Open Font
License 1.1:

- **Inter:** Copyright 2016 The Inter Project Authors, https://github.com/rsms/inter. É a letra das telas. Há uma cópia em
  `electron/pergunta/inter.woff2`, para a pergunta protegida.
- **Geist Mono:** Copyright 2024 The Geist Project Authors, https://github.com/vercel/geist-font.
- **Nunito:** Copyright 2014 The Nunito Project Authors, https://github.com/googlefonts/nunito.
- **Instrument Serif:** Copyright 2022 The Instrument Serif Project Authors, https://github.com/Instrument/instrument-serif.
- **Virgil:** Copyright (c) 2021 - Present, Ellinor Rapp, with Reserved Font Name Virgil. É a letra de rascunho do quadro.

```
-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded,
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.
```
