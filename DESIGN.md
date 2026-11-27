---
name: Central de Comunicados Netflex
description: Ferramenta interna da Netflex para montar comunicados de rede com a identidade da marca e publicá-los no Instagram.
colors:
  marinho-rede: "#0F2351"
  azul-sinal: "#2B3DBC"
  laranja-fibra: "#F46414"
  papel: "#EEF0F5"
  superficie: "#FFFFFF"
  tinta-2: "#33416A"
  suave: "#5E6A85"
  linha: "#D9DEE8"
  linha-forte: "#B9C1D3"
  erro: "#C8283A"
  status-atencao-fundo: "#FFF1D1"
  status-atencao-texto: "#855400"
  status-perigo-fundo: "#FDE8EB"
  status-perigo-texto: "#AE1F31"
  status-ok-fundo: "#DFF5E9"
  status-ok-texto: "#117442"
  status-azul-fundo: "#E6EAFC"
  status-neutro-fundo: "#EEF0F5"
  status-neutro-texto: "#4A5673"
  status-laranja-fundo: "#FFE9DC"
  status-laranja-texto: "#B3470A"
typography:
  display-comunicado:
    fontFamily: "Anton, Manrope, sans-serif"
    fontWeight: 400
    letterSpacing: "normal"
  headline:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "32px"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 800
    lineHeight: 1.2
  body:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 500
    lineHeight: 1.5
  label:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 700
    lineHeight: 1.3
rounded:
  xs: "6px"
  sm: "10px"
  md: "14px"
  lg: "16px"
  xl: "24px"
  pill: "999px"
spacing:
  xs: "8px"
  sm: "16px"
  md: "20px"
  lg: "24px"
  xl: "40px"
components:
  button-primary:
    backgroundColor: "{colors.marinho-rede}"
    textColor: "#FFFFFF"
    rounded: "{rounded.sm}"
    padding: "0 18px"
    height: "46px"
  button-primary-hover:
    backgroundColor: "#1B3372"
  button-secondary:
    backgroundColor: "{colors.superficie}"
    textColor: "{colors.marinho-rede}"
    rounded: "{rounded.sm}"
    padding: "0 18px"
    height: "46px"
  button-cta-brand:
    backgroundColor: "{colors.laranja-fibra}"
    textColor: "#FFFFFF"
    rounded: "{rounded.pill}"
  status-pill:
    backgroundColor: "{colors.status-neutro-fundo}"
    textColor: "{colors.status-neutro-texto}"
    rounded: "{rounded.pill}"
    padding: "3px 9px"
  input-field:
    backgroundColor: "{colors.superficie}"
    textColor: "{colors.marinho-rede}"
    rounded: "{rounded.sm}"
    padding: "11px 14px"
    height: "46px"
  card:
    backgroundColor: "{colors.superficie}"
    rounded: "{rounded.xl}"
    padding: "24px"
  sidebar:
    backgroundColor: "rgba(255, 255, 255, 0.8)"
    textColor: "{colors.suave}"
    rounded: "{rounded.xl}"
---

# Design System: Central de Comunicados Netflex

## Overview

**Creative North Star: "O Sinal Sempre Ligado"**

A Central é uma ferramenta de bastidor para uma equipe pequena que, em algum momento do dia, vai estar escrevendo um comunicado de queda de rede com o telefone tocando. A identidade parte de um único objeto que o produto já possui e mais nenhum painel genérico tem: o ícone de sinal, os quatro arcos que sobem conforme a rede melhora. Onde um SaaS qualquer usaria um ponto colorido para "status", a Central usa o sinal — porque o vocabulário do produto é literalmente sobre a saúde da conexão, e a interface deveria falar a mesma língua do problema que resolve.

A personalidade é **calma sob pressão**: sóbria e direta, para que a informação da ocorrência (onde, desde quando, o que fazer) fale mais alto que qualquer enfeite. O marinho é a tinta de tudo; o azul aparece só onde há ação e foco; o laranja da marca é reservado — aparece pouco, e por isso quando aparece (o botão "Novo comunicado", um contador, o dia de hoje no calendário) ele significa "isto importa agora". Fora do canvas do post (onde a marca da Netflex já é a protagonista por natureza), a UI de trabalho recua para deixar o conteúdo do comunicado no centro.

Rejeitado deliberadamente: gradientes decorativos, ilustrações, qualquer cor fora da paleta de três tons da marca, sombras duras ou pretas, cantos retos (a linguagem de forma é sempre arredondada, nunca angular).

