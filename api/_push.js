// Avisos no celular e no computador (Web Push), sem custo: o navegador entrega o aviso.
import webpush from 'web-push';
import { admin } from './_supabase.js';

let configurado = null;

export function pushConfigurado() {
  if (configurado === null) {
    configurado = Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
    if (configurado) {
      webpush.setVapidDetails(
        `mailto:${process.env.VAPID_EMAIL || 'contato@internetflex.com.br'}`,
        process.env.VAPID_PUBLIC_KEY,
        process.env.VAPID_PRIVATE_KEY,
      );
    }
  }
  return configurado;
}

// Envia para todos os aparelhos das pessoas indicadas. Aparelhos que não existem mais são apagados.
export async function avisar(usuarios, { titulo, texto, url = '/', tag }) {
  if (!pushConfigurado() || !usuarios.length) return;
  const { data: inscricoes } = await admin().from('inscricoes_push').select('*').in('usuario', usuarios);
  const carga = JSON.stringify({ titulo, texto, url, tag });
  await Promise.all(
    (inscricoes || []).map(async (inscricao) => {
      try {
        await webpush.sendNotification({ endpoint: inscricao.endpoint, keys: inscricao.chaves }, carga, { TTL: 3600 });
      } catch (e) {
        if (e.statusCode === 404 || e.statusCode === 410) await admin().from('inscricoes_push').delete().eq('id', inscricao.id);
        else console.error('Aviso não enviado:', e.statusCode || e.message);
      }
    }),
  );
}

export async function idsDosAdmins() {
  const { data } = await admin().from('perfis').select('id').eq('papel', 'admin').eq('ativo', true);
  return (data || []).map((perfil) => perfil.id);
}
