// Esqueleto da Central: conexão, entrada, barra lateral, rotas e contadores ao vivo.
import { $, $$, icone, mesmoDia, notificar } from './nucleo/ui.js';
import {
  app,
  carregarConfiguracoesEquipe,
  carregarPerfil,
  carregarStatusServidor,
  ehAdmin,
  eventos,
  iniciarSupabase,
  lembrarBarraRecolhida,
  sb,
} from './nucleo/sessao.js';
import { iniciarEntrada, mostrarEntrada, sair } from './nucleo/entrada.js';
import { encerrarOcorrencia, entrarCriar, novoComTipo, talvezAbrirAssistente } from './paginas/criar.js';
import { entrarArtes } from './paginas/artes.js';
import { entrarInicio } from './paginas/inicio.js';
import { entrarAgenda } from './paginas/agenda.js';
import { entrarAtividade } from './paginas/atividade.js';
import { entrarEquipe } from './paginas/equipe.js';
import { entrarConfiguracoes } from './paginas/configuracoes.js';
import { entrarConta } from './paginas/conta.js';
import { entrarCelular } from './paginas/celular.js';
import { entrarIA } from './paginas/ia.js';

const ROTAS = {
  inicio: { entrar: entrarInicio },
  criar: { entrar: entrarCriar },
  novo: { entrar: (tipo) => novoComTipo(tipo), pagina: 'criar' },
  encerrar: { entrar: encerrarOcorrencia, pagina: 'criar' },
  artes: { entrar: entrarArtes },
  agenda: { entrar: entrarAgenda },
  atividade: { entrar: entrarAtividade, soAdmin: true },
  equipe: { entrar: entrarEquipe, soAdmin: true },
  configuracoes: { entrar: entrarConfiguracoes },
  conta: { entrar: entrarConta },
  celular: { entrar: entrarCelular },
  ia: { entrar: entrarIA },
};

const el = {
  app: $('#app'),
  lateral: $('#lateral'),
  fundo: $('#lateralFundo'),
  abrirMenu: $('#abrirMenu'),
  recolher: $('#recolherMenu'),
};

// ---------- Rotas ----------

