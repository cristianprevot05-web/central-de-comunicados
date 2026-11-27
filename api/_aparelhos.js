// Aparelhos salvos: depois de confirmar o código do e-mail, a pessoa pode salvar o aparelho por 30 dias
// e, nele, entrar só com a senha. O aparelho guarda um segredo aleatório num cookie que o JavaScript da
// página não lê (HttpOnly) e que só vai para as rotas do servidor; o banco guarda só o hash.
// Um cookie por pessoa, para duas contas no mesmo navegador não se atrapalharem.
import { createHash, randomBytes } from 'node:crypto';
import { admin } from './_supabase.js';

const DIAS = 30;
const hash = (texto) => createHash('sha256').update(texto).digest('hex');
const nomeDoCookie = (usuarioId) => `central_aparelho_${hash(usuarioId).slice(0, 12)}`;

function lerCookie(req, nome) {
  for (const parte of String(req.headers.cookie || '').split(';')) {
    const [chave, ...resto] = parte.trim().split('=');
    if (chave === nome) return resto.join('=');
  }
  return '';
}

function nomeDoAparelho(req) {
  const agente = String(req.headers['user-agent'] || '');
  const sistema = /Android/.test(agente) ? 'Android' : /iPhone|iPad/.test(agente) ? 'iPhone' : /Windows/.test(agente) ? 'Windows' : /Mac OS/.test(agente) ? 'Mac' : /Linux/.test(agente) ? 'Linux' : 'computador';
  const navegador = /Edg\//.test(agente) ? 'Edge' : /Chrome\//.test(agente) ? 'Chrome' : /Firefox\//.test(agente) ? 'Firefox' : /Safari\//.test(agente) ? 'Safari' : 'Navegador';
  return `${navegador} no ${sistema}`;
}

function hashDoAparelho(req, usuarioId) {
  const token = lerCookie(req, nomeDoCookie(usuarioId));
  return token ? hash(token) : '';
}

// Este aparelho está salvo para esta pessoa (e não venceu)? Se estiver, anota o uso.
export async function aparelhoSalvo(req, usuarioId) {
  const tokenHash = hashDoAparelho(req, usuarioId);
  if (!tokenHash) return false;
  const { data } = await admin().from('aparelhos_confiaveis').select('id, expira_em').eq('usuario', usuarioId).eq('token_hash', tokenHash).maybeSingle();
  if (!data || new Date(data.expira_em).getTime() < Date.now()) return false;
  await admin().from('aparelhos_confiaveis').update({ usado_em: new Date().toISOString() }).eq('id', data.id);
  return true;
}

export async function salvarAparelho(req, res, usuarioId) {
  const token = randomBytes(32).toString('base64url');
  const agora = Date.now();
  await admin().from('aparelhos_confiaveis').delete().eq('usuario', usuarioId).lt('expira_em', new Date(agora).toISOString());
  await admin()
    .from('aparelhos_confiaveis')
    .insert({ usuario: usuarioId, token_hash: hash(token), nome: nomeDoAparelho(req), expira_em: new Date(agora + DIAS * 86_400_000).toISOString() });
  const seguro = req.headers['x-forwarded-proto'] === 'https' || Boolean(req.socket?.encrypted);
  res.setHeader('Set-Cookie', `${nomeDoCookie(usuarioId)}=${token}; Path=/api; Max-Age=${DIAS * 86_400}; HttpOnly; SameSite=Strict${seguro ? '; Secure' : ''}`);
}

export async function listarAparelhos(req, usuarioId) {
  const atual = hashDoAparelho(req, usuarioId);
  const { data } = await admin()
    .from('aparelhos_confiaveis')
    .select('id, nome, usado_em, expira_em, token_hash')
    .eq('usuario', usuarioId)
    .gt('expira_em', new Date().toISOString())
    .order('usado_em', { ascending: false });
  return (data || []).map(({ token_hash, ...aparelho }) => ({ ...aparelho, atual: Boolean(atual) && token_hash === atual }));
}

// Sem id, esquece todos os aparelhos da pessoa.
export async function esquecerAparelhos(usuarioId, id = null) {
  let consulta = admin().from('aparelhos_confiaveis').delete().eq('usuario', usuarioId);
  if (id) consulta = consulta.eq('id', id);
  await consulta;
}
