# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Quem usa:** a equipe de marketing / redes sociais da Netflex e um gestor. São poucas pessoas de confiança, que entram com uma senha compartilhada, sem cadastro individual.
- **Onde:** no computador, no escritório, com tempo para revisar antes de publicar.
- **Trabalho:** publicar comunicados oficiais da Netflex nas redes (ocorrências na rede, TV e streaming, avisos gerais, promoções e novidades) com a identidade da marca, sem depender de um designer a cada post.
- **Quem recebe o resultado:** clientes e seguidores da Netflex no Instagram e no Facebook (@provedornetflex).

## Product Purpose

A Central de comunicados parte de um modelo com a identidade da Netflex, coloca nele o que aconteceu (tipo, texto, regiões, data e horários) e publica a imagem com a legenda nos canais da empresa.

Sucesso: o comunicado sai correto, claro para o cliente e com a cara da marca, sem passar por um designer.

## Positioning

Ferramenta interna feita sob medida para a Netflex, não um editor de imagens genérico. O modelo, a logo e o vocabulário de provedor (situação da rede, regiões afetadas, previsão de normalização) já vêm prontos; quem usa só escreve o ocorrido e publica pela API oficial do Instagram.

## Operating Context

- A Netflex é uma provedora de internet por fibra óptica com atuação regional (o contato usa DDD 21). Também vende o Chip Netflex (internet móvel) e oferece canais e streaming parceiros: Globoplay, Telecine, OléTV e Premiere.
- O perfil @provedornetflex já publica posts de marketing feitos fora da Central: datas comemorativas, dúvidas respondidas pelo mascote Nex e divulgação de planos.
- Fluxo atual da Central: entrar com a senha do painel → escolher o tipo → preencher → conferir a prévia e a legenda → publicar (com confirmação) ou baixar a imagem.
- A publicação usa a API do Instagram (login do Instagram). O token vence a cada 60 dias. A imagem sobe para um endereço público (Vercel Blob) e é apagada logo depois de publicar.

## Capabilities and Constraints

**Pronto hoje**

- Quatro assuntos com seus tipos: Ocorrências (sem conexão, instabilidade, manutenção, normalizado), TV e streaming (instabilidade, normalizado, novidade), Avisos (atendimento, canal de atendimento, aviso geral) e Promoções (promoção, novidade, data especial).
- Cinco layouts: Comunicado (o modelo oficial da Netflex), Sinal, Manchete, Faixa e Claro. Três formatos: Feed 4:5, Stories 9:16 e Quadrado 1:1. Três estilos de legenda: Direta, Próxima e Completa. Detalhes ligáveis: selo de status, frase final, contatos.
- Padrão de visual por assunto, definido por um assistente no primeiro acesso e ajustável em cada post.
- Trechos em negrito no texto (entre `**`), como no modelo oficial.
- Aprovação antes de publicar: a pessoa vê a imagem final, confirma o texto e as informações e só então o envio é liberado. Publicação no feed ou nos Stories do Instagram, ou download da imagem.
- Senha única do painel (sessão de 12 horas). Configurações (WhatsApp, site, @, recado do rodapé, hashtags, logo) e padrões salvos em cada navegador.

**Precisa existir (confirmado, ainda não feito)**

- Publicação no Facebook.
- Refinar os modelos de TV e streaming e de promoções com a equipe (o foco agora é o comunicado).
- Guardar configurações e padrões no servidor, para valerem em todos os computadores da equipe.

**Limites externos**

- O Instagram aceita só JPEG, até 100 posts pela API a cada 24 horas, legenda de até 2.200 caracteres e até 30 hashtags, e exige conta profissional.
- Post publicado pela API só pode ser apagado pelo app do Instagram.

**Em aberto**

- Hospedagem (a Vercel foi proposta, não confirmada) e a conexão com a conta @provedornetflex.
- Se promoções usam os mesmos modelos ou pedem composições com foto e mascote.

## Brand Commitments