**Key Characteristics:**
- Um único acento de marca (laranja) usado com extrema raridade, nunca como cor de fundo de área grande.
- O ícone de sinal (arcos 0–4) como vocabulário de status, não decoração — repetido em qualquer lugar que precise comunicar "a situação está X".
- Vidro claro flutuante na navegação (a barra lateral), cartões sólidos e planos no conteúdo — dois materiais, dois papéis: um para navegar, um para trabalhar.
- Cantos generosos e consistentes numa escala fixa (6 a 24px, com pílulas em 999px) — nada angular em lugar nenhum da interface.
- Tipografia única (Manrope) para toda a UI; a fonte condensada (Anton) existe *apenas* dentro da arte do post, nunca no aplicativo em si.

## Colors

Paleta de três cores da marca, usadas por papel — nunca por preferência estética do momento — mais um vocabulário fixo de seis tons de status que se repete em pílulas, calendário e faixas de aviso.

### Primary
- **Marinho da Rede** (`#0F2351`): a tinta base de todo o texto (`--tinta`) e a cor dos botões de ação principal. É a cor "neutra" do produto — está em quase toda superfície de texto, então carrega a maior parte do peso visual sem parecer "colorida".

### Secondary
- **Azul Sinal** (`#2B3DBC`): a cor de interação — bordas de campo em foco, links, estado marcado de segmentos e abas, o anel de foco do teclado. Se um elemento responde ao toque ou ao clique, é este azul que aparece quando ele reage.

### Tertiary
- **Laranja Fibra** (`#F46414`): o único acento da marca reservado para o que precisa se destacar de propósito — o ícone do botão "Novo comunicado", contadores de pendência, o número do dia de hoje no calendário, o selo "Recomendado". Nunca usado em áreas grandes ou como cor de fundo de página.

### Neutral
- **Papel** (`#EEF0F5`): o fundo da aplicação inteira, atrás dos cartões.
- **Superfície** (`#FFFFFF`): o fundo de cartões, diálogos, campos e a barra lateral fixada.
- **Tinta Secundária** (`#33416A`): texto de apoio com mais peso que o "suave" — subtítulos, rótulos de campo.
- **Suave** (`#5E6A85`): texto auxiliar, dicas, metadados; também o tom de avatar "pessoa inativa" (o cinza antigo, `#A3ABC0`, media 2.3:1 de contraste com texto branco e foi substituído por este).
- **Linha** / **Linha Forte** (`#D9DEE8` / `#B9C1D3`): bordas de cartões e campos, divisores.
- **Erro** (`#C8283A`): mensagens de erro e ações destrutivas (excluir, desativar).

### Named Rules
**A Regra do Sinal.** Qualquer lugar que precise comunicar "qual é a situação" (um post, uma ocorrência, um dia no calendário) usa o mesmo ícone de arcos do produto — 0 a 4 arcos acesos — antes de recorrer a uma cor genérica de status. O ícone já existe e a equipe já entende; reaproveitá-lo é o que torna a interface impossível de confundir com outro painel qualquer.

**A Regra da Voz Única.** O laranja aparece em no máximo um ou dois elementos por tela. Sua raridade é o que dá peso a ele — se aparecesse em toda pílula e todo botão, deixaria de significar "preste atenção".

**A Regra dos Seis Tons.** Todo estado de post ou aviso usa exatamente um destes seis pares fundo/texto, nunca uma cor inventada na hora: neutro (`#EEF0F5` / `#4A5673`), atenção (`#FFF1D1` / `#855400`), perigo (`#FDE8EB` / `#AE1F31`), azul (`#E6EAFC` / `#2B3DBC`), ok (`#DFF5E9` / `#117442`), laranja (`#FFE9DC` / `#B3470A`).

## Typography

**Display Font (só dentro da arte do post):** Anton (com Manrope de reserva)
**Body/UI Font:** Manrope (com system-ui de reserva)

**Character:** Manrope é a única fonte da interface de trabalho — geométrica, arredondada nos detalhes, confortável em pesos altos (700–800) para títulos sem precisar de itálico ou serifa para hierarquia. Anton é estritamente um ingrediente da *imagem gerada*: o layout "Manchete" do comunicado usa Anton condensada para o título, replicando o estilo de post que a Netflex já publica no Instagram. Anton nunca aparece em um botão, rótulo ou menu do aplicativo.

### Hierarchy
- **Headline** (800, 32px, 1.15): título de página (`h1`), sempre com `letter-spacing: -0.02em`.
- **Title** (800, 22px, 1.2): título de seção dentro de um cartão ou diálogo.
- **Body** (500, 16px, 1.5): texto corrido padrão do aplicativo.
- **Label** (700, 14px, 1.3): rótulos de campo, nomes de botão, texto de navegação — o peso alto no tamanho pequeno é o que dá a sensação "direta" da ferramenta.

