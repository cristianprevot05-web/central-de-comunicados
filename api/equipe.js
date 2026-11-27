// Gestão da equipe (só administradores). Contas novas nascem com senha temporária,
// e a pessoa precisa trocar no primeiro acesso: não depende de configurar e-mail.
import crypto from 'node:crypto';
import { erro, exigirAdmin, lerJson, registrar, responder, rota, usuarioDe } from './_lib.js';
import { admin } from './_supabase.js';
import { esquecerAparelhos } from './_aparelhos.js';

const PAPEIS = ['admin', 'editor'];

// Sem letras que se confundem (l, 1, O, 0), para ditar ou copiar sem erro.
function senhaTemporaria() {
  const alfabeto = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(14);
  let senha = '';
  for (const byte of bytes) senha += alfabeto[byte % alfabeto.length];
  return `${senha.slice(0, 7)}-${senha.slice(7)}`;
}

async function contarAdminsAtivos() {
  const { count } = await admin().from('perfis').select('id', { count: 'exact', head: true }).eq('papel', 'admin').eq('ativo', true);
  return count || 0;
}

async function listar() {
  const [{ data: perfis }, { data: autenticacao }] = await Promise.all([
    admin().from('perfis').select('*').order('criado_em'),
    admin().auth.admin.listUsers({ perPage: 200 }),
  ]);
  const porId = new Map((autenticacao?.users || []).map((u) => [u.id, u]));
  return (perfis || []).map((perfil) => {
    const conta = porId.get(perfil.id) || {};
    return {
      ...perfil,
      ultimoAcesso: conta.last_sign_in_at || null,
      duasEtapas: perfil.duas_etapas,
    };
  });
}

export default rota(async (req, res) => {
  const usuario = await usuarioDe(req);
  exigirAdmin(usuario);

  if (req.method === 'GET') return responder(res, 200, { equipe: await listar() });
  if (req.method !== 'POST') return responder(res, 405, { error: 'Use GET ou POST.' });

  const { acao, id, nome, email, papel } = await lerJson(req);

  if (acao === 'adicionar') {
    const emailLimpo = String(email || '').trim().toLowerCase();
    const nomeLimpo = String(nome || '').trim();
    if (!nomeLimpo || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(emailLimpo)) throw erro(400, 'Preencha o nome e um e-mail válido.');
    if (!PAPEIS.includes(papel)) throw erro(400, 'Escolha o papel: administrador ou editor.');
    const senha = senhaTemporaria();
    const { data, error } = await admin().auth.admin.createUser({
      email: emailLimpo,
      password: senha,
      email_confirm: true,
      user_metadata: { nome: nomeLimpo },
      app_metadata: { central: 'equipe' },
    });
    if (error) throw erro(400, /already/i.test(error.message) ? 'Já existe uma conta com esse e-mail.' : error.message);
    await admin().from('perfis').update({ nome: nomeLimpo, papel, ativo: true, trocar_senha: true }).eq('id', data.user.id);
    await registrar(req, usuario, 'adicionou à equipe', { alvo: nomeLimpo, alvoId: data.user.id, detalhes: { email: emailLimpo, papel } });
    return responder(res, 200, { senhaTemporaria: senha, equipe: await listar() });
  }

  if (!id) throw erro(400, 'Informe a pessoa.');
  const { data: alvo } = await admin().from('perfis').select('*').eq('id', id).single();
  if (!alvo) throw erro(404, 'Pessoa não encontrada.');
  const eu = alvo.id === usuario.id;

  if (acao === 'papel') {
    if (!PAPEIS.includes(papel)) throw erro(400, 'Papel inválido.');
    if (alvo.papel === 'admin' && papel !== 'admin' && (await contarAdminsAtivos()) <= 1) {
      throw erro(409, 'A equipe precisa de pelo menos um administrador.');
    }
    await admin().from('perfis').update({ papel }).eq('id', id);
    await registrar(req, usuario, `mudou o papel para ${papel === 'admin' ? 'administrador' : 'editor'}`, { alvo: alvo.nome, alvoId: id });
  } else if (acao === 'desativar' || acao === 'reativar') {
    if (eu) throw erro(409, 'Você não pode desativar o seu próprio acesso.');
    const ativo = acao === 'reativar';
    if (!ativo && alvo.papel === 'admin' && (await contarAdminsAtivos()) <= 1) throw erro(409, 'A equipe precisa de pelo menos um administrador ativo.');
    await admin().auth.admin.updateUserById(id, { ban_duration: ativo ? 'none' : '876000h' });
    await admin().from('perfis').update({ ativo }).eq('id', id);
    await registrar(req, usuario, ativo ? 'reativou o acesso' : 'desativou o acesso', { alvo: alvo.nome, alvoId: id });
  } else if (acao === 'redefinir-senha') {
    const senha = senhaTemporaria();
    const { error } = await admin().auth.admin.updateUserById(id, { password: senha });
    if (error) throw erro(400, error.message);
    await admin().from('perfis').update({ trocar_senha: true }).eq('id', id);
    await registrar(req, usuario, 'redefiniu a senha', { alvo: alvo.nome, alvoId: id });
    return responder(res, 200, { senhaTemporaria: senha, equipe: await listar() });
  } else if (acao === 'remover-duas-etapas') {
    await admin().from('perfis').update({ duas_etapas: false }).eq('id', id);
    await esquecerAparelhos(id);
    await registrar(req, usuario, 'removeu a verificação em duas etapas', { alvo: alvo.nome, alvoId: id });
  } else {
    throw erro(400, 'Ação desconhecida.');
  }

  return responder(res, 200, { equipe: await listar() });
});
