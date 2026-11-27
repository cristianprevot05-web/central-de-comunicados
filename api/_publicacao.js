// Publica um post aprovado: automático no feed e nos Stories sem link;
// Stories com link vão para o celular, porque a API do Instagram não coloca a figurinha de link.
import { registrar } from './_lib.js';
import { instagramConfigurado, publicar } from './_instagram.js';
import { avisar, idsDosAdmins } from './_push.js';
import { admin, urlPublicaImagem } from './_supabase.js';

const PRONTOS = ['agendado', 'aguardando', 'rascunho', 'falhou', 'reprovado'];

export async function processarPost(post, { req = null, ator = null } = {}) {
  // Trava: só um processo pega o post. Se outro já pegou, sai sem fazer nada.
  const { data: travado } = await admin()
    .from('posts')
    .update({ status: 'publicando', erro: null })
    .eq('id', post.id)
    .in('status', PRONTOS)
    .select()
    .maybeSingle();
  if (!travado) return { status: post.status, ignorado: true };

  const interessados = [...new Set([travado.criado_por, travado.aprovado_por, ...(await idsDosAdmins())].filter(Boolean))];

  if (travado.formato === 'stories' && travado.link) {
    await admin().from('posts').update({ status: 'no_celular' }).eq('id', travado.id);
    await registrar(req, ator, 'mandou o Story para o celular', { alvo: travado.titulo, alvoId: travado.id, detalhes: { link: travado.link } });
    await avisar(interessados, {
      titulo: 'Hora de postar o Story',
      texto: `“${travado.titulo}” tem link. Toque para abrir a imagem e o link no celular.`,
      url: `/#celular/${travado.id}`,
      tag: `story-${travado.id}`,
    });
    return { status: 'no_celular' };
  }

  try {
    if (!instagramConfigurado()) throw new Error('O Instagram não está conectado no servidor (IG_ACCESS_TOKEN).');
    const urls = travado.imagens.map(urlPublicaImagem);
    const resultado = await publicar(urls, { formato: travado.formato, legenda: travado.legenda });
    await admin()
      .from('posts')
      .update({
        status: 'publicado',
        publicado_em: new Date().toISOString(),
        publicado_por: ator ? ator.id : travado.aprovado_por,
        permalink: resultado.permalink,
        ig_media_id: resultado.id,
      })
      .eq('id', travado.id);
    await registrar(req, ator, ator ? 'publicou' : 'publicou pela agenda', {
      alvo: travado.titulo,
      alvoId: travado.id,
      detalhes: { formato: travado.formato, permalink: resultado.permalink },
    });
    await avisar([travado.criado_por].filter(Boolean), {
      titulo: 'Publicado',
      texto: `“${travado.titulo}” já está no Instagram.`,
      url: resultado.permalink || `/#agenda/${travado.id}`,
      tag: `post-${travado.id}`,
    });
    return { status: 'publicado', permalink: resultado.permalink };
  } catch (e) {
    await admin().from('posts').update({ status: 'falhou', erro: e.message }).eq('id', travado.id);
    await registrar(req, ator, 'tentou publicar e falhou', { alvo: travado.titulo, alvoId: travado.id, detalhes: { erro: e.message } });
    await avisar(interessados, {
      titulo: 'Não foi publicado',
      texto: `“${travado.titulo}”: ${e.message}`,
      url: `/#agenda/${travado.id}`,
      tag: `post-${travado.id}`,
    });
    return { status: 'falhou', erro: e.message };
  }
}

// Roda a cada minuto: publica o que já passou da hora.
export async function processarAgenda() {
  const { data: vencidos, error } = await admin()
    .from('posts')
    .select('*')
    .eq('status', 'agendado')
    .lte('agendado_para', new Date().toISOString())
    .order('agendado_para')
    .limit(10);
  if (error) throw new Error(error.message);
  const resultados = [];
  for (const post of vencidos || []) resultados.push({ id: post.id, ...(await processarPost(post)) });
  return resultados;
}
