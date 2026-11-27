// Publicação pela API oficial do Instagram (Content Publishing API).
// Padrão: "Instagram API com login do Instagram" (graph.instagram.com).
// Também funciona com o login do Facebook: IG_API_HOST=graph.facebook.com e IG_USER_ID.
import { esperar } from './_lib.js';

const host = () => process.env.IG_API_HOST || 'graph.instagram.com';
const versao = () => process.env.IG_API_VERSION || 'v23.0';

export function instagramConfigurado() {
  return Boolean(process.env.IG_ACCESS_TOKEN);
}

async function graph(caminho, { metodo = 'GET', parametros = {} } = {}) {
  const url = new URL(`https://${host()}/${versao()}/${caminho}`);
  const campos = new URLSearchParams({ ...parametros, access_token: process.env.IG_ACCESS_TOKEN });
  let resposta;
  if (metodo === 'GET') {
    url.search = campos.toString();
    resposta = await fetch(url);
  } else {
    resposta = await fetch(url, { method: metodo, body: campos });
  }
  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok || dados.error) {
    const e = dados.error || {};
    throw new Error(e.error_user_msg || e.message || `A API do Instagram respondeu ${resposta.status}.`);
  }
  return dados;
}

export async function buscarConta() {
  if (host().includes('instagram')) {
    const eu = await graph('me', { parametros: { fields: 'user_id,username' } });
    return { id: process.env.IG_USER_ID || eu.user_id, username: eu.username };
  }
  const id = process.env.IG_USER_ID;
  if (!id) throw new Error('Defina IG_USER_ID com o ID da conta profissional do Instagram.');
  const conta = await graph(id, { parametros: { fields: 'username' } });
  return { id, username: conta.username };
}

// O Instagram baixa cada imagem da URL pública e processa; só depois deixa publicar.
async function aguardarContainer(id) {
  for (let tentativa = 0; tentativa < 30; tentativa++) {
    const { status_code: status } = await graph(id, { parametros: { fields: 'status_code' } });
    if (status === 'FINISHED') return;
    if (status === 'ERROR' || status === 'EXPIRED') throw new Error('O Instagram não conseguiu processar a imagem.');
    await esperar(1500);
  }
}

async function criarContainer(contaId, parametros) {
  const { id } = await graph(`${contaId}/media`, { metodo: 'POST', parametros });
  await aguardarContainer(id);
  return id;
}

async function publicarContainer(contaId, containerId) {
  const post = await graph(`${contaId}/media_publish`, { metodo: 'POST', parametros: { creation_id: containerId } });
  let permalink = null;
  try {
    ({ permalink } = await graph(post.id, { parametros: { fields: 'permalink' } }));
  } catch {
    // O post já saiu; o link é só um extra (Stories nem sempre têm).
  }
  return { id: post.id, permalink };
}

/**
 * Publica no feed (uma imagem ou carrossel de até 10) ou nos Stories (um Story por imagem).
 * Stories não aceitam legenda.
 */
export async function publicar(urls, { formato, legenda = '' }) {
  if (!urls.length) throw new Error('O post não tem imagem.');
  const { id: contaId } = await buscarConta();

  if (formato === 'stories') {
    const resultados = [];
    for (const url of urls) {
      const container = await criarContainer(contaId, { image_url: url, media_type: 'STORIES' });
      resultados.push(await publicarContainer(contaId, container));
    }
    return resultados[resultados.length - 1];
  }

  if (urls.length === 1) {
    const container = await criarContainer(contaId, { image_url: urls[0], caption: legenda });
    return publicarContainer(contaId, container);
  }

  const itens = [];
  for (const url of urls.slice(0, 10)) itens.push(await criarContainer(contaId, { image_url: url, is_carousel_item: 'true' }));
  const carrossel = await criarContainer(contaId, { media_type: 'CAROUSEL', children: itens.join(','), caption: legenda });
  return publicarContainer(contaId, carrossel);
}
