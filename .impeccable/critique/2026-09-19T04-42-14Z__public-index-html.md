---
target: public/index.html (Central de comunicados)
total_score: 24
max_score: 40
na_heuristics: 
p0_count: 1
p1_count: 3
target_identity: "file:C:\\Users\\crist\\Documents\\central-comunicados-netflex\\public\\index.html"
target_fingerprint: "sha256:2c4f43f65b88cc5e22ca97ce9171ed7dff68253e21e9362146b35942e191ac68"
target_path: "C:\\Users\\crist\\Documents\\central-comunicados-netflex\\public\\index.html"
timestamp: 2026-09-19T04-42-14Z
slug: public-index-html
---
# Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3 | Nenhum estado de carregamento em Atividade/Agenda |
| 2 | Match System / Real World | 3 | Asteriscos crus de markdown visíveis no editor |
| 3 | User Control and Freedom | 2 | "Começar do zero"/"de novo" apagam tudo sem confirmar |
| 4 | Consistency and Standards | 3 | "Legenda" nomeia duas coisas diferentes |
| 5 | Error Prevention | 2 | Publica ocorrência sem região nem previsão |
| 6 | Recognition Rather Than Recall | 3 | Campo de Regiões sem sugestão nem memória |
| 7 | Flexibility and Efficiency | 2 | Sem atalhos, sem duplicar post, sem busca |
| 8 | Aesthetic and Minimalist Design | 2 | 39 controles / 16 grupos na tela Criar |
| 9 | Error Recovery | 2 | Erros em torrada sem foco; sem "esqueci senha" |
| 10 | Help and Documentation | 2 | Ajuda manda rodar comando de terminal |
| **Total** | | **24/40** | **Aceitável** |

## Design Specificity Verdict
O post (canvas, sinal, ocorrência, Story assistido) é altamente autoral; a casca do app (cartões, pílulas, calendário) é admin UI genérica. O sistema de arcos de sinal nunca vira o idioma de status do app.

Deterministic scan: detector rodou degradado (dependências de parser ausentes); após contorno, 8 achados brutos, 6 falsos positivos, 2 estilísticos — nenhum bug real de código.

Browser evidence (confirmado por cálculo de contraste independente): CTA/badges/dia-atual brancos sobre laranja `#F46414` medem 3.14:1; avatar da Equipe 2.3:1; estouro real de layout em `#criar` no celular (prévia 420px em contêiner de 343px); 50 alvos de toque <44px no calendário móvel.

## Overall Impression
Modelagem de dados de provedor de verdade (ocorrência, tempo de reparo); casca visual intercambiável com qualquer painel.

## What's Working
1. Laço de ocorrência (Encerrar → tempo de reparo automático).
2. Assistente de padrões com conteúdo real e "usar recomendado e pular".
3. Rigor invisível: reduced-motion/transparency tratados, zero alt/nome faltando.

## Priority Issues

[P0] Botão de publicar fora da tela — coluna da prévia mais alta que a janela, ação a 1085px de rolagem em 1280×800.
Fix: barra de ação fixa no rodapé da coluna + limitar altura do canvas.
Comando: /impeccable layout

[P1] Contraste abaixo do mínimo nos elementos da cor da marca — CTA/badges/dia-atual brancos sobre #F46414 medem 3.14:1 (medido); anel de foco ~1.7:1.
Fix: escurecer o laranja para texto branco ou trocar a combinação; anel sólido em --azul.
Comando: /impeccable harden

[P1] Campo mais digitado (Regiões) sem memória; nada se repete.
Fix: guardar regiões recentes por assunto como fichas; "Repetir este comunicado".
Comando: /impeccable adapt

[P1] Sistema de sinal (único idioma autoral) desperdiçado em cartões de 118px.
Fix: promover os arcos de sinal a status do app (pílula, cartão de ocorrência, calendário).
Comando: /impeccable bolder

[P2] Estouro real no celular (#criar, prévia corta "Prévia") + 50 alvos <44px no calendário móvel + validação em torrada com erro de concordância ("Data estão certos.").
Fix: min-width:0 no grid item da prévia; aumentar alvo do número do dia; erro inline + revisar texto.
Comando: /impeccable clarify

## Persona Red Flags
Alex: sem atalho de teclado, sem duplicar post, seletor de layout quebra no desktop (96px em coluna de 65px).
Sam: gaveta móvel sem inert; anel de foco ~1.7:1; toast de sucesso some em 6s, inalcançável por teclado.
Dani (social media, 23h, ocorrência real): cai em tela de 39 controles; digita regiões do zero; publica sem previsão; toast de 6s não confirma que a ocorrência ficou aberta.

## Minor Observations
"Aprovado por … nunca" quando falta data; "Bom dia" à 1h23; triângulos de alerta no post de "Normalizado"; dois "Legenda" com sentidos diferentes; "Data estão certos." (concordância).

## Questions to Consider
1. Por que os arcos de sinal não são o sistema de status do app inteiro?
2. A Agenda precisa ser um calendário de mês, ou uma linha do tempo de ocorrências contaria melhor a história?
3. Quantos dos 39 controles de Criar precisam aparecer antes do primeiro clique, já que o assistente define o padrão?
