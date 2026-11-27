// Página "Minha conta": nome, senha, verificação em duas etapas por e-mail, avisos neste aparelho e saída.
import { $, confirmar, escapar, haQuanto, icone, notificar } from '../nucleo/ui.js';
import { api, app, sb } from '../nucleo/sessao.js';
import { sair } from '../nucleo/entrada.js';
import { criarCampoCodigo } from '../nucleo/codigo.js';

const raiz = $('#paginaConta');
let montado = false;

// ---------- Avisos (Web Push) ----------

function chaveParaBytes(base64) {
  const preenchido = `${base64}${'='.repeat((4 - (base64.length % 4)) % 4)}`.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(preenchido), (c) => c.charCodeAt(0));
}

function nomeDoAparelho() {
  const agente = navigator.userAgent;
  const sistema = /Android/.test(agente) ? 'Android' : /iPhone|iPad/.test(agente) ? 'iPhone' : /Windows/.test(agente) ? 'Windows' : /Mac OS/.test(agente) ? 'Mac' : 'Computador';
  const navegador = /Edg\//.test(agente) ? 'Edge' : /Chrome\//.test(agente) ? 'Chrome' : /Firefox\//.test(agente) ? 'Firefox' : /Safari\//.test(agente) ? 'Safari' : 'Navegador';
  return `${navegador} no ${sistema}`;
}

const iphoneForaDoApp = () => /iPhone|iPad/.test(navigator.userAgent) && !window.matchMedia('(display-mode: standalone)').matches;

async function inscricaoAtual() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null;
  const registro = await navigator.serviceWorker.getRegistration('/');
  return registro ? registro.pushManager.getSubscription() : null;
}

async function situacaoAvisos() {
  if (!app.config.vapidPublicKey) return { estado: 'servidor' };
  if (iphoneForaDoApp()) return { estado: 'iphone' };
  if (!('Notification' in window) || !('PushManager' in window) || !('serviceWorker' in navigator)) return { estado: 'sem-suporte' };
  if (Notification.permission === 'denied') return { estado: 'bloqueado' };
  const inscricao = await inscricaoAtual();
  return { estado: inscricao && Notification.permission === 'granted' ? 'ligado' : 'desligado', inscricao };
}

async function ligarAvisos() {
  const permissao = await Notification.requestPermission();
  if (permissao !== 'granted') {
    notificar('O navegador não deu permissão para os avisos.', 'erro');
    return;
  }
  const registro = (await navigator.serviceWorker.getRegistration('/')) || (await navigator.serviceWorker.register('/sw.js'));
  await navigator.serviceWorker.ready;
  const inscricao = (await registro.pushManager.getSubscription()) || (await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveParaBytes(app.config.vapidPublicKey) }));
  const { endpoint, keys } = inscricao.toJSON();
  const { error } = await sb().from('inscricoes_push').upsert({ usuario: app.perfil.id, endpoint, chaves: keys, aparelho: nomeDoAparelho() }, { onConflict: 'endpoint' });
  if (error) throw new Error('Não deu para salvar este aparelho. Tente de novo.');
  notificar('Avisos ligados neste aparelho.', 'ok');
}

async function desligarAvisos() {
  const inscricao = await inscricaoAtual();
  if (inscricao) {
    await sb().from('inscricoes_push').delete().eq('endpoint', inscricao.endpoint);
    await inscricao.unsubscribe();
  }
  notificar('Avisos desligados neste aparelho.', 'ok');
}

