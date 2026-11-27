// Tela de entrada: e-mail e senha → código do e-mail (se a pessoa usa duas etapas) → senha nova (no primeiro acesso).
import { $, $$, movimentoReduzido } from './ui.js';
import { api, sb } from './sessao.js';
import { criarCampoCodigo } from './codigo.js';

const el = {
  entrada: $('#entrada'),
  acesso: $('#acesso'),
  formEntrada: $('#formEntrada'),
  formCodigo: $('#formCodigo'),
  formNovaSenha: $('#formNovaSenha'),
  email: $('#email'),
  senha: $('#senha'),
  novaSenha: $('#novaSenha'),
  novaSenha2: $('#novaSenha2'),
  erroCodigo: $('#erroCodigo'),
  reenviar: $('#reenviarCodigo'),
  lembrar: $('#lembrarAparelho'),
};

let aoEntrar = () => {};
let campoCodigo = null;
// O que falta depois da senha: vem do /api/entrar, ou do /api/verificacao ao reabrir a página.
let situacao = { precisaCodigo: false, trocarSenha: false, email: '' };

function mostrarVista(nome) {
  for (const form of [el.formEntrada, el.formCodigo, el.formNovaSenha]) {
    form.hidden = form.dataset.vista !== nome;
    form.inert = form.hidden;
  }
  if (nome === 'codigo') prepararCodigo();
  requestAnimationFrame(() => {
    if (nome === 'codigo') campoCodigo.focar();
    else ({ entrar: el.email, 'nova-senha': el.novaSenha })[nome]?.focus();
  });
}

// O círculo troca de lado entre "Entrar" e "Como conseguir acesso".
function alternarAjuda(ajuda, focar = true) {
  el.acesso.classList.toggle('modo-ajuda', ajuda);
  $$('.acesso-lado > form').forEach((form) => {
    form.inert = ajuda || form.hidden;
  });
  $('#vistaAjuda').inert = !ajuda;
  $('#painelEntrar').inert = ajuda;
  $('#painelAjuda').inert = !ajuda;
  if (!focar) return;
  if (ajuda) $('#ajudaTitulo').focus({ preventScroll: true });
  else el.email.focus({ preventScroll: true });
}

function alternarSenhaVisivel(mostrar) {
  const botao = $('#mostrarSenha');
  el.senha.type = mostrar ? 'text' : 'password';
  botao.setAttribute('aria-pressed', String(mostrar));
  botao.setAttribute('aria-label', mostrar ? 'Esconder senha' : 'Mostrar senha');
}

export function mostrarEntrada(vista = 'entrar') {
  el.entrada.classList.remove('saindo');
  alternarAjuda(false, false);
  alternarSenhaVisivel(false);
  el.entrada.hidden = false;
  document.body.classList.add('bloqueado');
  mostrarVista(vista);
}

function esconderEntrada() {
  document.body.classList.remove('bloqueado');
  if (movimentoReduzido.matches) {
    el.entrada.hidden = true;
    return;
  }
  el.entrada.classList.add('saindo');
  setTimeout(() => {
    el.entrada.hidden = true;
    el.entrada.classList.remove('saindo');
  }, 220);
}

function concluir() {
  if (situacao.precisaCodigo) return mostrarVista('codigo');
  if (situacao.trocarSenha) return mostrarVista('nova-senha');
  esconderEntrada();
  aoEntrar();
}

// ---------- Código do e-mail ----------

const ESPERA_REENVIO = 45; // segundos, o mesmo intervalo que o servidor exige
let contagem = 0;

function esperarParaReenviar() {
  clearInterval(contagem);
  let falta = ESPERA_REENVIO;
  const pintar = () => {
    el.reenviar.disabled = falta > 0;
    el.reenviar.textContent = falta > 0 ? `Mandar outro código em ${falta}s` : 'Mandar outro código';
  };
  pintar();
  contagem = setInterval(() => {
    falta -= 1;
    pintar();
    if (falta <= 0) clearInterval(contagem);
  }, 1000);
}

function prepararCodigo() {
  $('#codigoEmail').textContent = situacao.email || 'o seu e-mail';
  campoCodigo.desativar(false);
  campoCodigo.limpar();
  campoCodigo.estado(null);
  esperarParaReenviar();
}

async function confirmarCodigo(codigo) {
  el.erroCodigo.textContent = '';
  campoCodigo.desativar(true);
  try {
    await api('/api/verificacao', { metodo: 'POST', corpo: { acao: 'confirmar', codigo, lembrar: el.lembrar.checked } });
    campoCodigo.estado('ok');
    situacao.precisaCodigo = false;
    setTimeout(concluir, movimentoReduzido.matches ? 0 : 350);
  } catch (e) {
    campoCodigo.desativar(false);
    campoCodigo.estado('erro');
    el.erroCodigo.textContent = e.message;
    setTimeout(() => campoCodigo.limpar(), 700);
  }
}

