# Central de comunicados · Netflex

Painel da equipe para montar comunicados de rede e subir artes prontas, aprovar e publicar no Instagram do @provedornetflex, na hora ou agendado.

- **Comunicado:** escolha o tipo (rompimento, instabilidade, manutenção, normalizado, atendimento…), preencha o que aconteceu e a Central monta a imagem no modelo oficial, com a logo, e a legenda.
- **Subir arte:** arte feita no Canva, Photoshop etc. Suba até 10 imagens (vira carrossel no feed ou vários Stories), ajuste ao formato e agende para o dia.
- **Encerrar ocorrência:** toda queda publicada fica em "Ocorrências abertas" no Início. Quando normalizar, o botão **Encerrar** monta o comunicado de "Normalizado" já com as mesmas regiões e o mesmo visual; depois de publicado, a ocorrência sai da lista e o tempo de reparo fica registrado no detalhe do post.
- **Agenda:** calendário do mês com tudo o que vai sair, o que espera aprovação e o que já saiu. Os posts aprovados saem sozinhos no horário.
- **Stories com link:** a API do Instagram não coloca a figurinha de link. Quando o Story tem link, a Central manda um aviso para o celular na hora marcada: o aviso abre a imagem no Instagram e deixa o link copiado para colar na figurinha. Sem link, o Story sai sozinho.
- **Login individual e aprovação:** cada pessoa tem o próprio login. Editores criam e enviam; administradores aprovam, publicam e agendam.
- **Registro de atividade:** tudo fica gravado com nome, hora, aparelho e IP: quem criou, editou, aprovou, publicou, excluiu, errou a senha, mudou configurações. Ninguém consegue apagar esse registro, nem administradores.

## Custos

Tudo roda nos planos gratuitos:

| Serviço | Para quê | Plano |
| --- | --- | --- |
| Supabase | Login, banco de dados, imagens dos posts e agenda | Gratuito (500 MB de banco, 1 GB de arquivos) |
| Vercel | Hospeda o site | Hobby (gratuito) |
| API do Instagram | Publicar | Gratuita |
| Avisos no celular | Web Push do navegador | Gratuito, sem app |

Um projeto gratuito do Supabase pausa depois de 7 dias sem nenhum acesso. Com a equipe usando a Central toda semana (e a agenda chamando a cada minuto), ele fica ativo.

## Rodar no computador

