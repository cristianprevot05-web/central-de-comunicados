import { responder } from './_lib.js';
import { supabaseConfigurado } from './_supabase.js';

// Só o que pode ser público: o endereço do Supabase, a chave pública (protegida pelas regras
// de acesso do banco) e a chave pública dos avisos. A chave secreta nunca sai do servidor.
export default function handler(req, res) {
  responder(res, 200, {
    supabaseUrl: supabaseConfigurado() ? process.env.SUPABASE_URL : null,
    supabaseAnonKey: supabaseConfigurado() ? process.env.SUPABASE_ANON_KEY : null,
    vapidPublicKey: process.env.VAPID_PUBLIC_KEY || null,
    faltando: [
      !process.env.SUPABASE_URL && 'SUPABASE_URL',
      !process.env.SUPABASE_ANON_KEY && 'SUPABASE_ANON_KEY',
      !process.env.SUPABASE_SERVICE_ROLE_KEY && 'SUPABASE_SERVICE_ROLE_KEY',
    ].filter(Boolean),
  });
}
