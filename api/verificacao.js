// Verificação em duas etapas por e-mail: situação da sessão, reenviar e confirmar o código,
// ligar ou desligar a verificação e cuidar dos aparelhos salvos.
import { erro, lerJson, registrar, responder, rota, usuarioDe } from './_lib.js';
import { admin } from './_supabase.js';
import { confirmarCodigo, enviarCodigo, mascararEmail } from './_codigos.js';
import { emailConfigurado } from './_email.js';
import { esquecerAparelhos, listarAparelhos, salvarAparelho } from './_aparelhos.js';

export default rota(async (req, res) => {
  const usuario = await usuarioDe(req, { mesmoSemCodigo: true });

  if (req.method === 'GET') {
    return responder(res, 200, {
      precisaCodigo: !usuario.codigoConfirmado,
      ligada: usuario.duas_etapas,
      trocarSenha: usuario.trocar_senha,
      email: mascararEmail(usuario.email),
      emailConfigurado: emailConfigurado(),
      aparelhos: usuario.duas_etapas && usuario.codigoConfirmado ? await listarAparelhos(req, usuario.id) : [],
    });
  }
  if (req.method !== 'POST') return responder(res, 405, { error: 'Use GET ou POST.' });
  const { acao, codigo, lembrar, id } = await lerJson(req);

  if (acao === 'reenviar') {
    if (usuario.codigoConfirmado) throw erro(400, 'Esta sessão já foi confirmada.');
    await enviarCodigo(usuario, usuario.sessao, 'entrar');
    return responder(res, 200, { ok: true });
  }

  // Ao ligar, o aparelho de onde a pessoa ligou já fica salvo: ela acabou de provar que recebe o e-mail.
  if (acao === 'confirmar') {
    const finalidade = await confirmarCodigo(usuario, usuario.sessao, codigo);
    if (finalidade === 'ligar') {
      await admin().from('perfis').update({ duas_etapas: true }).eq('id', usuario.id);
      await salvarAparelho(req, res, usuario.id);
      await registrar(req, usuario, 'ativou a verificação em duas etapas');
    } else {
      if (lembrar) await salvarAparelho(req, res, usuario.id);
      await registrar(req, usuario, 'entrou', { detalhes: { salvouAparelho: Boolean(lembrar) } });
    }
    return responder(res, 200, { ok: true, finalidade });
  }

  // Ligar e desligar mexem na segurança da conta: só com a sessão já confirmada.
  if (!usuario.codigoConfirmado) throw erro(401, 'Confirme o código que mandamos para o seu e-mail.');

  if (acao === 'ligar') {
    if (usuario.duas_etapas) throw erro(400, 'A verificação em duas etapas já está ligada.');
    await enviarCodigo(usuario, usuario.sessao, 'ligar');
    return responder(res, 200, { ok: true, email: mascararEmail(usuario.email) });
  }

  if (acao === 'desligar') {
    if (!usuario.duas_etapas) throw erro(400, 'A verificação em duas etapas já está desligada.');
    await admin().from('perfis').update({ duas_etapas: false }).eq('id', usuario.id);
    await esquecerAparelhos(usuario.id);
    await registrar(req, usuario, 'desativou a verificação em duas etapas');
    return responder(res, 200, { ok: true });
  }

  // Um aparelho (id) ou todos: o próximo acesso dali volta a pedir o código.
  if (acao === 'esquecer-aparelho') {
    await esquecerAparelhos(usuario.id, id || null);
    await registrar(req, usuario, id ? 'esqueceu um aparelho salvo' : 'esqueceu todos os aparelhos salvos');
    return responder(res, 200, { ok: true });
  }

  throw erro(400, 'Ação desconhecida.');
});
