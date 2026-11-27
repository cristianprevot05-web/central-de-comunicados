-- Central de comunicados Netflex: banco de dados no Supabase.
-- Como usar: Supabase → SQL Editor → New query → cole este arquivo inteiro → Run.
-- Pode rodar de novo sem medo: tudo usa "if not exists" / "or replace".

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Perfis da equipe (um por usuário do Supabase Auth)
-- ---------------------------------------------------------------------------

create table if not exists public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null default '',
  email text not null default '',
  papel text not null default 'editor' check (papel in ('admin', 'editor')),
  ativo boolean not null default false,
  trocar_senha boolean not null default false,
  criado_em timestamptz not null default now()
);

-- Quem entra pelo Auth ganha um perfil. O primeiro usuário da equipe vira administrador.
-- Os outros só nascem ativos se foram adicionados pela Central (marca em app_metadata, que só o
-- servidor consegue gravar). Uma conta criada por fora, com o cadastro aberto, fica desativada.
create or replace function public.criar_perfil()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  primeiro boolean := not exists (select 1 from public.perfis);
begin
  insert into public.perfis (id, nome, email, papel, ativo, trocar_senha)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'nome', split_part(new.email, '@', 1)),
    new.email,
    case when primeiro then 'admin' else 'editor' end,
    primeiro or coalesce(new.raw_app_meta_data ->> 'central', '') = 'equipe',
    not primeiro
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario
  after insert on auth.users
  for each row execute function public.criar_perfil();

-- ---------------------------------------------------------------------------
-- Sessões e verificação em duas etapas por e-mail
-- ---------------------------------------------------------------------------

-- Quem liga a verificação recebe um código por e-mail a cada vez que entra.
alter table public.perfis add column if not exists duas_etapas boolean not null default false;

-- Sessões abertas pela Central, depois de conferir a senha (em /api/entrar). O Supabase também deixa
-- entrar só com um código mandado para o e-mail, sem senha: sessões assim não estão aqui e não
-- enxergam nada. codigo_em é quando a pessoa confirmou o código do e-mail nesta sessão.
create table if not exists public.sessoes (
  sessao uuid primary key,
  usuario uuid not null references public.perfis (id) on delete cascade,
  criado_em timestamptz not null default now(),
  codigo_em timestamptz
);

create index if not exists sessoes_por_usuario on public.sessoes (usuario);

-- Códigos de 6 números mandados por e-mail. Só o hash fica guardado; vencem em 10 minutos.
-- "entrar": o código de cada entrada. "ligar": confirma o e-mail antes de ligar a verificação.
create table if not exists public.codigos_verificacao (
  id bigint generated always as identity primary key,
  sessao uuid not null references public.sessoes (sessao) on delete cascade,
  usuario uuid not null references public.perfis (id) on delete cascade,
  finalidade text not null check (finalidade in ('entrar', 'ligar')),
  codigo_hash text not null,
  expira_em timestamptz not null,
  tentativas integer not null default 0,
  criado_em timestamptz not null default now()
);

create index if not exists codigos_por_sessao on public.codigos_verificacao (sessao, criado_em desc);
create index if not exists codigos_por_usuario on public.codigos_verificacao (usuario, criado_em desc);

-- Aparelhos salvos: depois de confirmar o código, a pessoa pode salvar o aparelho por 30 dias, e nele
-- a entrada pede só a senha. O aparelho guarda um segredo num cookie; aqui fica só o hash dele.
create table if not exists public.aparelhos_confiaveis (
  id bigint generated always as identity primary key,
  usuario uuid not null references public.perfis (id) on delete cascade,
  token_hash text not null unique,
  nome text not null default '',
  criado_em timestamptz not null default now(),
  usado_em timestamptz not null default now(),
  expira_em timestamptz not null
);

create index if not exists aparelhos_por_usuario on public.aparelhos_confiaveis (usuario);

-- A sessão de quem pede passou pela senha da Central e, se a pessoa usa duas etapas, pelo código.
create or replace function public.sessao_liberada()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.sessoes s
    join public.perfis p on p.id = s.usuario
    where s.sessao = nullif(auth.jwt() ->> 'session_id', '')::uuid
      and s.usuario = auth.uid()
      and (not p.duas_etapas or s.codigo_em is not null)
  );
