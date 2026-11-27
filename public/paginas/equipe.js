// Página "Equipe" (administradores): quem tem acesso, com que papel, e ações de segurança.
import { $, confirmar, escapar, haQuanto, icone, notificar } from '../nucleo/ui.js';
import { api, app } from '../nucleo/sessao.js';

const raiz = $('#paginaEquipe');
let equipe = [];
let montado = false;

function linhaPessoa(p) {
  const eu = p.id === app.perfil.id;
  const iniciais = p.nome.split(/\s+/).slice(0, 2).map((x) => (x[0] || '').toUpperCase()).join('');
  const acoes = [
    `<button type="button" data-acao="papel" data-papel="${p.papel === 'admin' ? 'editor' : 'admin'}">Tornar ${p.papel === 'admin' ? 'editor' : 'administrador'}</button>`,
    `<button type="button" data-acao="redefinir-senha">Gerar senha nova</button>`,
    p.duasEtapas ? `<button type="button" data-acao="remover-duas-etapas">Remover verificação em duas etapas</button>` : '',
    eu ? '' : `<button type="button" data-acao="${p.ativo ? 'desativar' : 'reativar'}" class="${p.ativo ? 'menu-perigo' : ''}">${p.ativo ? 'Desativar acesso' : 'Reativar acesso'}</button>`,
  ].join('');
  return `
    <li class="pessoa" data-id="${p.id}" data-ativo="${p.ativo}">
      <span class="pessoa-avatar" aria-hidden="true">${escapar(iniciais)}</span>
      <span class="pessoa-nome"><strong>${escapar(p.nome)}${eu ? ' <span class="pessoa-voce">você</span>' : ''}</strong><span>${escapar(p.email)}</span></span>
      <span class="pessoa-papel" data-papel="${p.papel}">${p.papel === 'admin' ? 'Administrador' : 'Editor'}</span>
      <span class="pessoa-seguranca" data-ligado="${p.duasEtapas}">${icone('cadeado')}${p.duasEtapas ? 'Duas etapas' : 'Só senha'}</span>
      <span class="pessoa-acesso">${p.ativo ? (p.trocar_senha ? 'Ainda não criou a senha' : `Último acesso ${haQuanto(p.ultimoAcesso)}`) : 'Acesso desativado'}</span>
      <details class="menu-acoes">
        <summary aria-label="Ações para ${escapar(p.nome)}">Ações</summary>
        <div class="menu-acoes-lista">${acoes}</div>
      </details>
    </li>`;
}

function desenhar() {
  const semDuasEtapas = equipe.filter((p) => p.ativo && !p.duasEtapas).length;
  $('[data-lista]', raiz).innerHTML = `<ul class="pessoas">${equipe.map(linhaPessoa).join('')}</ul>`;
  $('[data-alerta]', raiz).innerHTML = semDuasEtapas
    ? `<p class="faixa-dica">${semDuasEtapas} ${semDuasEtapas === 1 ? 'pessoa usa' : 'pessoas usam'} só senha. Peça para ativarem a verificação em duas etapas em <strong>Minha conta</strong>: mesmo se a senha vazar, ninguém entra sem o código que chega no e-mail.</p>`
    : '';
}

function mostrarSenha(titulo, nome, senha) {
  const dialogo = $('[data-dialogo-senha]', raiz);
  $('[data-senha-titulo]', dialogo).textContent = titulo;
  $('[data-senha-texto]', dialogo).textContent = `Passe esta senha para ${nome} pessoalmente ou por mensagem direta. No primeiro acesso, a Central pede para criar uma senha própria. Esta tela não mostra a senha de novo.`;
  $('[data-senha-valor]', dialogo).textContent = senha;
  dialogo.showModal();
}

async function executar(id, acao, extras = {}) {
  const pessoa = equipe.find((p) => p.id === id);
  if (acao === 'desativar') {
    const ok = await confirmar({ titulo: `Desativar ${pessoa.nome}?`, texto: 'A pessoa sai na hora de todos os aparelhos e não consegue entrar de novo. O histórico dela continua no registro de atividade.', acao: 'Desativar acesso', perigo: true });
    if (!ok) return;
  }
  if (acao === 'redefinir-senha') {
    const ok = await confirmar({ titulo: 'Gerar senha nova?', texto: `A senha atual de ${pessoa.nome} para de funcionar. Você recebe uma senha temporária para passar a ela.`, acao: 'Gerar senha' });
    if (!ok) return;
  }
  if (acao === 'remover-duas-etapas') {
    const ok = await confirmar({ titulo: 'Remover a verificação em duas etapas?', texto: `Use só se ${pessoa.nome} não está recebendo o código no e-mail. Depois, peça para ativar de novo em Minha conta.`, acao: 'Remover' });
    if (!ok) return;
  }
  try {
    const resposta = await api('/api/equipe', { metodo: 'POST', corpo: { acao, id, ...extras } });
    equipe = resposta.equipe;
    desenhar();
    if (resposta.senhaTemporaria) mostrarSenha('Senha nova gerada', pessoa.nome, resposta.senhaTemporaria);
    else notificar('Feito.', 'ok');
  } catch (e) {
    notificar(e.message, 'erro');
  }
}

