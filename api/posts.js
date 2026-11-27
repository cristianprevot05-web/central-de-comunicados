// Ações sobre um post. É o único caminho para mudar a situação dele (enviar, aprovar, agendar,
// publicar…): o servidor confere quem pediu, aplica a regra da equipe e registra tudo.
import { erro, exigirAdmin, lerJson, registrar, responder, rota, usuarioDe } from './_lib.js';
import { processarPost } from './_publicacao.js';
import { avisar, idsDosAdmins } from './_push.js';
import { admin } from './_supabase.js';

function dataFutura(valor) {
  if (!valor) return null;
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) throw erro(400, 'Data de agendamento inválida.');
  if (data.getTime() < Date.now() - 60_000) throw erro(400, 'A data de agendamento já passou. Escolha um horário futuro.');
  return data.toISOString();
}

function exigirStatus(post, permitidos, mensagem) {
  if (!permitidos.includes(post.status)) throw erro(409, mensagem);
}

async function atualizar(id, campos) {
  const { data, error } = await admin().from('posts').update(campos).eq('id', id).select().single();
  if (error) throw erro(500, error.message);
  return data;
}

export default rota(async (req, res) => {
  if (req.method !== 'POST') return responder(res, 405, { error: 'Use POST.' });
  const usuario = await usuarioDe(req);
  const { id, acao, agendadoPara, motivo } = await lerJson(req);
  if (!id || !acao) throw erro(400, 'Informe o post e a ação.');

  const { data: post } = await admin().from('posts').select('*').eq('id', id).single();
  if (!post) throw erro(404, 'Post não encontrado. Ele pode ter sido excluído.');
  const autorOuAdmin = post.criado_por === usuario.id || usuario.papel === 'admin';
  const alvo = { alvo: post.titulo, alvoId: post.id };

  switch (acao) {
    // Quem montou manda para aprovação (com ou sem data). Admin pode aprovar direto com "agendar".
    case 'enviar': {
      if (!autorOuAdmin) throw erro(403, 'Só quem criou o post pode enviá-lo.');
      exigirStatus(post, ['rascunho', 'reprovado', 'falhou'], 'Este post já foi enviado.');
      if (!post.imagens.length) throw erro(400, 'Salve a imagem do post antes de enviar.');
      const quando = dataFutura(agendadoPara);
      const atualizado = await atualizar(id, { status: 'aguardando', agendado_para: quando, motivo: null, erro: null });
      await registrar(req, usuario, 'enviou para aprovação', { ...alvo, detalhes: { agendado_para: quando } });
      await avisar(await idsDosAdmins(), {
        titulo: 'Post esperando aprovação',
        texto: `${usuario.nome} enviou “${post.titulo}”.`,
        url: `/#agenda/${id}`,
        tag: `aprovar-${id}`,
      });
      return responder(res, 200, { post: atualizado });
    }

    case 'aprovar': {
      exigirAdmin(usuario);
      exigirStatus(post, ['aguardando'], 'Só dá para aprovar posts que estão esperando aprovação.');
      const quando = agendadoPara ? dataFutura(agendadoPara) : post.agendado_para;
      const campos = { aprovado_por: usuario.id, aprovado_em: new Date().toISOString(), motivo: null };
      await registrar(req, usuario, 'aprovou', { ...alvo, detalhes: { agendado_para: quando } });
      await avisar([post.criado_por], { titulo: 'Post aprovado', texto: `“${post.titulo}” foi aprovado por ${usuario.nome}.`, url: `/#agenda/${id}` });
      if (quando && new Date(quando).getTime() > Date.now()) {
        return responder(res, 200, { post: await atualizar(id, { ...campos, status: 'agendado', agendado_para: quando }) });
      }
      const aprovado = await atualizar(id, { ...campos, agendado_para: new Date().toISOString() });
      return responder(res, 200, { resultado: await processarPost(aprovado, { req, ator: usuario }) });
    }

    case 'reprovar': {
      exigirAdmin(usuario);
      exigirStatus(post, ['aguardando', 'agendado'], 'Este post não está esperando aprovação.');
      const texto = String(motivo || '').trim();
      if (!texto) throw erro(400, 'Diga o que precisa mudar, para quem criou saber o que ajustar.');
      const atualizado = await atualizar(id, { status: 'reprovado', motivo: texto.slice(0, 500), aprovado_por: null, aprovado_em: null });
      await registrar(req, usuario, 'pediu ajustes', { ...alvo, detalhes: { motivo: texto } });
      await avisar([post.criado_por], { titulo: 'Post precisa de ajustes', texto: `${usuario.nome}: ${texto}`, url: `/#criar/${id}` });
      return responder(res, 200, { post: atualizado });
    }

    // Admin: aprova e marca a data de uma vez (serve também para reagendar).
    case 'agendar': {
      exigirAdmin(usuario);
      exigirStatus(post, ['rascunho', 'aguardando', 'agendado', 'reprovado', 'falhou'], 'Este post não pode ser agendado agora.');
      if (!post.imagens.length) throw erro(400, 'Salve a imagem do post antes de agendar.');
      const quando = dataFutura(agendadoPara);
      if (!quando) throw erro(400, 'Escolha o dia e a hora.');
      const atualizado = await atualizar(id, {
        status: 'agendado',
        agendado_para: quando,
        aprovado_por: usuario.id,
        aprovado_em: new Date().toISOString(),
        motivo: null,
        erro: null,
      });
      await registrar(req, usuario, post.status === 'agendado' ? 'reagendou' : 'agendou', { ...alvo, detalhes: { agendado_para: quando } });
      return responder(res, 200, { post: atualizado });
    }

    case 'publicar-agora': {
      exigirAdmin(usuario);
      exigirStatus(post, ['rascunho', 'aguardando', 'agendado', 'reprovado', 'falhou'], 'Este post não pode ser publicado agora.');
      if (!post.imagens.length) throw erro(400, 'Salve a imagem do post antes de publicar.');
      const aprovado = await atualizar(id, { aprovado_por: usuario.id, aprovado_em: new Date().toISOString(), agendado_para: new Date().toISOString() });
      await registrar(req, usuario, 'mandou publicar agora', alvo);
      return responder(res, 200, { resultado: await processarPost(aprovado, { req, ator: usuario }) });
    }

    // Tira da fila e volta para rascunho, para poder editar.
    case 'cancelar': {
      if (!autorOuAdmin) throw erro(403, 'Só quem criou o post ou um administrador pode cancelar.');
      exigirStatus(post, ['aguardando', 'agendado'], 'Este post não está na fila.');
      const atualizado = await atualizar(id, { status: 'rascunho', aprovado_por: null, aprovado_em: null });
      await registrar(req, usuario, 'cancelou o envio', alvo);
      return responder(res, 200, { post: atualizado });
    }

    // Story com link: a pessoa postou pelo celular e confirma aqui.
    case 'marcar-publicado': {
      exigirStatus(post, ['no_celular'], 'Este post não está esperando publicação pelo celular.');
      const atualizado = await atualizar(id, { status: 'publicado', publicado_em: new Date().toISOString(), publicado_por: usuario.id });
      await registrar(req, usuario, 'postou o Story pelo celular', alvo);
      return responder(res, 200, { post: atualizado });
    }

    default:
      throw erro(400, 'Ação desconhecida.');
  }
});
