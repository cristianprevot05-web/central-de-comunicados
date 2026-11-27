// Conexões com o Supabase do lado do servidor.
// A chave secreta (service role) só existe aqui; o navegador usa a chave pública e as regras de acesso do banco.
import { createClient } from '@supabase/supabase-js';

let clienteAdmin = null;

export function supabaseConfigurado() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

const opcoes = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

// Acesso total, sem regras de acesso: use só depois de conferir quem está pedindo.
export function admin() {
  if (!clienteAdmin) clienteAdmin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, opcoes);
  return clienteAdmin;
}

// Cliente público descartável, usado para conferir a senha no login.
export function publico() {
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, opcoes);
}

export function urlPublicaImagem(caminho) {
  return admin().storage.from('posts').getPublicUrl(caminho).data.publicUrl;
}
