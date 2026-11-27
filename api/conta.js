// Ações da própria conta: nome, senha, avisos e saída. A verificação em duas etapas fica em /api/verificacao.
import { erro, esperar, falhasRecentes, ipDe, lerJson, registrar, responder, rota, usuarioDe, validarSenha } from './_lib.js';
import { admin, publico } from './_supabase.js';
import { avisar, pushConfigurado } from './_push.js';

// Confere a senha atual sem deixar sessão sobrando.
async function senhaConfere(req, usuario, senha) {
  if ((await falhasRecentes('email', usuario.email)) >= 5) throw erro(429, 'Muitas tentativas erradas. Espere 15 minutos e tente de novo.');
  const { data, error } = await publico().auth.signInWithPassword({ email: usuario.email, password: senha });
  await admin().from('tentativas_login').insert({ email: usuario.email, ip: ipDe(req), sucesso: !error });
  if (error || !data.session) return false;
  await admin().auth.admin.signOut(data.session.access_token, 'local').catch(() => {});
  return true;
}

export default rota(async (req, res) => {
  if (req.method !== 'POST') return responder(res, 405, { error: 'Use POST.' });
  const usuario = await usuarioDe(req);
  const { acao, senha, senhaAtual, nome } = await lerJson(req);

  if (acao === 'trocar-senha') {
    const problema = validarSenha(String(senha || ''));
    if (problema) throw erro(400, problema);
    // Na primeira troca (senha temporária) a pessoa acabou de entrar com ela; nas outras, confirma a atual.
    if (!usuario.trocar_senha && !(await senhaConfere(req, usuario, String(senhaAtual || '')))) {
      await registrar(req, usuario, 'errou a senha atual ao trocar a senha');
      await esperar(600);
      throw erro(400, 'A senha atual está incorreta.');
    }
    if (senha === senhaAtual) throw erro(400, 'A senha nova precisa ser diferente da atual.');
    const { error } = await admin().auth.admin.updateUserById(usuario.id, { password: senha });
    if (error) throw erro(400, error.message);
    await admin().from('perfis').update({ trocar_senha: false }).eq('id', usuario.id);
    await registrar(req, usuario, 'trocou a própria senha');
    return responder(res, 200, { ok: true });
  }

  if (acao === 'nome') {
    const limpo = String(nome || '').replace(/\s+/g, ' ').trim();
    if (limpo.length < 2 || limpo.length > 60) throw erro(400, 'Use um nome entre 2 e 60 letras.');
    await admin().from('perfis').update({ nome: limpo }).eq('id', usuario.id);
    await registrar(req, { ...usuario, nome: limpo }, 'mudou o próprio nome', { detalhes: { antes: usuario.nome } });
    return responder(res, 200, { ok: true });
  }

  if (acao === 'testar-aviso') {
    if (!pushConfigurado()) throw erro(503, 'O servidor ainda não tem as chaves de aviso. Veja o README.');
    await avisar([usuario.id], { titulo: 'Avisos ligados', texto: 'Tudo certo: este aparelho recebe os avisos da Central.', url: '/#conta', tag: 'teste' });
    return responder(res, 200, { ok: true });
  }

  if (acao === 'sair') {
    await admin().from('sessoes').delete().eq('sessao', usuario.sessao);
    await registrar(req, usuario, 'saiu');
    return responder(res, 200, { ok: true });
  }

  if (acao === 'sair-de-todos') {
    const token = String(req.headers.authorization || '').slice(7);
    await admin().auth.admin.signOut(token, 'global');
    await admin().from('sessoes').delete().eq('usuario', usuario.id);
    await registrar(req, usuario, 'saiu de todos os aparelhos');
    return responder(res, 200, { ok: true });
  }

  throw erro(400, 'Ação desconhecida.');
});
