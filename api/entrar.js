// Login com trava contra quem tenta adivinhar senha.
// A senha é conferida pelo Supabase; aqui contamos as tentativas, registramos a sessão (só sessões
// abertas por aqui enxergam os dados) e, se a pessoa usa duas etapas, mandamos o código por e-mail.
import { erro, esperar, falhasRecentes, ipDe, lerJson, registrar, responder, rota, sessaoDoToken } from './_lib.js';
import { admin, publico, supabaseConfigurado } from './_supabase.js';
import { enviarCodigo, mascararEmail } from './_codigos.js';
import { aparelhoSalvo } from './_aparelhos.js';

const JANELA_MIN = 15;
const MAX_POR_EMAIL = 5;
const MAX_POR_IP = 20;

export default rota(async (req, res) => {
  if (req.method !== 'POST') return responder(res, 405, { error: 'Use POST.' });
  if (!supabaseConfigurado()) throw erro(503, 'O servidor ainda não está ligado ao Supabase. Veja o README.');

  const corpo = await lerJson(req);
  const email = String(corpo.email || '').trim().toLowerCase();
  const senha = String(corpo.senha || '');
  if (!email || !senha) throw erro(400, 'Preencha e-mail e senha.');
  const ip = ipDe(req);

  if ((await falhasRecentes('email', email)) >= MAX_POR_EMAIL || (await falhasRecentes('ip', ip)) >= MAX_POR_IP) {
    await registrar(req, null, 'foi bloqueado por excesso de tentativas', { detalhes: { email } });
    throw erro(429, `Muitas tentativas erradas. Espere ${JANELA_MIN} minutos e tente de novo.`);
  }

  const { data, error } = await publico().auth.signInWithPassword({ email, password: senha });
  await admin().from('tentativas_login').insert({ email, ip, sucesso: !error });

  if (error || !data.session) {
    await registrar(req, null, 'errou a senha', { detalhes: { email } });
    await esperar(600); // atrasa um pouco cada erro, para atrapalhar tentativas em massa
    throw erro(401, 'E-mail ou senha incorretos.');
  }

  const { data: perfil } = await admin().from('perfis').select('*').eq('id', data.user.id).single();
  if (!perfil || !perfil.ativo) {
    await registrar(req, perfil, 'tentou entrar com acesso desativado', { detalhes: { email } });
    throw erro(403, 'Seu acesso foi desativado. Fale com o administrador.');
  }

  const sessao = sessaoDoToken(data.session.access_token);
  const { error: erroSessao } = await admin().from('sessoes').insert({ sessao, usuario: perfil.id });
  if (erroSessao) throw erro(500, 'Não deu para abrir a sessão. Tente de novo.');

  // Com duas etapas: aparelho salvo entra só com a senha; aparelho novo recebe o código por e-mail,
  // e "entrou" só fica registrado quando o código for confirmado.
  let precisaCodigo = false;
  let avisoCodigo = '';
  if (perfil.duas_etapas && (await aparelhoSalvo(req, perfil.id))) {
    await admin().from('sessoes').update({ codigo_em: new Date().toISOString() }).eq('sessao', sessao);
    await registrar(req, perfil, 'entrou', { detalhes: { aparelho: 'salvo' } });
  } else if (perfil.duas_etapas) {
    precisaCodigo = true;
    try {
      await enviarCodigo(perfil, sessao, 'entrar');
    } catch (e) {
      avisoCodigo = e.message;
    }
  } else {
    await registrar(req, perfil, 'entrou');
  }

  return responder(res, 200, {
    sessao: { access_token: data.session.access_token, refresh_token: data.session.refresh_token },
    trocarSenha: perfil.trocar_senha,
    precisaCodigo,
    email: mascararEmail(perfil.email),
    avisoCodigo,
  });
});