async function montar() {
  raiz.innerHTML = `
    <header class="pagina-cabeca">
      <div>
        <h1>Equipe</h1>
        <p class="pagina-sub">Quem tem acesso à Central e o que cada um pode fazer.</p>
      </div>
      <div class="pagina-acoes"><button type="button" class="botao botao-principal" data-adicionar>${icone('mais')}Adicionar pessoa</button></div>
    </header>
    <div class="papeis">
      <div class="papel"><strong>Administrador</strong><span>Aprova, publica e agenda. Cuida da equipe, das configurações e vê o registro de atividade.</span></div>
      <div class="papel"><strong>Editor</strong><span>Cria comunicados e sobe artes. Tudo o que faz passa pela aprovação de um administrador.</span></div>
    </div>
    <div data-alerta></div>
    <div data-lista></div>

    <dialog class="dialogo dialogo-estreito" data-dialogo-pessoa aria-labelledby="novaPessoaTitulo">
      <form method="dialog" data-form-pessoa>
        <h2 id="novaPessoaTitulo">Adicionar pessoa</h2>
        <p class="dialogo-texto">A Central gera uma senha temporária. A pessoa cria a própria no primeiro acesso.</p>
        <div class="campo"><label class="rotulo" for="pessoaNome">Nome</label><input id="pessoaNome" name="nome" required maxlength="60" autocomplete="off"></div>
        <div class="campo"><label class="rotulo" for="pessoaEmail">E-mail</label><input id="pessoaEmail" name="email" type="email" required autocomplete="off"></div>
        <div class="campo" role="group" aria-labelledby="rotuloPapelNovo">
          <span class="rotulo" id="rotuloPapelNovo">Papel</span>
          <div class="segmentado">
            <label class="segmento"><input type="radio" name="papel" value="editor" class="visualmente-oculto" checked><span class="segmento-texto">Editor</span></label>
            <label class="segmento"><input type="radio" name="papel" value="admin" class="visualmente-oculto"><span class="segmento-texto">Administrador</span></label>
          </div>
        </div>
        <p class="erro" data-erro-pessoa role="alert"></p>
        <div class="dialogo-acoes">
          <button value="cancelar" class="botao botao-secundario" formnovalidate>Cancelar</button>
          <button value="salvar" class="botao botao-principal">Adicionar</button>
        </div>
      </form>
    </dialog>

    <dialog class="dialogo dialogo-estreito" data-dialogo-senha aria-labelledby="senhaTitulo">
      <form method="dialog">
        <h2 id="senhaTitulo" data-senha-titulo></h2>
        <p class="dialogo-texto" data-senha-texto></p>
        <div class="senha-temporaria"><code data-senha-valor></code><button type="button" class="botao botao-secundario botao-pequeno" data-copiar-senha>Copiar</button></div>
        <div class="dialogo-acoes"><button value="ok" class="botao botao-principal">Pronto</button></div>
      </form>
    </dialog>`;

  const dialogoPessoa = $('[data-dialogo-pessoa]', raiz);
  const formPessoa = $('[data-form-pessoa]', raiz);
  $('[data-adicionar]', raiz).addEventListener('click', () => {
    formPessoa.reset();
    $('[data-erro-pessoa]', raiz).textContent = '';
    dialogoPessoa.showModal();
  });
  formPessoa.addEventListener('submit', async (evento) => {
    if (evento.submitter && evento.submitter.value !== 'salvar') return;
    evento.preventDefault();
    const dados = new FormData(formPessoa);
    try {
      const resposta = await api('/api/equipe', { metodo: 'POST', corpo: { acao: 'adicionar', nome: dados.get('nome'), email: dados.get('email'), papel: dados.get('papel') } });
      equipe = resposta.equipe;
      desenhar();
      dialogoPessoa.close();
      mostrarSenha('Pessoa adicionada', dados.get('nome'), resposta.senhaTemporaria);
    } catch (e) {
      $('[data-erro-pessoa]', raiz).textContent = e.message;
    }
  });
  $('[data-copiar-senha]', raiz).addEventListener('click', async () => {
    await navigator.clipboard.writeText($('[data-senha-valor]', raiz).textContent);
    notificar('Senha copiada.', 'ok');
  });
  // Menu de ações aberto fecha ao clicar fora dele ou apertar Esc.
  document.addEventListener('click', (evento) => {
    raiz.querySelectorAll('.menu-acoes[open]').forEach((menu) => {
      if (!menu.contains(evento.target)) menu.removeAttribute('open');
    });
  });
  raiz.addEventListener('keydown', (evento) => {
    if (evento.key !== 'Escape') return;
    const menu = evento.target.closest('.menu-acoes[open]');
    if (menu) {
      menu.removeAttribute('open');
      menu.querySelector('summary').focus();
    }
  });
  raiz.addEventListener('click', (evento) => {
    const botao = evento.target.closest('[data-acao]');
    if (!botao) return;
    botao.closest('details')?.removeAttribute('open');
    const id = botao.closest('[data-id]').dataset.id;
    executar(id, botao.dataset.acao, botao.dataset.papel ? { papel: botao.dataset.papel } : {});
  });
}

export async function entrarEquipe() {
  if (!montado) {
    montado = true;
    await montar();
  }
  $('[data-lista]', raiz).innerHTML = '<p class="dica carregando-texto">Carregando a equipe…</p>';
  try {
    ({ equipe } = await api('/api/equipe'));
    desenhar();
  } catch (e) {
    notificar(e.message, 'erro');
  }
}