async function blocoAvisos() {
  const { estado } = await situacaoAvisos();
  const { data: aparelhos } = await sb().from('inscricoes_push').select('id, aparelho, criado_em').eq('usuario', app.perfil.id).order('criado_em');
  const textos = {
    servidor: 'O servidor ainda não tem as chaves de aviso. Quem cuida do servidor gera com <code>npm run gerar-chaves-avisos</code>.',
    iphone: 'No iPhone, os avisos só funcionam com a Central na tela de início: toque em <strong>Compartilhar</strong> e depois em <strong>Adicionar à Tela de Início</strong>. Abra por lá e volte aqui.',
    'sem-suporte': 'Este navegador não recebe avisos. Use Chrome, Edge, Firefox ou Safari atualizado.',
    bloqueado: 'Os avisos estão bloqueados para este site. Libere em <strong>Configurações do site</strong> no navegador (o cadeado ao lado do endereço) e recarregue a página.',
    desligado: 'Ligue para saber na hora quando um post precisa de você, quando algo não publicar e quando um Story com link estiver pronto para postar.',
    ligado: 'Este aparelho recebe os avisos da Central.',
  };
  const botoes =
    estado === 'desligado'
      ? `<button type="button" class="botao botao-principal" data-avisos="ligar">Ligar avisos neste aparelho</button>`
      : estado === 'ligado'
        ? `<button type="button" class="botao botao-secundario" data-avisos="testar">Mandar um aviso de teste</button><button type="button" class="botao botao-fantasma" data-avisos="desligar">Desligar neste aparelho</button>`
        : '';
  const lista = (aparelhos || []).length
    ? `<ul class="aparelhos">${aparelhos.map((a) => `<li>${icone('celular')}<span>${escapar(a.aparelho || 'Aparelho')}</span><span class="aparelho-data">desde ${new Date(a.criado_em).toLocaleDateString('pt-BR')}</span></li>`).join('')}</ul>`
    : '';
  return `
    <p class="status-linha" data-estado="${estado === 'ligado' ? 'ok' : estado === 'desligado' ? 'desligado' : 'erro'}"><span class="status-ponto"></span>${estado === 'ligado' ? 'Ligados neste aparelho' : estado === 'desligado' ? 'Desligados neste aparelho' : 'Indisponíveis aqui'}</p>
    <p class="dica bloco-texto">${textos[estado]}</p>
    ${botoes ? `<div class="bloco-acoes">${botoes}</div>` : ''}
    ${lista ? `<h3 class="bloco-subtitulo">Aparelhos que recebem seus avisos</h3>${lista}` : ''}`;
}

// ---------- Verificação em duas etapas por e-mail ----------

function listaAparelhos(aparelhos) {
  if (!aparelhos.length) {
    return '<p class="dica">Nenhum aparelho salvo: toda entrada pede o código.</p>';
  }
  return `
    <ul class="aparelhos">
      ${aparelhos
        .map(
          (a) => `
        <li>
          ${icone('celular')}
          <span>${escapar(a.nome || 'Aparelho')}${a.atual ? ' <span class="aparelho-atual">este aparelho</span>' : ''}</span>
          <span class="aparelho-data">usado ${haQuanto(a.usado_em)}</span>
          <button type="button" class="link" data-esquecer-aparelho="${a.id}">Esquecer</button>
        </li>`,
        )
        .join('')}
    </ul>
    ${aparelhos.length > 1 ? '<button type="button" class="link" data-esquecer-aparelho="todos">Esquecer todos os aparelhos</button>' : ''}`;
}

async function blocoDuasEtapas() {
  const situacao = await api('/api/verificacao');
  if (situacao.ligada) {
    return `
      <p class="status-linha" data-estado="ok"><span class="status-ponto"></span>Ligada</p>
      <p class="dica bloco-texto">Ao entrar num aparelho novo, depois da senha, a Central manda um código de 6 números para <strong>${escapar(situacao.email)}</strong>. Mesmo que alguém descubra sua senha, não entra sem o seu e-mail. Nos aparelhos salvos, por 30 dias, basta a senha.</p>
      <h3 class="bloco-subtitulo">Aparelhos salvos</h3>
      ${listaAparelhos(situacao.aparelhos || [])}
      <div class="bloco-acoes"><button type="button" class="botao botao-fantasma-perigo" data-duas-etapas="desligar">Desligar a verificação</button></div>`;
  }
  if (!situacao.emailConfigurado) {
    return `
      <p class="status-linha" data-estado="erro"><span class="status-ponto"></span>Indisponível</p>
      <p class="dica bloco-texto">O servidor ainda não manda e-mails. Quem cuida do servidor configura a <code>RESEND_API_KEY</code> (passo a passo no README) e a verificação fica disponível aqui.</p>`;
  }
  return `
    <p class="status-linha" data-estado="desligado"><span class="status-ponto"></span>Desligada</p>
    <p class="dica bloco-texto">Com ela ligada, entrar pede a senha <strong>e</strong> um código de 6 números que chega em <strong>${escapar(situacao.email)}</strong>. Para ligar, confirmamos antes que o e-mail está chegando.</p>
    <div data-ligar-duas-etapas>
      <div class="bloco-acoes"><button type="button" class="botao botao-principal" data-duas-etapas="comecar">${icone('cadeado')}Ligar a verificação</button></div>
    </div>`;
}

