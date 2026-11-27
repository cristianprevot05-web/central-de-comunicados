import { admin, supabaseConfigurado } from './_supabase.js';

export function responder(res, status, corpo) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(corpo));
}

export function erro(status, mensagem) {
  const e = new Error(mensagem);
  e.status = status;
  return e;
}

// Na Vercel o corpo já chega em req.body; no servidor local lemos o stream.
export async function lerJson(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  let bruto = typeof req.body === 'string' ? req.body : '';
  if (!bruto) {
    const pedacos = [];
    for await (const pedaco of req) pedacos.push(pedaco);
    bruto = Buffer.concat(pedacos).toString('utf8');
  }
  if (!bruto) return {};
  try {
    return JSON.parse(bruto);
  } catch {
    throw erro(400, 'Corpo da requisição não é um JSON válido.');
  }
}

export const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function validarSenha(senha) {
  if (senha.length < 10) return 'A senha precisa ter pelo menos 10 caracteres.';
  if (!/[a-zA-Z]/.test(senha) || !/\d/.test(senha)) return 'Use letras e números na senha.';
  return '';
}

// Quantas tentativas de senha erradas houve nos últimos 15 minutos (por e-mail ou por IP).
export async function falhasRecentes(coluna, valor, minutos = 15) {
  const desde = new Date(Date.now() - minutos * 60_000).toISOString();
  const { count } = await admin()
    .from('tentativas_login')
    .select('id', { count: 'exact', head: true })
    .eq(coluna, valor)
    .eq('sucesso', false)
    .gte('criado_em', desde);
  return count || 0;
}

export function ipDe(req) {
  const encaminhado = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return encaminhado || req.socket?.remoteAddress || '';
}

function lerJwt(token) {
  try {
    return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
  } catch {
    return {};
  }
}

// Só use em token já conferido pelo Supabase (o login acabou de criar, ou passou por getUser).
export function sessaoDoToken(token) {
  return lerJwt(token).session_id || null;
}

// Quem está pedindo? Confere o token do Supabase, o perfil ativo e a sessão: ela tem que ter sido
// aberta pela Central, com a senha (/api/entrar), e, se a pessoa usa a verificação em duas etapas,
// o código do e-mail tem que ter sido confirmado nela. mesmoSemCodigo serve só às rotas que
// cuidam do próprio código (mandar e confirmar).
export async function usuarioDe(req, { mesmoSemCodigo = false } = {}) {
  if (!supabaseConfigurado()) throw erro(503, 'O servidor ainda não está ligado ao Supabase. Veja o README.');
  const cabecalho = req.headers.authorization || '';
  const token = cabecalho.startsWith('Bearer ') ? cabecalho.slice(7) : '';
  if (!token) throw erro(401, 'Entre com seu e-mail e senha.');
  const { data, error } = await admin().auth.getUser(token);
  if (error || !data.user) throw erro(401, 'Sua sessão expirou. Entre de novo.');
  const { data: perfil } = await admin().from('perfis').select('*').eq('id', data.user.id).single();
  if (!perfil) throw erro(403, 'Seu usuário não tem perfil na equipe. Fale com o administrador.');
  if (!perfil.ativo) throw erro(403, 'Seu acesso foi desativado. Fale com o administrador.');
  const sessao = sessaoDoToken(token);
  const { data: registro } = sessao
    ? await admin().from('sessoes').select('codigo_em').eq('sessao', sessao).eq('usuario', perfil.id).maybeSingle()
    : { data: null };
  if (!registro) throw erro(401, 'Sua sessão expirou. Entre de novo.');
  const codigoConfirmado = !perfil.duas_etapas || Boolean(registro.codigo_em);
  if (!codigoConfirmado && !mesmoSemCodigo) throw erro(401, 'Confirme o código que mandamos para o seu e-mail.');
  return { ...perfil, sessao, codigoConfirmado };
}

export function exigirAdmin(usuario) {
  if (usuario.papel !== 'admin') throw erro(403, 'Só administradores podem fazer isso.');
}

// Registro de atividades: quem, o quê, em quê, quando e de onde.
export async function registrar(req, ator, acao, { alvo = null, alvoId = null, detalhes = {} } = {}) {
  const { error } = await admin()
    .from('atividades')
    .insert({
      ator: ator ? ator.id : null,
      ator_nome: ator ? ator.nome : detalhes.email || '',
      acao,
      alvo,
      alvo_id: alvoId,
      detalhes,
      ip: req ? ipDe(req) : null,
      agente: req ? String(req.headers['user-agent'] || '').slice(0, 300) : 'agenda automática',
    });
  if (error) console.error('Falha ao registrar atividade:', error.message);
}

// Envolve um handler: responde erros conhecidos com a mensagem certa e esconde os inesperados.
export function rota(manipulador) {
  return async (req, res) => {
    try {
      await manipulador(req, res);
    } catch (e) {
      if (e.status) return responder(res, e.status, { error: e.message });
      console.error(e);
      return responder(res, 500, { error: 'Erro inesperado no servidor. Tente de novo.' });
    }
  };
}