- **Nome e canais:** Netflex. Instagram e Facebook: @provedornetflex. Site: internetflex.com.br. Contato: (21) 4063-8488, que aparece com o ícone do WhatsApp no rodapé dos posts.
- **Identidade oficial** (`logo - Netflex.pdf`): fonte Manrope; cores declaradas marinho `#0F2351`, azul `#2B3DBC` e laranja `#F46414`; logo nas versões marinho, branca, toda branca, preta e o símbolo "n" com arco laranja e ponto. O desenho vetorial da logo usa tons um pouco diferentes (`#13244B`, `#203AC1`, `#FF6409`); a logo é usada como foi desenhada.
- **Mascote:** Nex, uma raposa. Aparece de boné e camisa polo azul com o símbolo da marca, e com fantasias em datas comemorativas. Os posts o chamam de "a nossa Raposa".
- **Voz** (lida em três posts do perfil):
  - Próxima e animada: fala com "você" e "a gente" ("Aqui na Netflex, a gente entrega…").
  - Fala de benefícios concretos do dia a dia: "maratonar, trabalhar ou jogar", "sem travar", "sem lag".
  - Frase de abertura forte, ligada à data ou ao tema, e exclamações.
  - Emojis pontuais: no começo de blocos (💭, 👉), no fim de frases (🧡, ⚡, 🚀💙) e listas numeradas com 1️⃣ 2️⃣ 3️⃣.
  - Termina com chamada para ação ("Clique no link da bio e simule seu plano agora!", "Comente 'EU QUERO'").
  - As legendas vistas não usam hashtags.

## Evidence on Hand

- `C:\Users\crist\Documents\agente_wiki.py\ELEMENTOS SITE\ELEMENTOS SITE\VETORES\logo - Netflex.pdf`: identidade (logo, cores, fonte).
- `…\VETORES\Logo canais.pdf`: logos de Globoplay, Telecine, OléTV e Premiere.
- `…\VETORES\ícones.pdf`: 12 ícones de traço grosso (atendente, chat, código de barras, games, wi-fi com check, fatura, play, chave em balão, engrenagem em balão, suporte técnico e outros).
- `…\IMAGENS\Homem ao telefone.png`: foto recortada de um homem sorrindo com o celular, de moletom laranja. `…\IMAGENS\Telefone.png`: ainda não revisada.
- `public/marca/`: versões da logo extraídas em vetor do PDF. `public/logo.png`: logo branca usada no post.
- Três prints de posts do @provedornetflex (Dia da Independência, "Nex responde!" sobre o Chip Netflex e Dia do Cliente), enviados no chat e não salvos como arquivo.
- Print do **modelo oficial de comunicado** (Stories 9:16: fundo laranja, faixas laranja/azul/branca no canto, logo branca, cartão branco com borda laranja e selo do símbolo, título condensado com sombra laranja, "Prezados clientes,", texto com trechos em negrito, rodapé com telefone, call center 24h e site), enviado no chat. Reproduzido no layout Comunicado.
- Frases que a própria Netflex já usa e podem ser reaproveitadas: "suporte humanizado de verdade a qualquer hora", "100% da velocidade que você contrata", "velocidade garantida", "a melhor experiência digital da sua região".
- **Não existe e não deve ser inventado:** depoimentos, números de clientes, métricas, promessas novas, arquivos do mascote Nex.

## Product Principles

1. **A marca vem pronta; quem publica só escreve o que aconteceu.** Cada novo assunto ou formato entra como modelo no mesmo fluxo, não como outra ferramenta.
2. **Em ocorrência, o cliente precisa entender em segundos o que houve, onde e quando volta.** Informação vem antes de enfeite. A voz continua próxima, mas troca a animação dos posts de marketing por calma e clareza. (Inferido dos posts de marketing; confirmar.)
3. **A prévia é exatamente o que vai ser publicado, e publicar sempre pede confirmação,** porque não dá para desfazer pelo painel.
4. **Poucas pessoas de confiança:** simplicidade vale mais que papéis, permissões e cadastros.
