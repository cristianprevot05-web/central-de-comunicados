// Lista, abre e apaga conversas salvas do Assistente IA. Salvar uma conversa acontece direto em
// /api/chat-ia (a cada mensagem); este arquivo só cuida do histórico depois de salvo.
import { erro, lerJson, responder, rota, usuarioDe } from './_lib.js';
import { admin } from './_supabase.js';

export default rota(async (req, res) => {
  const usuario = await usuarioDe(req);

  if (req.method === 'GET') {
    const { data } = await admin()
      .from('conversas_ia')
      .select('id, titulo, atualizado_em')
      .eq('usuario', usuario.id)
      .order('atualizado_em', { ascending: false })
      .limit(50);
    return responder(res, 200, { conversas: data || [] });
  }

  if (req.method !== 'POST') return responder(res, 405, { error: 'Use GET ou POST.' });
  const { acao, id } = await lerJson(req);
  if (!id) throw erro(400, 'Falta dizer qual conversa.');

  if (acao === 'abrir') {
    const { data, error } = await admin().from('conversas_ia').select('id, titulo, mensagens').eq('id', id).eq('usuario', usuario.id).single();
    if (error || !data) throw erro(404, 'Conversa não encontrada.');
    return responder(res, 200, data);
  }
  if (acao === 'apagar') {
    await admin().from('conversas_ia').delete().eq('id', id).eq('usuario', usuario.id);
    return responder(res, 200, { ok: true });
  }
  throw erro(400, 'Ação inválida.');
});
