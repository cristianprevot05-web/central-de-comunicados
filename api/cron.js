// Chamado a cada minuto pelo Supabase (pg_cron) em produção, ou pelo server.js no computador.
import { timingSafeEqual } from 'node:crypto';
import { responder, rota } from './_lib.js';
import { processarAgenda } from './_publicacao.js';
import { supabaseConfigurado } from './_supabase.js';

export default rota(async (req, res) => {
  const segredo = process.env.CRON_SECRET;
  const recebido = Buffer.from((req.headers.authorization || '').replace(/^Bearer /, ''));
  const esperado = Buffer.from(segredo || '');
  if (!segredo || recebido.length !== esperado.length || !timingSafeEqual(recebido, esperado)) {
    return responder(res, 401, { error: 'Não autorizado.' });
  }
  if (!supabaseConfigurado()) return responder(res, 503, { error: 'Supabase não configurado.' });
  const resultados = await processarAgenda();
  return responder(res, 200, { processados: resultados.length, resultados });
});
