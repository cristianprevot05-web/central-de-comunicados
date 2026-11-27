// Envio de e-mail pela Resend (resend.com): uma chamada HTTP, sem biblioteca. Hoje só manda o código
// da verificação em duas etapas. EMAIL_REMETENTE precisa ser de um domínio verificado na Resend —
// ou onboarding@resend.dev, que só entrega para o e-mail dono da conta da Resend (bom para testar).
import { erro } from './_lib.js';

export function emailConfigurado() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_REMETENTE);
}

export async function enviarEmail({ para, assunto, texto, html }) {
  let resposta;
  try {
    resposta = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.EMAIL_REMETENTE, to: [para], subject: assunto, text: texto, html }),
    });
  } catch {
    throw erro(503, 'Não deu para mandar o e-mail agora. Tente de novo em instantes.');
  }
  if (!resposta.ok) {
    const dados = await resposta.json().catch(() => ({}));
    console.error('A Resend recusou o e-mail:', resposta.status, dados.message);
    throw erro(502, 'O serviço de e-mail recusou o envio. Quem cuida do servidor confere a RESEND_API_KEY e o EMAIL_REMETENTE.');
  }
}