### Named Rules
**A Regra do Asterisco Visível.** No editor de comunicado, o texto em negrito é digitado entre `**dois asteriscos**`, do jeito que sai no modelo oficial da Netflex — a Central não teve WYSIWYG aqui de propósito, para a pessoa ver exatamente o que vai virar negrito na imagem final.

## Layout

A aplicação é um shell fixo de duas colunas: uma barra lateral flutuante (84px recolhida, 272px aberta) com 16px de folga para o fundo em todos os lados, e o conteúdo principal ocupando o resto da largura com `margin-left` ajustado à largura atual da barra. Abaixo de 900px a barra vira uma gaveta que desliza por cima do conteúdo (nunca empurra), e a barra fixa de topo com o menu hambúrguer assume.

O conteúdo de cada página é centralizado com `max-width: 1120px` (1360px nas telas mais densas, como a Agenda; 780px nas mais estreitas, como Minha Conta) e `padding: 40px` no desktop, caindo para `16–20px` no celular. Cartões dentro de uma página usam grid com `gap: 16–24px`. A tela de Criar comunicado é a exceção: duas colunas lado a lado (editor + prévia) acima de 1180px, empilhadas abaixo disso; a coluna de prévia é fixa (`position: sticky`) e tem altura máxima travada na viewport, com uma área interna rolável e a barra de publicar sempre visível, sem depender de rolar a página inteira para alcançá-la.

Densidade de espaçamento: 8px (entre elementos muito relacionados, como ícone e texto), 16px (entre campos de um formulário), 20–24px (entre cartões), 40px (respiro externo da página).

## Elevation & Depth

Dois materiais, dois papéis. A **navegação** (barra lateral) é vidro: `rgba(255,255,255,0.8)` com `backdrop-filter: blur(20px) saturate(180%)`, uma borda de luz de 1px por dentro no topo e uma sombra ampla e suave por fora — ela paira sobre o conteúdo quando se abre por cima (ao passar o mouse), com uma sombra mais funda nesse estado do que quando está fixada e empurra a página. O **conteúdo de trabalho** (cartões, diálogos, campos) é sólido e quase plano: fundo branco, borda de 1px em `--linha`, sem sombra na maioria dos cartões — a profundidade aparece só em elementos que "flutuam" sobre o resto (diálogos, o menu de ações da Equipe, a notificação no rodapé).

Toda sombra do sistema é tingida de marinho (`rgba(15, 35, 81, ...)`), nunca preto puro — inclusive as sombras "fortes" dos diálogos. Não existem sombras duras (`0 Npx 0px`, sem desfoque); todo `box-shadow` tem raio de desfoque generoso e opacidade baixa (0.05 a 0.55, quase sempre abaixo de 0.5).

### Shadow Vocabulary
- **Elevação de diálogo** (`box-shadow: 0 30px 80px -20px rgba(15, 35, 81, 0.5)`): diálogos de confirmação e formulários modais.
- **Elevação de painel amplo** (`box-shadow: 0 40px 100px -30px rgba(15, 35, 81, 0.55)`): o assistente de visual, tela cheia.
- **Vidro da barra lateral** (`box-shadow: inset 0 0 0 1px rgba(15,35,81,.07), inset 0 1px 0 rgba(255,255,255,.9), 0 24px 60px -18px rgba(15,35,81,.22)`, funda para `0 30px 70px -14px rgba(15,35,81,.32)` quando aberta por cima do conteúdo): a única superfície de vidro do sistema.
- **Card de post na prévia** (`box-shadow: 0 1px 2px rgba(15,35,81,.05), 0 18px 40px -24px rgba(15,35,81,.4)`): o mock do post do Instagram, para parecer "destacado" da tela ao redor.

### Named Rules
**A Regra do Vidro Único.** Só a barra lateral usa `backdrop-filter`. Nenhum outro elemento da interface simula vidro — isso mantém o material como assinatura de "isto é navegação", nunca confundido com conteúdo.

## Shapes

Cantos sempre arredondados, numa escala fixa de seis passos que cresce com o tamanho do elemento: **6px** (miniaturas e badges pequenos), **10px** (botões, campos, segmentos), **12–14px** (tiles de tipo/ocorrência, menus), **16px** (painéis, o card do post), **20–24px** (diálogos, cartões de página, a barra lateral), **999px** (pílulas de status, segmentos ativos, avatares, contadores). Bordas são sempre 1px, na cor `--linha` (repouso) ou `--azul` (foco/selecionado) — nunca mais grossas, nunca tracejadas exceto para indicar uma zona de soltar arquivo.