// Manda o código e mostra o campo; o código entra sozinho quando os 6 números estiverem digitados.
async function comecarDuasEtapas() {
  const { email } = await api('/api/verificacao', { metodo: 'POST', corpo: { acao: 'ligar' } });
  const caixa = $('[data-ligar-duas-etapas]', raiz);
  caixa.innerHTML = `
    <div class="ligar-codigo">
      <p class="dica bloco-texto">Mandamos um código para <strong>${escapar(email)}</strong>. Digite os 6 números para ligar a verificação. Este aparelho fica salvo por 30 dias.</p>
      <div data-campo-codigo></div>
      <p class="erro" data-erro-codigo role="alert"></p>
      <button type="button" class="link" data-duas-etapas="cancelar">Cancelar</button>
    </div>`;
  const erro = $('[data-erro-codigo]', caixa);
  const campo = criarCampoCodigo($('[data-campo-codigo]', caixa), {
    rotulo: 'Código do e-mail',
    async aoCompletar(codigo) {
      erro.textContent = '';
      campo.desativar(true);
      try {
        await api('/api/verificacao', { metodo: 'POST', corpo: { acao: 'confirmar', codigo } });
        campo.estado('ok');
        notificar('Verificação em duas etapas ligada.', 'ok');
        setTimeout(() => redesenharBloco('[data-bloco-mfa]', blocoDuasEtapas), 500);
      } catch (e) {
        campo.desativar(false);
        campo.estado('erro');
        erro.textContent = e.message;
        setTimeout(() => campo.limpar(), 700);
      }
    },
  });
  campo.focar();
}

async function desligarDuasEtapas() {
  const ok = await confirmar({
    titulo: 'Desligar a verificação em duas etapas?',
    texto: 'Sua conta volta a depender só da senha. Os administradores veem essa mudança no registro de atividade.',
    acao: 'Desligar',
    perigo: true,
  });
  if (!ok) return false;
  await api('/api/verificacao', { metodo: 'POST', corpo: { acao: 'desligar' } });
  notificar('Verificação em duas etapas desligada.', 'ok');
  return true;
}

// ---------- Página ----------

async function desenhar() {
  const perfil = app.perfil;
  const [duasEtapas, avisos] = await Promise.all([blocoDuasEtapas(), blocoAvisos()]);
  raiz.innerHTML = `
    <header class="pagina-cabeca">
      <div>
        <h1>Minha conta</h1>
        <p class="pagina-sub">${escapar(perfil.email)} · ${perfil.papel === 'admin' ? 'administrador' : 'editor'}</p>
      </div>
    </header>

    <section class="bloco" aria-labelledby="contaNome">
      <h2 id="contaNome" class="bloco-titulo">Seu nome</h2>
      <form data-form-nome class="linha-campo">
        <label class="visualmente-oculto" for="campoNome">Nome</label>
        <input id="campoNome" name="nome" value="${escapar(perfil.nome)}" required minlength="2" maxlength="60" autocomplete="name">
        <button class="botao botao-secundario" type="submit">Salvar nome</button>
      </form>
      <p class="dica"><span>É o nome que aparece para a equipe na agenda e no registro de atividade.</span></p>
    </section>

    <section class="bloco" aria-labelledby="contaSenha">
      <h2 id="contaSenha" class="bloco-titulo">Senha</h2>
      <form data-form-senha class="form-grade">
        <input type="email" autocomplete="username" value="${escapar(perfil.email)}" hidden>
        <div class="campo">
          <label class="rotulo" for="senhaAtual">Senha atual</label>
          <input id="senhaAtual" name="senhaAtual" type="password" autocomplete="current-password" required>
        </div>
        <div class="campo">
          <label class="rotulo" for="senhaNova">Senha nova</label>
          <input id="senhaNova" name="senhaNova" type="password" autocomplete="new-password" required minlength="10">
          <p class="dica"><span>Pelo menos 10 caracteres, com letras e números.</span></p>
        </div>
        <div class="campo">
          <label class="rotulo" for="senhaRepetir">Repita a senha nova</label>
          <input id="senhaRepetir" name="senhaRepetir" type="password" autocomplete="new-password" required minlength="10">
        </div>
        <p class="erro" data-erro-senha role="alert"></p>
        <div class="form-acoes"><button class="botao botao-secundario" type="submit">Trocar senha</button></div>
      </form>
    </section>

    <section class="bloco" aria-labelledby="contaMfa">
      <h2 id="contaMfa" class="bloco-titulo">Verificação em duas etapas</h2>
      <div data-bloco-mfa>${duasEtapas}</div>
    </section>

    <section class="bloco" aria-labelledby="contaAvisos">
      <h2 id="contaAvisos" class="bloco-titulo">Avisos</h2>
      <div data-bloco-avisos>${avisos}</div>
    </section>

    <section class="bloco" aria-labelledby="contaSair">
      <h2 id="contaSair" class="bloco-titulo">Sair</h2>
      <p class="dica bloco-texto">Esqueceu a Central aberta em outro computador? “Sair de todos” desconecta todos os aparelhos, inclusive este.</p>
      <div class="bloco-acoes">
        <button type="button" class="botao botao-secundario" data-sair="aqui">${icone('sair')}Sair deste aparelho</button>
        <button type="button" class="botao botao-fantasma-perigo" data-sair="todos">Sair de todos os aparelhos</button>
      </div>
    </section>`;
}

