# Avisos de terceiros

O Trama usa ideias, comportamentos e, em poucos casos, trechos adaptados dos projetos abaixo.
Todos têm licença MIT, que permite adaptar o código desde que este aviso acompanhe o projeto.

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