async function reenviarCodigo() {
  el.erroCodigo.textContent = '';
  el.reenviar.disabled = true;
  try {
    await api('/api/verificacao', { metodo: 'POST', corpo: { acao: 'reenviar' } });
    el.erroCodigo.textContent = '';
    esperarParaReenviar();
    campoCodigo.limpar();
  } catch (e) {
    el.erroCodigo.textContent = e.message;
    el.reenviar.disabled = false;
  }
}

async function entrar(evento) {
  evento.preventDefault();
  const erro = $('#erroEntrada');
  erro.textContent = '';
  const botao = $('button[type="submit"]', el.formEntrada);
  botao.disabled = true;
  try {
    const resposta = await fetch('/api/entrar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: el.email.value, senha: el.senha.value }),
    });
    const dados = await resposta.json().catch(() => ({}));
    if (!resposta.ok) throw new Error(dados.error || 'Não foi possível entrar.');
    const { error } = await sb().auth.setSession(dados.sessao);
    if (error) throw new Error(error.message);
    situacao = { precisaCodigo: dados.precisaCodigo, trocarSenha: dados.trocarSenha, email: dados.email };
    el.senha.value = '';
    alternarSenhaVisivel(false);
    concluir();
    // O código não saiu (serviço de e-mail fora do ar): a pessoa vê o motivo e pode pedir de novo.
    if (dados.avisoCodigo) {
      el.erroCodigo.textContent = dados.avisoCodigo;
      clearInterval(contagem);
      el.reenviar.disabled = false;
      el.reenviar.textContent = 'Mandar o código';
    }
  } catch (e) {
    erro.textContent = e.message === 'Failed to fetch' ? 'Sem resposta do servidor.' : e.message;
    el.senha.select();
  } finally {
    botao.disabled = false;
  }
}

async function salvarNovaSenha(evento) {
  evento.preventDefault();
  const erro = $('#erroNovaSenha');
  erro.textContent = '';
  if (el.novaSenha.value !== el.novaSenha2.value) {
    erro.textContent = 'As duas senhas estão diferentes.';
    return;
  }
  const botao = $('button[type="submit"]', el.formNovaSenha);
  botao.disabled = true;
  try {
    await api('/api/conta', { metodo: 'POST', corpo: { acao: 'trocar-senha', senha: el.novaSenha.value } });
    // A troca de senha pelo servidor encerra as sessões antigas: renova a sessão atual.
    await sb().auth.refreshSession();
    situacao.trocarSenha = false;
    el.novaSenha.value = '';
    el.novaSenha2.value = '';
    concluir();
  } catch (e) {
    erro.textContent = e.message;
  } finally {
    botao.disabled = false;
  }
}

// "local": sai só deste aparelho (o padrão do Supabase derrubaria a conta em todos).
export async function sair({ registrar = true } = {}) {
  if (registrar) await api('/api/conta', { metodo: 'POST', corpo: { acao: 'sair' } }).catch(() => {});
  await sb().auth.signOut({ scope: 'local' }).catch(() => {});
  mostrarEntrada();
}

// Liga a tela e devolve true se já existe sessão válida (entra direto).
export async function iniciarEntrada(callback) {
  aoEntrar = callback;
  campoCodigo = criarCampoCodigo($('#campoCodigo'), { rotulo: 'Código do e-mail', aoCompletar: confirmarCodigo });
  el.formEntrada.addEventListener('submit', entrar);
  el.formCodigo.addEventListener('submit', (evento) => evento.preventDefault());
  el.reenviar.addEventListener('click', reenviarCodigo);
  el.formNovaSenha.addEventListener('submit', salvarNovaSenha);
  $('#irAjuda').addEventListener('click', () => alternarAjuda(true));
  $('#irEntrar').addEventListener('click', () => alternarAjuda(false));
  $('#mostrarSenha').addEventListener('click', () => {
    alternarSenhaVisivel(el.senha.type === 'password');
    el.senha.focus();
  });
  $('[data-voltar-entrar]', el.formCodigo).addEventListener('click', () => sair({ registrar: false }));

  const { data } = await sb().auth.getSession();
  if (!data.session) {
    mostrarEntrada();
    return false;
  }
  // O servidor diz se esta sessão ainda vale e o que falta (código do e-mail, senha nova).
  try {
    situacao = await api('/api/verificacao');
  } catch {
    await sair({ registrar: false });
    return false;
  }
  if (situacao.precisaCodigo || situacao.trocarSenha) {
    mostrarEntrada(situacao.precisaCodigo ? 'codigo' : 'nova-senha');
    return false;
  }
  return true;
}
