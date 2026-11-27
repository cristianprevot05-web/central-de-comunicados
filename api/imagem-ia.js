// Gera uma arte com IA a partir de uma descrição, para "Subir arte". A imagem volta como
// base64: o navegador trata como se fosse um arquivo enviado, passando pelo mesmo ajuste de
// formato e cor de fundo de qualquer outra arte.
import { erro, lerJson, responder, rota, usuarioDe } from './_lib.js';
import { LIMITE_IMAGENS_MENSAL, gerarImagem, imagemIaConfigurada, usoImagemNoMes } from './_ia.js';

export default rota(async (req, res) => {
  if (req.method !== 'POST') return responder(res, 405, { error: 'Use POST.' });
  await usuarioDe(req);
  if (!imagemIaConfigurada()) {
    throw erro(503, 'A geração de arte com IA ainda não está configurada. Defina GEMINI_API_KEY no servidor (veja o README).');
  }
  const { descricao, formato } = await lerJson(req);
  const limpa = String(descricao || '').trim();
  if (!limpa) throw erro(400, 'Descreva em poucas palavras a arte que você quer.');
  const { base64, mimeType } = await gerarImagem({ descricao: limpa.slice(0, 400), formato });
  return responder(res, 200, {
    imagem: `data:${mimeType};base64,${base64}`,
    uso: LIMITE_IMAGENS_MENSAL > 0 ? { mes: await usoImagemNoMes(), limite: LIMITE_IMAGENS_MENSAL } : null,
  });
});
