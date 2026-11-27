// Sessão: conexão com o Supabase, quem está logado e as configurações da equipe.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { armazenamento } from './ui.js';

export const eventos = new EventTarget();

export const app = {
  config: null, // /api/config-publica
  perfil: null, // perfil de quem está logado
  equipe: { contatos: null, padroes: null }, // configurações compartilhadas
  servidor: null, // /api/status
};

let cliente = null;

export const sb = () => cliente;
export const ehAdmin = () => app.perfil?.papel === 'admin';

// Contatos que aparecem nos posts do @provedornetflex, até a equipe salvar os seus.
export const CONTATOS_PADRAO = {
  whatsapp: '(21) 4063-8488',
  site: 'internetflex.com.br',
  instagram: 'provedornetflex',
  recado: 'Funcionamento do call center 24h',
  hashtags: '#provedornetflex',
};

export async function iniciarSupabase() {
  app.config = await fetch('/api/config-publica').then((r) => r.json());
  if (app.config.supabaseUrl) {
    cliente = createClient(app.config.supabaseUrl, app.config.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    });
  }
  return app.config;
}

export async function tokenAtual() {
  if (!cliente) return null;
  const { data } = await cliente.auth.getSession();
  return data.session?.access_token || null;
}

// Chamada às rotas do servidor com o token de quem está logado.
export async function api(caminho, { metodo = 'GET', corpo } = {}) {
  const token = await tokenAtual();
  let resposta;
  try {
    resposta = await fetch(caminho, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
  } catch {
    throw new Error('Sem resposta do servidor. Confira sua internet e tente de novo.');
  }
  const dados = await resposta.json().catch(() => ({}));
  if (resposta.status === 401) eventos.dispatchEvent(new CustomEvent('sessao-expirou', { detail: dados.error }));
  if (!resposta.ok) throw new Error(dados.error || `O servidor respondeu com erro ${resposta.status}.`);
  return dados;
}

export async function carregarPerfil() {
  const { data: usuario } = await cliente.auth.getUser();
  if (!usuario?.user) return null;
  const { data: perfil } = await cliente.from('perfis').select('*').eq('id', usuario.user.id).single();
  app.perfil = perfil || null;
  return app.perfil;
}

export async function carregarConfiguracoesEquipe() {
  const { data } = await cliente.from('configuracoes').select('chave, valor');
  const mapa = Object.fromEntries((data || []).map((linha) => [linha.chave, linha.valor]));
  app.equipe.contatos = { ...CONTATOS_PADRAO, ...(mapa.contatos || {}) };
  app.equipe.padroes = mapa.padroes || null;
  eventos.dispatchEvent(new Event('configuracoes'));
  return app.equipe;
}

export async function salvarConfiguracaoEquipe(chave, valor) {
  const { error } = await cliente
    .from('configuracoes')
    .upsert({ chave, valor, atualizado_por: app.perfil.id, atualizado_em: new Date().toISOString() });
  if (error) throw new Error(error.message.includes('row-level') ? 'Só administradores podem mudar isso.' : error.message);
  await carregarConfiguracoesEquipe();
}

export async function carregarStatusServidor() {
  try {
    app.servidor = await api('/api/status');
  } catch (e) {
    app.servidor = { erro: e.message, instagram: { connected: false } };
  }
  eventos.dispatchEvent(new Event('servidor'));
  return app.servidor;
}

// Imagens dos posts ficam no Storage, pasta por post.
export function urlImagem(caminho) {
  return cliente.storage.from('posts').getPublicUrl(caminho).data.publicUrl;
}

export async function enviarImagens(postId, blobs) {
  const caminhos = [];
  const marca = Date.now();
  for (const [i, blob] of blobs.entries()) {
    const caminho = `${postId}/${marca}-${i + 1}.jpg`;
    const { error } = await cliente.storage.from('posts').upload(caminho, blob, { contentType: 'image/jpeg', upsert: true });
    if (error) throw new Error(`A imagem ${i + 1} não subiu: ${error.message}`);
    caminhos.push(caminho);
  }
  return caminhos;
}

export async function apagarImagens(caminhos) {
  if (caminhos && caminhos.length) await cliente.storage.from('posts').remove(caminhos);
}

// Cria ou atualiza o post (conteúdo) e, se vier imagem nova, troca as imagens antigas.
export async function salvarPost({ id, campos, blobs }) {
  let post;
  if (id) {
    const { data, error } = await cliente.from('posts').update(campos).eq('id', id).select().single();
    if (error) throw new Error(traduzirErro(error));
    post = data;
  } else {
    const { data, error } = await cliente.from('posts').insert(campos).select().single();
    if (error) throw new Error(traduzirErro(error));
    post = data;
  }
  if (blobs) {
    const antigas = post.imagens || [];
    const caminhos = await enviarImagens(post.id, blobs);
    const { data, error } = await cliente.from('posts').update({ imagens: caminhos }).eq('id', post.id).select().single();
    if (error) throw new Error(traduzirErro(error));
    post = data;
    apagarImagens(antigas.filter((c) => !caminhos.includes(c))).catch(() => {});
  }
  return post;
}

export function traduzirErro(error) {
  const texto = error?.message || String(error);
  if (/situação do post só muda/.test(texto)) return 'A situação do post só muda pelos botões do painel.';
  if (/já foi enviado/.test(texto)) return 'Este post já foi enviado. Cancele o envio para editar.';
  if (/row-level security/i.test(texto)) return 'Você não tem permissão para isso.';
  return texto;
}

export async function acaoPost(id, acao, extras = {}) {
  return api('/api/posts', { metodo: 'POST', corpo: { id, acao, ...extras } });
}

export const lembrarBarraRecolhida = {
  ler: () => armazenamento.ler('barraRecolhida', true),
  gravar: (valor) => armazenamento.gravar('barraRecolhida', valor),
};
