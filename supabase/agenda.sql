-- Agenda em produção: a cada minuto o Supabase chama a Central para publicar o que chegou na hora.
-- (No computador isso não é preciso: o server.js já faz a mesma coisa sozinho.)
--
-- Antes de rodar, troque duas coisas aqui embaixo:
--   SEU-SITE.vercel.app  → o endereço da Central na Vercel
--   COLE-O-CRON_SECRET   → o valor de CRON_SECRET do .env (o mesmo que está na Vercel)
--
-- O segredo fica guardado no cofre do Supabase (Vault), não no texto da tarefa.

create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
declare
  existente uuid;
begin
  select id into existente from vault.secrets where name = 'central_cron_secret';
  if existente is null then
    perform vault.create_secret('COLE-O-CRON_SECRET', 'central_cron_secret', 'Segredo da rota /api/cron da Central');
  else
    perform vault.update_secret(existente, 'COLE-O-CRON_SECRET');
  end if;
end;
$$;

select cron.unschedule(jobid) from cron.job where jobname = 'central-agenda';

select cron.schedule(
  'central-agenda',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://SEU-SITE.vercel.app/api/cron',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'central_cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
  $$
);

-- Para conferir se está rodando:
--   select * from cron.job_run_details where jobid = (select jobid from cron.job where jobname = 'central-agenda') order by start_time desc limit 5;
--   select * from net._http_response order by created desc limit 5;