### Named Rules
**A Regra do Nada Reto.** Nenhum elemento interativo tem canto de 0px. Mesmo o menor botão-ícone (36px) tem ao menos 8px de raio.

## Components

### Buttons
- **Shape:** cantos de 10px (`--raio`), altura mínima de 46px, `padding: 0 18px`.
- **Primary:** fundo marinho, texto branco; hover escurece para `#1B3372`; ocupado (`aria-busy`) mostra um giro de 16px em branco translúcido.
- **Secondary:** fundo branco, borda `--linha-forte`, texto marinho; hover escurece a borda.
- **Ghost / Perigo:** sem fundo em repouso; hover ganha um fundo suave (cinza claro ou vermelho claro, conforme a ação).
- **CTA de marca (só um lugar):** o item "Novo comunicado" da barra lateral é o único botão que usa o laranja como fundo — pastilha redonda de 44px com sombra `0 8px 16px -8px rgba(244,100,20,.8)`.
- **Estado:** todo botão encolhe para 97% no clique (`transform: scale(0.97)`); nunca há sublinhado ou mudança de peso da fonte no hover.

### Segmented Control (assunto, formato, legenda, "quando publicar")
- **Style:** trilho com fundo `--campo` e 4px de padding; cada segmento é uma pastilha de 10px de raio que fica branca com sombra suave quando marcada.
- **Uso:** é o controle padrão para "escolha uma entre poucas opções visíveis" — nunca um `<select>` nativo quando há 2 a 5 alternativas.

### Status Pill
- **Style:** pílula (999px), `padding: 3px 9px`, um ponto de 6px da própria cor do texto antes da palavra, fundo e texto sempre de um dos Seis Tons.
- **Uso:** todo status de post (rascunho, aguardando, publicado…) e nada mais — não é um componente genérico de "chip".

### Cards / Containers
- **Corner Style:** 20–24px.
- **Background:** branco sólido, nunca vidro.
- **Shadow Strategy:** nenhuma na maioria; reservada para elementos que pairam (ver Elevation).
- **Border:** 1px `--linha`.
- **Internal Padding:** 24px (18px no celular).

### Inputs / Fields
- **Style:** fundo branco, borda 1px `--linha-forte`, cantos de 10px, altura mínima 46px.
- **Focus:** borda muda para `--azul` + halo de `box-shadow: 0 0 0 3px var(--anel)` (azul a 30% de opacidade) — o halo reforça a borda sólida, nunca é o único indicador.
- **Disabled:** fundo `--campo`, texto `--suave`.

### Navigation (barra lateral)
- Recolhida (84px): só ícones em pastilhas de 44px; passar o mouse por cima expande para 272px flutuando sobre o conteúdo (com um pequeno atraso de 70–180ms para não abrir/fechar sem querer); um botão de "fixar" mantém aberta e empurra o conteúdo. No celular vira gaveta com os nomes sempre visíveis, sem o botão de fixar. O item ativo ganha fundo azul a 10% de opacidade; o grupo "Criar" (Novo comunicado, Subir arte) sempre mostra ícone colorido, mesmo recolhido.

### Signal Icon (componente de assinatura)
- Ponto central + até quatro arcos concêntricos desenhados em SVG, cada arco aceso na cor do contexto (branco sobre um fundo colorido, ou a cor do estado sobre fundo claro) e apagado em baixa opacidade da mesma cor. É o único elemento verdadeiramente autoral do sistema — reaparece no editor (a cada tipo de ocorrência), nos cartões de "ocorrência aberta" do Início e no detalhe do post na Agenda.

## Do's and Don'ts

### Do:
- **Do** usar o ícone de sinal (arcos) sempre que a interface precisar comunicar a gravidade de uma ocorrência — é a assinatura visual do produto.
- **Do** manter o laranja em no máximo um ou dois elementos por tela.
- **Do** usar os Seis Tons de status para qualquer pílula ou faixa de aviso, nunca uma cor nova.
- **Do** manter Manrope como única fonte da UI; Anton fica restrita à arte do post.
- **Do** dar cantos arredondados a todo elemento interativo, na escala de 6 a 24px (ou pílula).
- **Do** tingir toda sombra de marinho (`rgba(15,35,81,…)`), nunca preto puro.

### Don't:
- **Don't** usar `backdrop-filter`/vidro fora da barra lateral — é a assinatura exclusiva da navegação.
- **Don't** colocar o laranja como fundo de área grande (cartão, seção, página) — ele é acento, não superfície.
- **Don't** usar sombra dura ou sem tingimento de marinho.
- **Don't** deixar um elemento interativo com canto reto (0px).
- **Don't** trocar o `<select>` nativo por um controle segmentado quando há mais de 5 opções (aí sim, `<select>`).