$$;

create or replace function public.eh_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel = 'admin' and ativo) and public.sessao_liberada();
$$;

create or replace function public.eh_ativo()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo) and public.sessao_liberada();
$$;

-- ---------------------------------------------------------------------------
-- Posts: comunicados montados no painel e artes enviadas
-- ---------------------------------------------------------------------------

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  criado_por uuid not null default auth.uid() references public.perfis (id),
  origem text not null check (origem in ('modelo', 'arte')),
  titulo text not null default '',
  assunto text,
  tipo text,
  formato text not null default 'feed' check (formato in ('feed', 'stories', 'quadrado')),
  legenda text not null default '',
  link text,
  imagens text[] not null default '{}',
  dados jsonb,
  status text not null default 'rascunho'
    check (status in ('rascunho', 'aguardando', 'reprovado', 'agendado', 'publicando', 'publicado', 'falhou', 'no_celular', 'cancelado')),
  agendado_para timestamptz,
  motivo text,
  aprovado_por uuid references public.perfis (id),
  aprovado_em timestamptz,
  publicado_em timestamptz,
  publicado_por uuid references public.perfis (id),
  permalink text,
  ig_media_id text,
  erro text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists posts_agenda on public.posts (status, agendado_para);
create index if not exists posts_recentes on public.posts (criado_em desc);

-- A situação do post (aprovar, agendar, publicar…) só muda pelo servidor, que confere o papel
-- de quem pediu e registra tudo. Pelo navegador dá para editar o conteúdo, não a situação.
create or replace function public.proteger_post()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.atualizado_em := now();
  if auth.role() = 'service_role' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'rascunho';
    new.criado_por := auth.uid();
    new.aprovado_por := null;
    new.aprovado_em := null;
    return new;
  end if;
  if new.status is distinct from old.status
     or new.aprovado_por is distinct from old.aprovado_por
     or new.publicado_em is distinct from old.publicado_em
     or new.criado_por is distinct from old.criado_por then
    raise exception 'A situação do post só muda pelo painel (aprovar, agendar, publicar).';
  end if;
  if old.status not in ('rascunho', 'reprovado') then
    raise exception 'Este post já foi enviado. Cancele o envio para editar.';
  end if;
  return new;
end;
$$;

drop trigger if exists proteger_post on public.posts;
create trigger proteger_post
  before insert or update on public.posts
  for each row execute function public.proteger_post();

-- ---------------------------------------------------------------------------
-- Registro de atividades: quem fez o quê, quando e de onde. Não dá para editar nem apagar.
-- ---------------------------------------------------------------------------

create table if not exists public.atividades (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  ator uuid references public.perfis (id) on delete set null,
  ator_nome text not null default '',
  acao text not null,
  alvo text,
  alvo_id uuid,
  detalhes jsonb not null default '{}',
  ip text,
  agente text
);

create index if not exists atividades_recentes on public.atividades (criado_em desc);

create or replace function public.ip_da_requisicao()
returns text
language sql
stable
set search_path = public
as $$
  select nullif(split_part(coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1), '');
$$;

-- Edições feitas direto pelo navegador (criar e alterar rascunho, excluir) entram sozinhas no registro.
-- O que passa pelo servidor (aprovar, publicar…) o servidor registra com o nome de quem pediu.
create or replace function public.registrar_mudanca_post()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  quem uuid := auth.uid();
  nome text;
  registro public.posts;
begin
  if quem is null then
    return coalesce(new, old);
  end if;
  -- Trocar só as imagens faz parte de salvar: não vira uma linha a mais no registro.
  if tg_op = 'UPDATE' and (to_jsonb(new) - 'imagens' - 'atualizado_em') = (to_jsonb(old) - 'imagens' - 'atualizado_em') then
    return new;
  end if;
  select perfis.nome into nome from public.perfis where id = quem;
  registro := coalesce(new, old);
  insert into public.atividades (ator, ator_nome, acao, alvo, alvo_id, detalhes, ip, agente)
  values (
    quem,
    coalesce(nome, ''),
    case tg_op when 'INSERT' then 'criou o post' when 'UPDATE' then 'editou o post' else 'excluiu o post' end,
    registro.titulo,
    registro.id,
    jsonb_build_object('origem', registro.origem, 'formato', registro.formato, 'status', registro.status),
    public.ip_da_requisicao(),
    current_setting('request.headers', true)::json ->> 'user-agent'
  );
  return coalesce(new, old);
