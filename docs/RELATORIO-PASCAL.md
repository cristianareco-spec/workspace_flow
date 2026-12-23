# Relatório: Pascal Editor e o projeto de casa do trama (0.41)

Ramo `claude/serene-edison-kssk7f`. Nada foi publicado nem juntado.

## O que foi analisado

- **Pascal Editor**, https://github.com/pascalorg/editor, na versão `297a880` (21/12/2026). É um editor 3D de construção que roda no navegador.
- Tamanho: cerca de 760 mil linhas de TypeScript, sem contar os testes. O código foi só lido. Nada dele foi executado.
- **O Pascal não calcula custo.** Ele mede área, perímetro e volume de um ambiente, e para aí. Todo o orçamento do trama é próprio.

## A decisão: aproveitar as ideias, não embutir o programa

| Motivo | No Pascal | No trama |
|---|---|---|
| Peso | um motor de 3D para placas de vídeo novas (WebGPU), a base do site deles (React Three Fiber, Next.js e Tailwind) e um leitor de arquivos de engenharia (IFC) | o motor de 3D que o trama já tinha (Three.js), carregado só quando a pessoa abre o 3D |
| Segurança do app instalado | parte dele roda como programa dentro da página (wasm), e isso pede uma permissão que o trama mantém fechada | nenhuma permissão nova |
| Custo | não tem | é o centro do módulo |
| Idioma e regras | inglês, medidas do código de obras dos Estados Unidos | português, preços e costumes de obra daqui |
| Computador simples | feito para placa de vídeo boa | planta em SVG; o 3D é opcional |

## Licença

| Parte | Licença | Como entrou |
|---|---|---|
| Código do Pascal | MIT | algoritmos **adaptados e reescritos**, com o aviso em `THIRD_PARTY_NOTICES.md` |
| Modelos 3D, texturas, ícones, sons gravados e a casa de exemplo | sem licença de uso registrada (`ASSETS.md` deles) | **nada foi copiado**; os móveis e materiais são desenhos do trama |

## O que veio do Pascal e onde ficou

**Feito**: funciona e tem teste. **Parcial**: funciona, com o limite dito na linha.

| No Pascal | No trama (caminho de cliques) | Arquivo | Situação |
|---|---|---|---|
| Encontro de paredes em qualquer ângulo, sem buraco nem sobra | Projeto de casa → **Parede**. O canto fecha sozinho na planta e no 3D, e o custo não conta a mesma parede duas vezes. | `data/casa.ts` (`analisar`) | feito |
| Achar os cômodos pelo contorno das paredes | Fechou a volta, nasce um cômodo, com área, piso e uso. O nome continua quando a parede anda. | `data/casa.ts` (`analisar`, `ambientes`) | feito |
| Encaixe do cursor, na ordem canto, meio, cruzamento, parede e grade, com linhas-guia | Qualquer ferramenta de desenho. Shift solta o encaixe. | `data/casa.ts` (`grudar`) | feito |
| Medida digitada durante o desenho | Comece o cômodo e digite `4x3` e Enter. | `CasaPrancheta.tsx` | feito |
| Levar parede, canto e cômodo inteiro com as vizinhas indo junto | **Selecionar** → arraste a parede, a ponta dela ou a alça do cômodo. | `moverParede`, `moverCanto`, `data/casaComodo.ts` | feito |
| Mexer na peça direto no 3D | **3D** ou, em tela larga, **Lado a lado** → clique na peça e puxe pelas alças. A janela também sobe e desce. A conta do gesto é a mesma da planta. | `data/casaMao.ts`, `three/engine.ts` | feito |
| Portas e janelas presas à parede | **Porta** (7 modelos) e **Janela** (4 modelos). | `data/casa.ts` | feito |
| Pavimentos empilhados, separados ou um só | **3D** → Casa / Separada / só o pavimento. Até 6 pavimentos. | `three/casa3d.ts` | feito |
| Pilares e vigas | **Pilar** → 5 medidas com preço, ou Sugerir pilares e vigas. Os sugeridos acompanham a parede. | `sugerirEstrutura` | feito |
| Telhado em peças | **Telhado** → 4 formatos e 6 telhas, com alças para esticar cada parte. | `telhadoAutomatico`, `three/casa3d.ts` | parcial: faltam mansarda, cônico e outros formatos raros aqui; em casa com parede inclinada o telhado continua reto, e um aviso diz quantos m² passam |
| Escada calculada pela altura | **Escada** → reta ou em U. Os degraus saem da altura do andar. | `escadaMedidas` | parcial: sem caracol nem curva |
| Medidas mínimas de norma | **Falta conferir**: porta para o cômodo certo, escada com espaço para andar, inclinação da telha, quarto sem janela. | `avisosDaCasa`, `acessoDosComodos` | feito, com regras de projeto daqui |
| Móveis | **Móvel** → 14 peças do trama, com preço. Também entram sozinhos em "Mobiliar tudo". | `mobiliar`, `three/casa3d.ts` | parcial: poucas peças, porque o catálogo deles não tem licença |
| Agente de IA que edita a casa | Peça no chat do trama: "faça uma casa de 3 quartos". Depois: "aumente a sala". | `ai/tools.ts`, `electron/tools.cjs` | feito |
| Um passo de desfazer por mudança, com tudo que mudou junto | Ctrl+Z e Ctrl+Y. | `CasaStudio.tsx` | feito |
| Exportar | Imagem da planta ou do 3D no quadro, planilha no quadro e CSV. | `CasaStudio.tsx`, `orcamentoCSV` | parcial: sem IFC, GLB nem PDF em escala |

