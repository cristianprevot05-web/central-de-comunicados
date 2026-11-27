// Rascunho de legenda com IA para "Subir arte" (só texto — barato). Qualquer pessoa da equipe
// logada pode usar; a legenda gerada é só um rascunho, a pessoa revê antes de publicar.
import { erro, lerJson, responder, rota, usuarioDe } from './_lib.js';
import { gerarLegenda, iaConfigurada } from './_ia.js';

export default rota(async (req, res) => {
  if (req.method !== 'POST') return responder(res, 405, { error: 'Use POST.' });
  await usuarioDe(req);
  if (!iaConfigurada()) {
    throw erro(503, 'A legenda com IA ainda não está configurada. Defina GEMINI_API_KEY no servidor (veja o README).');
  }
  const { descricao } = await lerJson(req);
  const limpa = String(descricao || '').trim();
  if (!limpa) throw erro(400, 'Descreva em poucas palavras o que a arte anuncia.');
  const legenda = await gerarLegenda({ descricao: limpa.slice(0, 400) });
  return responder(res, 200, { legenda });
});