end;
$$;

drop trigger if exists registrar_mudanca_post on public.posts;
create trigger registrar_mudanca_post
  after insert or update or delete on public.posts
  for each row execute function public.registrar_mudanca_post();

-- ---------------------------------------------------------------------------
-- Tentativas de login (para bloquear quem erra a senha muitas vezes)
-- ---------------------------------------------------------------------------

create table if not exists public.tentativas_login (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  email text not null,
  ip text,
  sucesso boolean not null
);

create index if not exists tentativas_login_recentes on public.tentativas_login (email, criado_em desc);
create index if not exists tentativas_login_por_ip on public.tentativas_login (ip, criado_em desc);

-- ---------------------------------------------------------------------------
-- Configurações da equipe (contatos, padrões de visual…) e avisos no celular
-- ---------------------------------------------------------------------------

create table if not exists public.configuracoes (
  chave text primary key,
  valor jsonb not null,
  atualizado_por uuid references public.perfis (id) on delete set null,
  atualizado_em timestamptz not null default now()
);

create table if not exists public.inscricoes_push (
  id bigint generated always as identity primary key,
  usuario uuid not null references public.perfis (id) on delete cascade,
  endpoint text not null unique,
  chaves jsonb not null,
  aparelho text,
  criado_em timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Uso de IA (conta quantas artes a Gemini já gerou no mês, para dar para o
-- servidor recusar novos pedidos sem gastar, quando bater o limite combinado)
-- ---------------------------------------------------------------------------

create table if not exists public.uso_ia_imagem (
  mes date primary key,
  contagem integer not null default 0
);

-- Soma 1 de forma atômica (evita perder contagem se duas gerações acontecerem juntas)
create or replace function public.incrementar_uso_ia_imagem(p_mes date)
returns integer
language sql
security definer
set search_path = public
as $$
  insert into public.uso_ia_imagem (mes, contagem)
  values (p_mes, 1)
  on conflict (mes) do update set contagem = uso_ia_imagem.contagem + 1
  returning contagem;
$$;

-- ---------------------------------------------------------------------------
-- Conversas do Assistente IA (uma linha por conversa, mensagens inteiras em jsonb;
-- cada pessoa só vê as próprias — não é um dado da equipe, como posts ou atividades)
-- ---------------------------------------------------------------------------

create table if not exists public.conversas_ia (
  id uuid primary key default gen_random_uuid(),
  usuario uuid not null references public.perfis (id) on delete cascade,
  titulo text not null default 'Nova conversa',
  mensagens jsonb not null default '[]',
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists conversas_ia_por_usuario on public.conversas_ia (usuario, atualizado_em desc);

-- ---------------------------------------------------------------------------
-- Regras de acesso (RLS)
-- ---------------------------------------------------------------------------

alter table public.perfis enable row level security;
alter table public.posts enable row level security;
alter table public.atividades enable row level security;
alter table public.tentativas_login enable row level security;
alter table public.configuracoes enable row level security;
alter table public.inscricoes_push enable row level security;
alter table public.uso_ia_imagem enable row level security;
alter table public.conversas_ia enable row level security;
alter table public.sessoes enable row level security;
alter table public.codigos_verificacao enable row level security;
alter table public.aparelhos_confiaveis enable row level security;

drop policy if exists "equipe vê a equipe" on public.perfis;
create policy "equipe vê a equipe" on public.perfis for select to authenticated using (public.eh_ativo());

drop policy if exists "equipe vê os posts" on public.posts;
create policy "equipe vê os posts" on public.posts for select to authenticated using (public.eh_ativo());

drop policy if exists "equipe cria posts" on public.posts;
create policy "equipe cria posts" on public.posts for insert to authenticated with check (public.eh_ativo());

drop policy if exists "autor ou admin edita rascunho" on public.posts;
create policy "autor ou admin edita rascunho" on public.posts for update to authenticated
  using (public.eh_ativo() and (criado_por = auth.uid() or public.eh_admin()));

drop policy if exists "autor ou admin exclui rascunho" on public.posts;
create policy "autor ou admin exclui rascunho" on public.posts for delete to authenticated
  using (
    public.eh_ativo()
    and (criado_por = auth.uid() or public.eh_admin())
    and status in ('rascunho', 'reprovado', 'cancelado', 'falhou')
  );

-- Só administradores leem o registro. Ninguém escreve nele pelo navegador.
drop policy if exists "admin lê atividades" on public.atividades;
create policy "admin lê atividades" on public.atividades for select to authenticated using (public.eh_admin());

drop policy if exists "equipe lê configurações" on public.configuracoes;
create policy "equipe lê configurações" on public.configuracoes for select to authenticated using (public.eh_ativo());

drop policy if exists "admin grava configurações" on public.configuracoes;
create policy "admin grava configurações" on public.configuracoes for all to authenticated
  using (public.eh_admin()) with check (public.eh_admin());

drop policy if exists "cada um cuida dos seus avisos" on public.inscricoes_push;
create policy "cada um cuida dos seus avisos" on public.inscricoes_push for all to authenticated
  using (usuario = auth.uid()) with check (usuario = auth.uid());

-- ---------------------------------------------------------------------------
-- Arquivos: as imagens dos posts ficam públicas (o Instagram precisa baixar pelo link)
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('posts', 'posts', true)
on conflict (id) do update set public = true;

drop policy if exists "equipe envia imagens" on storage.objects;
create policy "equipe envia imagens" on storage.objects for insert to authenticated
  with check (bucket_id = 'posts' and public.eh_ativo());

drop policy if exists "equipe troca imagens" on storage.objects;
create policy "equipe troca imagens" on storage.objects for update to authenticated
  using (bucket_id = 'posts' and public.eh_ativo());

drop policy if exists "equipe apaga imagens" on storage.objects;
create policy "equipe apaga imagens" on storage.objects for delete to authenticated
  using (bucket_id = 'posts' and public.eh_ativo());

-- ---------------------------------------------------------------------------
-- Registro das mudanças nas configurações da equipe
-- ---------------------------------------------------------------------------

create or replace function public.registrar_mudanca_configuracao()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  quem uuid := auth.uid();
  nome text;
begin
  if quem is null then
    return new;
  end if;
  select perfis.nome into nome from public.perfis where id = quem;
  insert into public.atividades (ator, ator_nome, acao, alvo, detalhes, ip, agente)
  values (
    quem,
    coalesce(nome, ''),
    'mudou as configurações',
    case new.chave when 'contatos' then 'Contatos nos posts' when 'padroes' then 'Visual de cada assunto' else new.chave end,
    jsonb_build_object('antes', case when tg_op = 'UPDATE' then old.valor end, 'depois', new.valor),
    public.ip_da_requisicao(),
    current_setting('request.headers', true)::json ->> 'user-agent'
  );
  return new;
end;
$$;

drop trigger if exists registrar_mudanca_configuracao on public.configuracoes;
create trigger registrar_mudanca_configuracao
  after insert or update on public.configuracoes
  for each row execute function public.registrar_mudanca_configuracao();

-- ---------------------------------------------------------------------------
-- Atualização ao vivo: a agenda e os contadores mudam sozinhos em todas as telas
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'posts'
  ) then
    alter publication supabase_realtime add table public.posts;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Essas funções existem só para gatilhos, políticas de RLS e o servidor, nunca para serem chamadas
-- direto. Sem isto, o Supabase expõe toda função por padrão na API REST (/rest/v1/rpc/...), mesmo
-- sem login. O "revoke" tem que ser de public: anon e authenticated herdam dele.
-- ---------------------------------------------------------------------------

revoke execute on function public.criar_perfil() from public;
revoke execute on function public.registrar_mudanca_post() from public;
revoke execute on function public.registrar_mudanca_configuracao() from public;
revoke execute on function public.incrementar_uso_ia_imagem(date) from public;
revoke execute on function public.sessao_liberada() from public;

-- eh_ativo e eh_admin são chamadas pelas políticas de RLS com o papel de quem está logado:
-- authenticated precisa continuar podendo executar, senão nenhuma consulta do navegador funciona.
revoke execute on function public.eh_admin() from public;
revoke execute on function public.eh_ativo() from public;
grant execute on function public.eh_admin() to authenticated;
grant execute on function public.eh_ativo() to authenticated;