Precisa do [Node.js](https://nodejs.org) 20.12 ou mais novo.

```bash
npm install
```

Copie o `.env.example` para `.env` (se ainda não existir) e siga **Ligar o Supabase** abaixo. Depois:

```bash
npm start
```

Abra http://localhost:3000. Sem as chaves do Supabase, a Central mostra quais variáveis faltam.

## Ligar o Supabase

Você faz isso uma vez só. Tem dois jeitos: o assistente automático (mais rápido) ou passo a passo pelo site.

### Jeito rápido: o assistente

```bash
npm run configurar-supabase
```

Ele pede um **token de acesso** da sua conta Supabase (gerado em [supabase.com/dashboard/account/tokens](https://supabase.com/dashboard/account/tokens), botão **Generate new token**) e faz o resto sozinho: cria o projeto (ou usa um que você já tem), monta as tabelas com `supabase/schema.sql`, fecha o cadastro aberto, cria o seu login de administrador e preenche o `.env`.

O token só fica na memória do comando enquanto ele roda — não é gravado em nenhum arquivo. Ao final, você pode apagá-lo na mesma página do Supabase; a Central não precisa dele para funcionar no dia a dia (só as três chaves do passo 5 abaixo, que já ficam salvas no `.env`).

### Jeito manual, pelo site do Supabase

1. **Criar o projeto.** Em [supabase.com](https://supabase.com), crie uma conta e um projeto novo (região **South America (São Paulo)**). Guarde a senha do banco num lugar seguro.
2. **Criar as tabelas.** No painel do projeto, abra **SQL Editor → New query**, cole todo o conteúdo de `supabase/schema.sql` e clique em **Run**. Pode rodar de novo sempre que o arquivo mudar: ele só atualiza o que precisa.
3. **Fechar o cadastro aberto.** Em **Authentication → Sign In / Providers**, desligue **Allow new users to sign up**. Assim só entra quem um administrador adicionar pela Central. Deixe o provedor **Email** ligado.
4. **Criar o primeiro administrador.** Em **Authentication → Users → Add user → Create new user**, coloque o seu e-mail e uma senha forte e marque **Auto Confirm User**. O primeiro usuário criado vira administrador automaticamente. Os próximos você adiciona pela própria Central, em **Equipe**.
5. **Copiar as chaves.** Em **Project Settings → API Keys** (ou **Data API**), copie para o `.env`:
   - `SUPABASE_URL`: o endereço do projeto (`https://xxxx.supabase.co`);
   - `SUPABASE_ANON_KEY`: a chave pública (**anon** / **publishable**);
   - `SUPABASE_SERVICE_ROLE_KEY`: a chave secreta (**service_role** / **secret**).

   A chave secreta dá acesso total ao banco. Ela fica só no `.env` e nas variáveis da Vercel: nunca no código, em print ou em mensagem.

### Depois, pelos dois jeitos

Reinicie o servidor (`npm start`) e entre com o e-mail e a senha do administrador.

## Colocar no ar (Vercel)

1. Suba o projeto para um repositório no GitHub (o `.env` fica fora: ele já está no `.gitignore`).
2. Na [Vercel](https://vercel.com), **Add New → Project**, escolha o repositório e, em **Environment Variables**, cadastre as mesmas variáveis do `.env`.
3. Depois do deploy, ligue a agenda em produção (próxima seção).

A Central envia cabeçalhos de segurança (em `vercel.json`) que só deixam o navegador falar com o próprio site, com o Supabase (`*.supabase.co`) e com as fontes do Google. Se um dia usar um domínio próprio no Supabase, acrescente esse domínio em `Content-Security-Policy`.

### Agenda em produção

Na Vercel gratuita não há tarefa a cada minuto, então quem chama a agenda é o próprio Supabase:

1. Abra `supabase/agenda.sql`, troque `SEU-SITE.vercel.app` pelo endereço da Central e `COLE-O-CRON_SECRET` pelo valor de `CRON_SECRET` do `.env`.
2. Cole no **SQL Editor** do Supabase e rode.

No computador isso não é preciso: enquanto o `npm start` estiver rodando, ele confere a agenda a cada minuto. Para desligar a agenda local (por exemplo, se a de produção já estiver ativa e os dois usarem o mesmo Supabase), coloque `AGENDA_LOCAL=nao` no `.env`.

## Avisos no celular

A Central avisa quando um post espera aprovação, quando precisa de ajustes, quando não publicou e quando um Story com link está pronto para postar.

- As chaves dos avisos (`VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY`) já vêm no `.env`. Para gerar outras: `npm run gerar-chaves-avisos`.
- Cada pessoa liga os avisos em **Minha conta → Avisos**, em cada aparelho.
- No **iPhone**, os avisos só funcionam com a Central na tela de início: no Safari, **Compartilhar → Adicionar à Tela de Início**, e abra por lá.

## Segurança

- **Login com trava:** 5 senhas erradas para o mesmo e-mail (ou 20 do mesmo IP) em 15 minutos bloqueiam novas tentativas por 15 minutos. A mensagem de erro é a mesma para e-mail ou senha errados.
- **Só entra pela senha da Central:** cada sessão é registrada (tabela `sessoes`) quando a senha é conferida em `/api/entrar`. O Supabase também deixa entrar só com um código mandado para o e-mail, sem senha; sessões assim não estão registradas, e tanto o servidor quanto as regras do banco (RLS) recusam tudo o que elas pedem.
- **Verificação em duas etapas por e-mail:** cada pessoa liga em **Minha conta** (a Central manda um código antes, para confirmar que o e-mail chega). Depois disso, toda entrada pede a senha e um código de 6 números mandado por e-mail, que vale 10 minutos e aceita 5 tentativas. Até o código ser confirmado, o servidor e o banco não liberam nada para aquela sessão. Se alguém parar de receber o código, um administrador remove a verificação dela em **Equipe**.
- **Envio do código (Resend):** crie uma conta em [resend.com](https://resend.com), gere uma chave em **API Keys** e coloque no `.env` como `RESEND_API_KEY`. Em `EMAIL_REMETENTE`, use um endereço de um domínio verificado na Resend (**Domains → Add Domain**, e cadastre no DNS do site os registros que ela mostrar), por exemplo `Central Netflex <central@internetflex.com.br>`. Para testar antes de verificar o domínio, use `onboarding@resend.dev`: nesse modo a Resend só entrega no e-mail dono da conta dela. O plano gratuito manda até 3.000 e-mails por mês.
- **Senha temporária:** quem é adicionado recebe uma senha temporária e precisa criar a própria no primeiro acesso. Trocar a senha depois pede a senha atual.
- **Aprovação no servidor:** a situação de um post (aprovado, agendado, publicado) só muda pelas rotas do servidor, que conferem o papel de quem pediu. O banco recusa qualquer tentativa de mudar isso direto pelo navegador.
- **Desativar acesso:** em **Equipe**, desativar uma pessoa derruba a sessão dela em todos os aparelhos na hora. O histórico dela continua no registro.
- **Registro imutável:** a tabela `atividades` só aceita inclusão. Administradores leem e exportam em **Atividade → Exportar planilha**.

## Identidade visual

A Central e os posts seguem a identidade da Netflex: fonte **Manrope**, marinho `#0F2351`, azul `#2B3DBC` e laranja `#F46414`. As logos e os ícones foram extraídos em vetor do PDF de identidade e estão em `public/marca/` (os ícones em `public/marca/icones/`).

Os comunicados são montados em cima das **artes da marca** (`public/marca/artes/`), com a raposa mascote: a Central
apaga o texto de exemplo do cartão branco, escreve o do comunicado e devolve a raposa por cima. São quatro:
**Alerta** (laranja, para queda e instabilidade), **Normalizado** (verde, quando a conexão volta), **Manutenção**
(azul, serviço programado) e **Novidade** (festa, promoção e data especial). A arte acompanha o tipo escolhido;
dá para trocar à mão em "Visual do post".

## Conectar o Instagram

A Central usa a API oficial da Meta (Instagram API com login do Instagram). Você faz isso uma vez só. Os nomes dos menus da Meta mudam de vez em quando, então pode haver pequenas diferenças.

1. **Conta profissional.** No app do Instagram da empresa: Configurações → Tipo de conta e ferramentas → mudar para conta profissional (Empresa).
2. **Criar o app na Meta.** Em [developers.facebook.com/apps](https://developers.facebook.com/apps), clique em **Criar app** e escolha o caso de uso de gerenciar mensagens e conteúdo no Instagram.
3. **Gerar o token.** No painel do app, abra **Instagram → Configuração da API com login do Instagram**. Em **Gerar tokens de acesso**, clique em **Adicionar conta**, entre com o Instagram da empresa e autorize. Copie o token gerado.
   - As permissões precisam incluir `instagram_business_basic` e `instagram_business_content_publish`.
   - Se aparecer um convite de testador, aceite no app do Instagram (Configurações → Apps e sites).
   - Como a conta da empresa tem função no próprio app, não precisa enviar o app para revisão da Meta.
4. Cole o token em `IG_ACCESS_TOKEN` (no `.env` e nas variáveis da Vercel).

> **Atalho para as variáveis da Vercel:** com a CLI conectada (`npx vercel login` e `npx vercel link`),
> `npm run variaveis-vercel` envia tudo o que está preenchido no `.env` para os três ambientes de uma vez
> (as chaves secretas vão como *Sensitive*). Use `npm run variaveis-vercel -- --simular` para só conferir
> o que seria enviado. Depois disso, um novo deploy (ou **Redeploy** no painel) faz o site pegar os valores.

Quando der certo, a barra lateral mostra o @ da conta com um ponto verde (embaixo, acima do seu nome).

### O token vence a cada 60 dias

Antes de vencer, rode:

```bash
npm run renovar-token
```

O comando mostra um token novo. Troque o valor de `IG_ACCESS_TOKEN` no `.env` e na Vercel e faça um novo deploy. Se o token já venceu, gere outro no painel da Meta (passo 3).

### Usando o login do Facebook (opcional)

Se a empresa já usa uma Página do Facebook ligada ao Instagram e um token de usuário do sistema do Gerenciador de Negócios (que não vence), defina `IG_API_HOST=graph.facebook.com` e `IG_USER_ID` com o ID da conta do Instagram.

## Limites do Instagram

- Até 100 posts publicados pela API a cada 24 horas.
- Só JPEG. Legenda de até 2.200 caracteres e 30 hashtags; Stories não levam legenda nem figurinha de link pela API (por isso o fluxo assistido pelo celular).
- Posts publicados pela API só podem ser apagados pelo app do Instagram.

## IA em "Subir arte" (opcional)

Tudo pela Gemini, com uma chave só (`GEMINI_API_KEY`, gerada em [aistudio.google.com](https://aistudio.google.com) — **não confunda com a assinatura do app Gemini**: são cobranças separadas, uma pela conta do Google Cloud ligada à chave). Três ajudas, cada uma com seu próprio interruptor em Configurações (sem a chave, a Central funciona igual, só sem esses botões):

- **Legenda com IA:** a partir de uma frase curta, sugere um rascunho de legenda no tom da Netflex. Modelo barato (`gemini-3.5-flash-lite`), porque é um pedido só, sem conversa.
- **Chat com a IA** (`gemini-3.8-flash`): tira dúvidas, dá ideias de post ou ajuda com a legenda — dá para anexar uma imagem, a IA comenta o que vê. **Também desenha:** quando a pessoa pede uma arte, a IA chama o modelo de imagem, mostra o resultado na conversa (com botão de baixar, ou de usar no post quando o pedido vem de "Subir arte") e essa arte conta no limite do mês. Aparece em dois lugares: um balão curto dentro de "Subir arte" e a aba **Assistente IA**, na barra lateral — um chat de página inteira, estilo ChatGPT/Claude, com histórico de conversas salvo (Supabase, privado por pessoa).
- **Gerar arte com IA:** monta a cena descrita em 3D com a raposa da Netflex, já no formato do post (Stories 9:16, Feed 4:5 ou Quadrado). As duas artes em `public/marca/artes/` vão junto como referência do personagem, para a Gemini não inventar outra raposa. Sem texto na imagem, para não inventar preço nem errar acento. Modelo de imagem (`gemini-2.5-flash-image`).

Depois de definir a chave no `.env` (ou nas variáveis da Vercel), reinicie o servidor. Sem `GEMINI_API_KEY`, a aba "Assistente IA" some da barra lateral.

**Quanto custa por mês** (preços em [ai.google.dev/gemini-api/docs/pricing](https://ai.google.dev/gemini-api/docs/pricing), podem mudar):

| | Preço | Numa equipe pequena, uso normal |
|---|---|---|
| Gerar arte (`gemini-2.5-flash-image`) | US$ 0,039/imagem, **sem cota grátis** | domina o gasto — é o único item caro |
| Chat / Assistente IA (`gemini-3.8-flash`) | US$ 0,75 / 1M tokens de entrada, US$ 3,75 / 1M de saída | ~US$ 0,003 por mensagem — cem conversas no mês dão menos de US$ 0,50 |
| Legenda e dica (`gemini-3.5-flash-lite`) | US$ 0,30 / 1M tokens de entrada, US$ 2,50 / 1M de saída | frações de centavo por uso (uma legenda gasta ~60 tokens de entrada e ~50 de saída) |

Na prática, o gasto mensal é quase só o de "Gerar arte" — e o `LIMITE_IMAGENS_IA_POR_MES` (no `.env`) trava isso: depois do limite, o pedido é recusado sem chamar a Gemini (sem custo). Vem com `40` por padrão (US$ 1,56 ≈ R$8/mês nos preços atuais), e dá para subir ou zerar (0 = sem limite) a qualquer momento. Quanto ainda resta aparece em "Subir arte", ao lado do botão, e no Assistente IA, acima do campo — em laranja quando está acabando. Configurações mostra o total usado no mês.

Importante: esse modelo de imagem não tem camada gratuita — a conta do Google Cloud ligada à chave precisa ter **faturamento ativado** (um cartão cadastrado) para "Gerar arte" funcionar; sem isso a Gemini recusa o pedido com erro de cota.

`gemini-2.5-flash-image` está previsto para sair do ar em outubro de 2026 (a própria Google já avisa isso na documentação). Não é urgente trocar agora, mas quando chegar a hora, o substituto oficial é `gemini-3.1-flash-image` — só que custa mais (US$ 0,067/imagem em vez de US$ 0,039).

**Sobre vídeo:** a Central não gera nem publica vídeo. Geração de vídeo por IA custa bem mais por criação (minutos de processamento, preço por segundo de vídeo) e o Instagram trata Reels como um tipo de post totalmente diferente, que o painel de publicação (`api/_instagram.js`) ainda não sabe montar. Seria um projeto à parte, não uma extensão do que existe.

## Arquivos

```
public/                 o painel (abre no navegador, sem build)
  index.html
  app.js                esqueleto: sessão, barra lateral, rotas, contadores ao vivo
  styles.css
  render.js             desenho da imagem do comunicado (4 artes × 3 formatos)
  tipos.js              assuntos, tipos de comunicado, textos e cores padrão
  nucleo/               código compartilhado entre páginas
    sessao.js           conexão com o Supabase, perfil, configurações da equipe
    entrada.js          tela de login (senha + código do e-mail)
    codigo.js           campo de código de 6 números (uma casa por número)
    ui.js               componentes pequenos: ícones, diálogos, notificação
    publicacao.js       painel "quando publicar" (comunicado e arte)
    revisao.js          diálogo de revisão antes de publicar
    ocorrencias.js       ocorrências abertas e tempo de reparo
  paginas/              uma página por rota (#inicio, #criar, #artes…)
  marca/                logo, símbolo e ícones da marca em vetor, e os ícones do app
    artes/              as quatro artes-modelo com a raposa, e as duas de referência do mascote para a IA
api/                     servidor (vira funções na Vercel)
  entrar.js, verificacao.js, conta.js, equipe.js, posts.js, status.js, config-publica.js, cron.js
  legenda-ia.js, imagem-ia.js, chat-ia.js, conversas-ia.js    IA opcional
  _lib.js, _supabase.js, _instagram.js, _push.js, _publicacao.js, _ia.js, _codigos.js, _email.js   utilidades internas
server.js                servidor para rodar no computador
supabase/schema.sql       banco de dados (tabelas, regras de acesso, gatilhos)
supabase/agenda.sql       agenda em produção (pg_cron)
scripts/                 configurar-supabase.js, renovar-token.js, gerar-chaves-avisos.js
```

Para mudar os textos padrão, cores ou criar um tipo de comunicado novo, edite `public/tipos.js`.
