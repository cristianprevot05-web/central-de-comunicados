// Chat com a IA para tirar dúvidas, pedir ideias ou ajuda com a legenda. Cada troca de mensagem
// salva a conversa inteira em conversas_ia (uma por pessoa), para dar para reabrir depois em
// "Assistente IA" → Histórico. O navegador manda a conversa completa a cada mensagem; só o que é
// realmente enviado para a Claude fica limitado (MAXIMO_MENSAGENS), para controlar o custo — o que
// fica salvo no banco não é cortado.
import { erro, lerJson, responder, rota, usuarioDe } from './_lib.js';
import { admin } from './_supabase.js';
import { LIMITE_IMAGENS_MENSAL, conversar, gerarImagem, guardarArte, iaConfigurada, imagemIaConfigurada, usoImagemNoMes } from './_ia.js';

const MAXIMO_MENSAGENS = 12;
const MAXIMO_MENSAGENS_SALVAS = 200; // proteção contra um cliente com defeito, não um limite de uso normal
const TAMANHO_MAXIMO_IMAGEM = 2_000_000; // ~2MB em base64 — a imagem já chega comprimida do navegador
const TIPOS_IMAGEM = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

function limparConteudo(content) {
  if (typeof content === 'string') return content.trim().slice(0, 1000) || null;
  if (!Array.isArray(content)) return null;
  const blocos = [];
  for (const bloco of content) {
    if (bloco?.type === 'text' && typeof bloco.text === 'string' && bloco.text.trim()) {
      blocos.push({ type: 'text', text: bloco.text.slice(0, 1000) });
    } else if (bloco?.type === 'arte' && typeof bloco.url === 'string' && bloco.url.startsWith(`${process.env.SUPABASE_URL}/storage/`)) {
      // Arte que a própria Central desenhou e guardou: só o endereço dela volta na conversa.
      blocos.push({ type: 'arte', url: bloco.url, descricao: String(bloco.descricao || '').slice(0, 200) });
    } else if (
      bloco?.type === 'image' &&
      bloco.source?.type === 'base64' &&
      TIPOS_IMAGEM.has(bloco.source.media_type) &&
      typeof bloco.source.data === 'string' &&
      bloco.source.data.length <= TAMANHO_MAXIMO_IMAGEM
    ) {
      blocos.push({ type: 'image', source: { type: 'base64', media_type: bloco.source.media_type, data: bloco.source.data } });
    }
  }
  return blocos.length ? blocos : null;
}

function textoDe(content) {
  if (typeof content === 'string') return content;
  return content?.find((b) => b.type === 'text')?.text || '';
}

function tituloDe(mensagens) {
  const primeira = mensagens.find((m) => m.role === 'user');
  return textoDe(primeira?.content).slice(0, 60) || 'Conversa com imagem';
}

export default rota(async (req, res) => {
  if (req.method !== 'POST') return responder(res, 405, { error: 'Use POST.' });
  const usuario = await usuarioDe(req);
  if (!iaConfigurada()) {
    throw erro(503, 'O chat com IA ainda não está configurado. Defina GEMINI_API_KEY no servidor (veja o README).');
  }
  const { mensagens, conversaId } = await lerJson(req);
  if (!Array.isArray(mensagens) || !mensagens.length) throw erro(400, 'Escreva uma mensagem.');
  if (mensagens.length > MAXIMO_MENSAGENS_SALVAS) throw erro(400, 'Essa conversa ficou grande demais. Comece uma nova.');

  const completas = mensagens
    .filter((m) => m && ['user', 'assistant'].includes(m.role))
    .map((m) => ({ role: m.role, content: limparConteudo(m.content) }))
    .filter((m) => m.content !== null);
  if (!completas.length || completas[completas.length - 1].role !== 'user') throw erro(400, 'Escreva uma mensagem.');

  // A IA pode pedir uma arte: ela é desenhada na hora (conta no limite do mês), guardada e mostrada
  // no chat. Sem GEMINI_API_KEY para imagem, a ferramenta nem é oferecida e ela responde só em texto.
  let arte = null;
  const { texto, arte: feita } = await conversar({
    mensagens: completas.slice(-MAXIMO_MENSAGENS),
    gerarArte: imagemIaConfigurada()
      ? async ({ descricao, formato }) => {
          const imagem = await gerarImagem({ descricao, formato });
          arte = { type: 'arte', url: await guardarArte(imagem, usuario.id), descricao };
          return arte;
        }
      : null,
  });
  const resposta = texto;
  const conteudoDaIA = feita ? [{ type: 'text', text: resposta }, arte] : resposta;
  const atualizadas = [...completas, { role: 'assistant', content: conteudoDaIA }];
  const titulo = tituloDe(atualizadas);

  let id = conversaId;
  if (id) {
    await admin().from('conversas_ia').update({ mensagens: atualizadas, titulo, atualizado_em: new Date().toISOString() }).eq('id', id).eq('usuario', usuario.id);
  } else {
    const { data } = await admin().from('conversas_ia').insert({ usuario: usuario.id, mensagens: atualizadas, titulo }).select('id').single();
    id = data?.id || null;
  }
  return responder(res, 200, {
    resposta,
    arte,
    conversaId: id,
    titulo,
    uso: LIMITE_IMAGENS_MENSAL > 0 ? { mes: await usoImagemNoMes(), limite: LIMITE_IMAGENS_MENSAL } : null,
  });
});