async function navegar() {
  const [nome = 'inicio', parametro = ''] = location.hash.replace(/^#/, '').split('/');
  let rota = ROTAS[nome] ? nome : 'inicio';
  if (ROTAS[rota].soAdmin && !ehAdmin()) {
    notificar('Só administradores veem essa página.');
    rota = 'inicio';
    history.replaceState(null, '', '#inicio');
  }
  const pagina = ROTAS[rota].pagina || rota;
  $$('.pagina').forEach((secao) => {
    secao.hidden = secao.dataset.pagina !== pagina;
  });
  $$('[data-rota]').forEach((link) => {
    const ativo = link.dataset.rota === pagina;
    if (ativo) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  fecharMenuMovel();
  // Mudou de página: nenhum diálogo da página anterior fica aberto por cima.
  $$('dialog[open]').forEach((dialogo) => dialogo.close());
  window.scrollTo(0, 0);
  try {
    await ROTAS[rota].entrar(decodeURIComponent(parametro));
  } catch (e) {
    console.error(e);
    notificar(e.message || 'Algo deu errado ao abrir a página.', 'erro');
  }
}

// ---------- Barra lateral ----------

// Recolhida: só os ícones; abre por cima do conteúdo com o mouse em cima ou com o foco do teclado.
// Fixada: fica aberta e empurra a página. No celular vira gaveta, sempre com os nomes.
const telaLarga = window.matchMedia('(min-width: 901px)');
let mousePorCima = false;
let esperaDoMouse;

function atualizarAberta() {
  const aberta = !telaLarga.matches || el.app.dataset.recolhido === 'false' || mousePorCima || el.lateral.matches(':has(:focus-visible)');
  el.lateral.dataset.aberta = String(aberta);
}

function aplicarRecolhido(recolhido) {
  el.app.dataset.recolhido = String(recolhido);
  el.recolher.setAttribute('aria-pressed', String(!recolhido));
  const rotulo = recolhido ? 'Manter o menu aberto' : 'Recolher o menu';
  el.recolher.setAttribute('aria-label', rotulo);
  el.recolher.title = rotulo;
  atualizarAberta();
}

// Um instante de espera antes de abrir e de fechar: passar o mouse de raspão não mexe na barra.
function ligarAberturaPorMouse() {
  el.lateral.addEventListener('pointerenter', (evento) => {
    if (evento.pointerType !== 'mouse') return;
    clearTimeout(esperaDoMouse);
    esperaDoMouse = setTimeout(() => {
      mousePorCima = true;
      atualizarAberta();
    }, 70);
  });
  el.lateral.addEventListener('pointerleave', (evento) => {
    if (evento.pointerType !== 'mouse') return;
    clearTimeout(esperaDoMouse);
    esperaDoMouse = setTimeout(() => {
      mousePorCima = false;
      atualizarAberta();
    }, 180);
  });
  el.lateral.addEventListener('focusin', atualizarAberta);
  el.lateral.addEventListener('focusout', () => setTimeout(atualizarAberta, 0));
  telaLarga.addEventListener('change', atualizarAberta);
}

function abrirMenuMovel() {
  el.app.dataset.menuAberto = 'true';
  el.fundo.hidden = false;
  el.abrirMenu.setAttribute('aria-expanded', 'true');
  $('.lateral-item', el.lateral)?.focus();
}

function fecharMenuMovel() {
  if (el.app.dataset.menuAberto !== 'true') return;
  el.app.dataset.menuAberto = 'false';
  el.fundo.hidden = true;
  el.abrirMenu.setAttribute('aria-expanded', 'false');
}

function preencherUsuario() {
  const perfil = app.perfil;
  const iniciais = perfil.nome
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0].toUpperCase())
    .join('');
  $('#usuarioIniciais').textContent = iniciais || '?';
  $('#usuarioNome').textContent = perfil.nome;
  $('#usuarioPapel').textContent = perfil.papel === 'admin' ? 'administrador' : 'editor';
  $$('[data-so-admin]').forEach((item) => {
    item.hidden = !ehAdmin();
  });
}

function preencherIA() {
  $$('[data-so-ia]').forEach((item) => {
    item.hidden = !app.servidor?.ia;
  });
}

function preencherInstagram() {
  const status = app.servidor;
  const caixa = $('#lateralInstagram');
  const texto = $('#lateralInstagramTexto');
  if (!status) return;
  if (status.instagram.connected) {
    caixa.dataset.estado = 'ok';
    texto.textContent = `@${status.instagram.username}`;
    caixa.title = 'Instagram conectado';
  } else if (status.instagram.error) {
    caixa.dataset.estado = 'erro';
    texto.textContent = 'Erro no Instagram';
    caixa.title = status.instagram.error;
  } else {
    caixa.dataset.estado = 'desligado';
    texto.textContent = 'Instagram não conectado';
    caixa.title = 'O token do Instagram ainda não foi configurado no servidor.';
  }
}

// Contadores: o que precisa de alguém agora e o que sai hoje.
async function atualizarContadores() {
  const { data: posts } = await sb()
    .from('posts')
    .select('status, criado_por, agendado_para')
    .in('status', ['aguardando', 'reprovado', 'falhou', 'no_celular', 'agendado']);
  const lista = posts || [];
  const eu = app.perfil.id;
  const pendencias = lista.filter((p) =>
    ehAdmin() ? ['aguardando', 'falhou', 'no_celular'].includes(p.status) : (p.criado_por === eu && ['reprovado', 'falhou'].includes(p.status)) || p.status === 'no_celular',
  ).length;
  const hoje = new Date();
  const agendadosHoje = lista.filter((p) => p.status === 'agendado' && p.agendado_para && mesmoDia(new Date(p.agendado_para), hoje)).length;
  const definir = (nome, valor, rotulo) => {
    const selo = $(`[data-contador="${nome}"]`);
    selo.hidden = !valor;
    selo.textContent = valor > 99 ? '99+' : String(valor);
    selo.setAttribute('aria-label', rotulo);
  };
  definir('pendencias', pendencias, `${pendencias} pendência${pendencias === 1 ? '' : 's'}`);
  definir('agenda', agendadosHoje, `${agendadosHoje} agendado${agendadosHoje === 1 ? '' : 's'} para hoje`);
  document.title = `${pendencias ? `(${pendencias}) ` : ''}Central de comunicados · Netflex`;
}

// ---------- Início ----------

let ligado = false;

async function aoEntrar() {
  const perfil = await carregarPerfil();
  if (!perfil) {
    await sair({ registrar: false });
    return;
  }
  preencherUsuario();
  eventos.dispatchEvent(new Event('perfil'));
  await carregarConfiguracoesEquipe();
  el.app.hidden = false;
  document.body.classList.remove('carregando');

  if (!ligado) {
    ligado = true;
    window.addEventListener('hashchange', navegar);
    // Qualquer mudança em posts (de qualquer pessoa) atualiza contadores e páginas abertas.
    sb()
      .channel('posts')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, () => eventos.dispatchEvent(new Event('posts')))
      .subscribe();
    eventos.addEventListener('posts', () => atualizarContadores().catch(() => {}));
    eventos.addEventListener('servidor', preencherInstagram);
    eventos.addEventListener('servidor', preencherIA);
    setInterval(() => atualizarContadores().catch(() => {}), 60_000);
  }

  carregarStatusServidor();
  atualizarContadores().catch(() => {});
  await navegar();
  talvezAbrirAssistente();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
    // Aviso tocado com a Central já aberta: o service worker pede para ir à página do aviso.
    navigator.serviceWorker.addEventListener('message', (evento) => {
      if (evento.data?.irPara) location.href = evento.data.irPara;
    });
  }
}

async function iniciar() {
  $$('[data-icone]').forEach((alvo) => {
    alvo.innerHTML = icone(alvo.dataset.icone);
  });
  el.recolher.innerHTML = icone('fixar');
  el.abrirMenu.innerHTML = icone('menu');

  const config = await iniciarSupabase().catch(() => ({ faltando: ['servidor fora do ar'] }));
  if (!config.supabaseUrl) {
    $('#configurarFaltando').innerHTML = (config.faltando || []).map((nome) => `<li><code>${nome}</code></li>`).join('');
    $('#configurar').hidden = false;
    document.body.classList.remove('carregando');
    return;
  }

  ligarAberturaPorMouse();
  aplicarRecolhido(lembrarBarraRecolhida.ler());
  el.recolher.addEventListener('click', () => {
    const recolhido = el.app.dataset.recolhido !== 'true';
    aplicarRecolhido(recolhido);
    lembrarBarraRecolhida.gravar(recolhido);
  });
  el.abrirMenu.addEventListener('click', abrirMenuMovel);
  el.fundo.addEventListener('click', fecharMenuMovel);
  document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape') fecharMenuMovel();
  });
  $('#sair').addEventListener('click', () => sair());
  eventos.addEventListener('sessao-expirou', () => mostrarEntrada());

  document.body.classList.remove('carregando');
  if (await iniciarEntrada(aoEntrar)) await aoEntrar();
}

iniciar();