async function redesenharBloco(seletor, gerar) {
  $(seletor, raiz).innerHTML = await gerar();
}

function ligarEventos() {
  raiz.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const form = evento.target;
    const botao = form.querySelector('[type="submit"]');
    botao.disabled = true;
    try {
      if (form.matches('[data-form-nome]')) {
        const nome = form.nome.value.trim();
        await api('/api/conta', { metodo: 'POST', corpo: { acao: 'nome', nome } });
        app.perfil.nome = nome;
        $('#usuarioNome').textContent = nome;
        $('#usuarioIniciais').textContent = nome.split(/\s+/).slice(0, 2).map((p) => p[0].toUpperCase()).join('');
        notificar('Nome salvo.', 'ok');
      } else if (form.matches('[data-form-senha]')) {
        const erroSenha = $('[data-erro-senha]', raiz);
        erroSenha.textContent = '';
        if (form.senhaNova.value !== form.senhaRepetir.value) {
          erroSenha.textContent = 'As duas senhas novas estão diferentes.';
          return;
        }
        await api('/api/conta', { metodo: 'POST', corpo: { acao: 'trocar-senha', senhaAtual: form.senhaAtual.value, senha: form.senhaNova.value } }).catch((e) => {
          erroSenha.textContent = e.message;
          throw e;
        });
        form.reset();
        notificar('Senha trocada. Use a nova no próximo acesso.', 'ok');
      }
    } catch (e) {
      if (!form.matches('[data-form-senha]')) notificar(e.message, 'erro');
    } finally {
      botao.disabled = false;
    }
  });

  raiz.addEventListener('click', async (evento) => {
    const alvo = evento.target.closest('[data-duas-etapas], [data-avisos], [data-sair], [data-esquecer-aparelho]');
    if (!alvo) return;
    alvo.disabled = true;
    try {
      if (alvo.dataset.esquecerAparelho) {
        const todos = alvo.dataset.esquecerAparelho === 'todos';
        const ok = await confirmar({
          titulo: todos ? 'Esquecer todos os aparelhos?' : 'Esquecer este aparelho?',
          texto: todos ? 'Na próxima entrada, todos os aparelhos vão pedir o código do e-mail de novo.' : 'Na próxima entrada por ele, a Central vai pedir o código do e-mail de novo.',
          acao: 'Esquecer',
        });
        if (ok) {
          await api('/api/verificacao', { metodo: 'POST', corpo: { acao: 'esquecer-aparelho', id: todos ? null : Number(alvo.dataset.esquecerAparelho) } });
          await redesenharBloco('[data-bloco-mfa]', blocoDuasEtapas);
        }
      } else if (alvo.dataset.duasEtapas === 'comecar') await comecarDuasEtapas();
      else if (alvo.dataset.duasEtapas === 'cancelar') {
        await redesenharBloco('[data-bloco-mfa]', blocoDuasEtapas);
      } else if (alvo.dataset.duasEtapas === 'desligar') {
        if (await desligarDuasEtapas()) await redesenharBloco('[data-bloco-mfa]', blocoDuasEtapas);
      } else if (alvo.dataset.avisos === 'ligar') {
        await ligarAvisos();
        await redesenharBloco('[data-bloco-avisos]', blocoAvisos);
      } else if (alvo.dataset.avisos === 'desligar') {
        await desligarAvisos();
        await redesenharBloco('[data-bloco-avisos]', blocoAvisos);
      } else if (alvo.dataset.avisos === 'testar') {
        await api('/api/conta', { metodo: 'POST', corpo: { acao: 'testar-aviso' } });
        notificar('Aviso enviado. Deve chegar em alguns segundos.', 'ok');
      } else if (alvo.dataset.sair === 'aqui') {
        await sair();
      } else if (alvo.dataset.sair === 'todos') {
        const ok = await confirmar({ titulo: 'Sair de todos os aparelhos?', texto: 'Todos os computadores e celulares conectados com a sua conta vão precisar entrar de novo.', acao: 'Sair de todos', perigo: true });
        if (ok) {
          await api('/api/conta', { metodo: 'POST', corpo: { acao: 'sair-de-todos' } });
          await sair({ registrar: false });
        }
      }
    } catch (e) {
      notificar(e.message, 'erro');
    } finally {
      alvo.disabled = false;
    }
  });
}

export async function entrarConta() {
  if (!montado) {
    montado = true;
    ligarEventos();
  }
  await desenhar();
}