## O que só o trama tem

- **Custo de cada peça, na hora.** São 99 itens de material e mão de obra em 12 etapas. O total muda enquanto a parede é esticada, antes de soltar.
- **O preço no catálogo é o preço nesta casa.** O cartão mostra quanto o total muda de verdade: um quarto que divide parede com o vizinho custa menos.
- **Cômodo como peça.** Dez cômodos prontos entram com porta, janela e móveis, encostam na casa e podem ser levados, girados e copiados.
- **Mapa de custo** na planta, custo por cômodo e comparação do preço por m² com o SINAPI e o CUB.
- **Seus preços.** Troque um a um ou pela tabela, com região, padrão, margem e moeda.
- **Com o dedo também.** No celular, de pé ou deitado, e no tablet: os botões e campos crescem, dois dedos dão zoom e puxar perto da parede já estica.
- **Sem internet, no app do computador.** O projeto, o 3D e a conta funcionam desligados da rede. No navegador e no celular, a página precisa de internet para abrir.
- **O 3D mostra o que a conta cobra.** Telha, cumeeira, empena, mureta da laje, piso, vão da escada e azulejo têm a mesma medida nos dois, e um teste compara.
- **Quem só lê o quadro vê tudo.** Planta, 3D e custo aparecem; os botões que mudam a casa somem.

## O que ficou de fora

| No Pascal | Por quê |
|---|---|
| Parede curva | rara em casa daqui, e pede conta nova em cada material |
| Andar por dentro da casa | não muda o custo; bom candidato para depois |
| IFC, escaneamento 3D e nuvem de pontos | uso de escritório grande; pesado para o app |
| Dutos, ar-condicionado, tubulação desenhada | elétrica e água entram no custo por ponto, sem desenhar cada cano |
| Chaminé, claraboia, placa solar, elevador | cabem hoje como "Seus itens" no orçamento |
| Jardim, cerca viva, terreno com relevo | o trama tem lote, muro, árvore e piscina |

## Como conferir

- A lista de testes está no README, em "Projeto de casa peça por peça".
- No Guia do app (Ajuda), procure "projeto de casa": são três tópicos com imagem.
- **Ainda não testado**: celular e tablet de verdade (só telas simuladas), Safari e o app instalado no Windows e no Mac. A IA foi testada com respostas prontas, sem um modelo de verdade do outro lado.

Os preços são de referência. O projeto ajuda a decidir e a pedir cotação, mas não substitui o orçamento do fornecedor nem o engenheiro ou o arquiteto.
