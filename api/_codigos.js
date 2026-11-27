// Códigos de 6 números da verificação em duas etapas: gera, manda por e-mail e confere.
// Cada código vale para uma sessão só, por 10 minutos, e aceita 5 tentativas. Só o hash fica no banco.
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { erro } from './_lib.js';
import { admin } from './_supabase.js';
import { emailConfigurado, enviarEmail } from './_email.js';

const VALIDADE_MIN = 10;
const MAX_TENTATIVAS = 5;
const INTERVALO_SEG = 45; // entre dois envios para a mesma sessão
const MAX_ENVIOS = 5; // por pessoa, a cada 15 minutos

function hashDe(sessao, codigo) {
  return createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY).update(`${sessao}:${codigo}`).digest('hex');
}

export function mascararEmail(email) {
  const [nome, dominio] = String(email || '').split('@');
  if (!dominio) return '';
  return `${nome.slice(0, 2)}${'•'.repeat(Math.max(nome.length - 2, 3))}@${dominio}`;
}

function mensagem(codigo, finalidade) {
  const para = finalidade === 'ligar' ? 'ligar a verificação em duas etapas' : 'entrar na Central de comunicados';
  const aviso = `Ele vale por ${VALIDADE_MIN} minutos. Se não foi você, ignore este e-mail e troque sua senha.`;
  return {
    assunto: `${codigo} é o seu código da Central Netflex`,
    texto: `Seu código para ${para}: ${codigo}\n\n${aviso}`,
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:460px;margin:0 auto;padding:32px 24px;color:#0F2351">
  <p style="margin:0 0 10px;font-size:15px;line-height:1.5">Seu código para ${para}:</p>
  <p style="margin:0 0 22px;font-size:34px;font-weight:700;letter-spacing:8px">${codigo}</p>
  <p style="margin:0;font-size:13px;line-height:1.5;color:#5E6A85">${aviso}</p>
</div>`,
  };
}

// finalidade: "entrar" (o código de cada entrada) ou "ligar" (confirma o e-mail antes de ligar a verificação).
export async function enviarCodigo(usuario, sessao, finalidade) {
  if (!emailConfigurado()) throw erro(503, 'O servidor ainda não manda e-mails. Quem cuida do servidor configura a RESEND_API_KEY (veja o README).');
  const agora = Date.now();
  const { data: ultimo } = await admin()
    .from('codigos_verificacao')
    .select('criado_em')
    .eq('sessao', sessao)
    .order('criado_em', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (ultimo && agora - new Date(ultimo.criado_em).getTime() < INTERVALO_SEG * 1000) {
    throw erro(429, 'Acabamos de mandar um código. Espere alguns segundos para pedir outro.');
  }
  const { count } = await admin()
    .from('codigos_verificacao')
    .select('id', { count: 'exact', head: true })
    .eq('usuario', usuario.id)
    .gte('criado_em', new Date(agora - 15 * 60_000).toISOString());
  if ((count || 0) >= MAX_ENVIOS) throw erro(429, 'Muitos códigos pedidos. Espere 15 minutos e tente de novo.');

  const codigo = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const { data: registro, error } = await admin()
    .from('codigos_verificacao')
    .insert({ sessao, usuario: usuario.id, finalidade, codigo_hash: hashDe(sessao, codigo), expira_em: new Date(agora + VALIDADE_MIN * 60_000).toISOString() })
    .select('id')
    .single();
  if (error) throw erro(500, 'Não deu para gerar o código. Tente de novo.');
  try {
    await enviarEmail({ para: usuario.email, ...mensagem(codigo, finalidade) });
  } catch (e) {
    // O código que não saiu não conta no limite de envios.
    await admin().from('codigos_verificacao').delete().eq('id', registro.id);
    throw e;
  }
}

// Vale só o código mais novo da sessão. Devolve a finalidade dele.
export async function confirmarCodigo(usuario, sessao, codigo) {
  const limpo = String(codigo || '').replace(/\D/g, '');
  if (limpo.length !== 6) throw erro(400, 'Digite os 6 números do código.');
  const { data: registro } = await admin()
    .from('codigos_verificacao')
    .select('*')
    .eq('sessao', sessao)
    .eq('usuario', usuario.id)
    .order('criado_em', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!registro) throw erro(400, 'Peça um código novo.');
  if (new Date(registro.expira_em).getTime() < Date.now()) throw erro(400, 'Esse código venceu. Peça um novo.');
  if (registro.tentativas >= MAX_TENTATIVAS) throw erro(429, 'Muitas tentativas com esse código. Peça um novo.');
  const certo = timingSafeEqual(Buffer.from(registro.codigo_hash, 'hex'), Buffer.from(hashDe(sessao, limpo), 'hex'));
  if (!certo) {
    await admin().from('codigos_verificacao').update({ tentativas: registro.tentativas + 1 }).eq('id', registro.id);
    throw erro(400, registro.tentativas + 1 >= MAX_TENTATIVAS ? 'Código incorreto de novo. Peça um código novo.' : 'Código incorreto. Confira o e-mail e tente de novo.');
  }
  await admin().from('codigos_verificacao').delete().eq('sessao', sessao);
  await admin().from('sessoes').update({ codigo_em: new Date().toISOString() }).eq('sessao', sessao);
  return registro.finalidade;
}
