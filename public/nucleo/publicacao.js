// Painel de publicação, igual em "Criar comunicado" e "Subir arte".
// Editor: salva rascunho e envia para aprovação. Administrador: revisa e publica agora ou agenda.
import { $, dataHoraPadrao, icone, notificar, quando } from './ui.js';
import { acaoPost, app, ehAdmin, eventos, salvarPost } from './sessao.js';
import { revisar } from './revisao.js';

/**
 * opcoes = {
 *   origem: 'modelo' | 'arte',
 *   formato(): 'feed' | 'stories' | 'quadrado',
 *   validar(): mensagem de erro ou '',
 *   campos(): { titulo, assunto, tipo, formato, legenda, dados },
 *   imagens(): Promise<Blob[]>          // gera as imagens finais em JPEG
 *   checagem(): texto da segunda confirmação,
 *   baixar(): void | null,
 *   aoConcluir(post): void              // depois de enviar/agendar/publicar
 * }
 */
export function criarPainelPublicacao(raiz, opcoes) {
  raiz.innerHTML = `
    <div class="campo" role="group" aria-labelledby="${opcoes.origem}-quando-rotulo">
      <span class="rotulo" id="${opcoes.origem}-quando-rotulo">Quando publicar</span>
      <div class="segmentado">
        <label class="segmento"><input type="radio" name="${opcoes.origem}-quando" value="agora" class="visualmente-oculto" checked><span class="segmento-texto" data-rotulo-agora></span></label>
        <label class="segmento"><input type="radio" name="${opcoes.origem}-quando" value="agendar" class="visualmente-oculto"><span class="segmento-texto">Agendar</span></label>
      </div>
      <div class="campo" data-campo-data hidden>
        <label class="rotulo" for="${opcoes.origem}-data">Dia e hora</label>
        <input type="datetime-local" id="${opcoes.origem}-data" data-quando>
        <p class="dica"><span>Horário de Brasília. O post sai sozinho nessa hora, depois de aprovado.</span></p>
      </div>
    </div>
    <div class="campo" data-campo-link hidden>
      <label class="rotulo" for="${opcoes.origem}-link">Link para a figurinha do Story <span class="rotulo-opcional">opcional</span></label>
      <input type="url" id="${opcoes.origem}-link" data-link placeholder="https://internetflex.com.br/...">
      <p class="dica"><span>Com link, o Story vai para o seu celular na hora marcada: o painel abre a imagem no Instagram e deixa o link copiado para colar na figurinha. Sem link, sai sozinho.</span></p>
    </div>
    <div class="publicacao-acoes">
      ${opcoes.baixar ? `<button type="button" class="botao botao-secundario botao-icone" data-baixar aria-label="Baixar imagem">${icone('baixar')}</button>` : ''}
      <button type="button" class="botao botao-secundario" data-salvar>Salvar rascunho</button>
      <button type="button" class="botao botao-principal" data-principal></button>
    </div>
    <p class="aviso" data-aviso hidden></p>`;

  const campoData = $('[data-campo-data]', raiz);
  const entradaData = $('[data-quando]', raiz);
  const campoLink = $('[data-campo-link]', raiz);
  const entradaLink = $('[data-link]', raiz);
  const principal = $('[data-principal]', raiz);
  const salvar = $('[data-salvar]', raiz);
  const aviso = $('[data-aviso]', raiz);
  let postAtual = null;
  let ocupado = false;

  const agendar = () => $(`input[name="${opcoes.origem}-quando"]:checked`, raiz).value === 'agendar';

  function atualizar() {
    const admin = ehAdmin();
    $('[data-rotulo-agora]', raiz).textContent = admin ? 'Agora' : 'Assim que aprovar';
    campoData.hidden = !agendar();
    if (agendar() && !entradaData.value) entradaData.value = dataHoraPadrao(2);
    campoLink.hidden = opcoes.formato() !== 'stories';
    if (ocupado) return;
    principal.textContent = admin ? (agendar() ? 'Revisar e agendar' : 'Revisar e publicar') : 'Enviar para aprovação';
    const instagram = app.servidor && app.servidor.instagram;
    const problemas = [];
    if (instagram && !instagram.connected) {
      problemas.push(
        admin
          ? 'O Instagram ainda não está conectado no servidor: dá para agendar, mas nada sai até conectar (veja o README).'
          : 'O Instagram ainda não está conectado. Dá para enviar para aprovação normalmente.',
      );
    }
    aviso.hidden = !problemas.length;
    aviso.textContent = problemas.join(' ');
  }

  function dataEscolhida() {
    if (!agendar()) return null;
    const valor = entradaData.value;
    if (!valor) throw new Error('Escolha o dia e a hora do agendamento.');
    const data = new Date(valor);
    if (data.getTime() < Date.now() + 60_000) throw new Error('Escolha um horário daqui a pelo menos 1 minuto.');
    return data.toISOString();
  }

  async function gravar() {
    const problema = opcoes.validar();
    if (problema) throw new Error(problema);
    const campos = { ...opcoes.campos(), origem: opcoes.origem };
    if (campos.formato === 'stories') {
      const link = entradaLink.value.trim();
      if (link && !/^https?:\/\/\S+\.\S+/.test(link)) throw new Error('O link do Story precisa começar com https://');
      campos.link = link || null;
    } else {
      campos.link = null;
    }
    const blobs = await opcoes.imagens();
    postAtual = await salvarPost({ id: postAtual && ['rascunho', 'reprovado'].includes(postAtual.status) ? postAtual.id : null, campos, blobs });
    return { post: postAtual, blobs };
  }

  async function executar(tarefa, textoOcupado) {
    if (ocupado) return;
    ocupado = true;
    const textoAntes = principal.textContent;
    principal.disabled = true;
    salvar.disabled = true;
    principal.innerHTML = `<span class="girando" aria-hidden="true"></span>${textoOcupado}`;
    try {
      await tarefa();
    } catch (e) {
      notificar(e.message, 'erro');
    } finally {
      ocupado = false;
      principal.disabled = false;
      salvar.disabled = false;
      principal.textContent = textoAntes;
      atualizar();
    }
  }

  salvar.addEventListener('click', () =>
    executar(async () => {
      const { post } = await gravar();
      notificar('Rascunho salvo. Ele fica na Agenda, em Rascunhos.', 'ok', `#agenda/${post.id}`);
      eventos.dispatchEvent(new Event('posts'));
    }, 'Salvando…'),
  );

  principal.addEventListener('click', () =>
    executar(async () => {
      const agendadoPara = dataEscolhida();
      if (!ehAdmin()) {
        const { post } = await gravar();
        await acaoPost(post.id, 'enviar', { agendadoPara });
        notificar(agendadoPara ? `Enviado para aprovação, marcado para ${quando(agendadoPara)}.` : 'Enviado para aprovação. Os administradores foram avisados.', 'ok', `#agenda/${post.id}`);
        eventos.dispatchEvent(new Event('posts'));
        opcoes.aoConcluir(post);
        return;
      }
      const { post, blobs } = await gravar();
      const urls = blobs.map((blob) => URL.createObjectURL(blob));
      const aprovado = await revisar({
        imagens: urls,
        formato: post.formato,
        perfil: app.equipe.contatos?.instagram,
        agendadoPara,
        legenda: post.legenda,
        checagem: opcoes.checagem(),
        acao: agendadoPara ? 'Aprovar e agendar' : 'Aprovar e publicar',
      });
      setTimeout(() => urls.forEach(URL.revokeObjectURL), 2000);
      if (!aprovado) {
        notificar('Nada foi publicado. O post ficou salvo como rascunho.');
        eventos.dispatchEvent(new Event('posts'));
        return;
      }
      if (agendadoPara) {
        await acaoPost(post.id, 'agendar', { agendadoPara });
        notificar(`Agendado para ${quando(agendadoPara)}.`, 'ok', `#agenda/${post.id}`);
      } else {
        const { resultado } = await acaoPost(post.id, 'publicar-agora');
        if (resultado.status === 'publicado') notificar('Publicado no Instagram.', 'ok', resultado.permalink || `#agenda/${post.id}`);
        else if (resultado.status === 'no_celular') notificar('O Story com link foi para o celular: abra o aviso para postar.', 'ok', `#celular/${post.id}`);
        else notificar(`Não foi publicado. ${resultado.erro || ''}`, 'erro', `#agenda/${post.id}`);
      }
      eventos.dispatchEvent(new Event('posts'));
      opcoes.aoConcluir(post);
    }, ehAdmin() ? 'Preparando…' : 'Enviando…'),
  );

  if (opcoes.baixar) $('[data-baixar]', raiz).addEventListener('click', opcoes.baixar);
  raiz.addEventListener('change', atualizar);
  eventos.addEventListener('servidor', atualizar);
  eventos.addEventListener('perfil', atualizar);

  return {
    atualizar,
    // Reabrir um post salvo (rascunho ou reprovado) para editar.
    carregar(post) {
      postAtual = post;
      const agendado = Boolean(post && post.agendado_para && new Date(post.agendado_para) > new Date());
      $(`input[name="${opcoes.origem}-quando"][value="${agendado ? 'agendar' : 'agora'}"]`, raiz).checked = true;
      if (agendado) {
        const data = new Date(post.agendado_para);
        entradaData.value = new Date(data.getTime() - data.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      }
      entradaLink.value = (post && post.link) || '';
      atualizar();
    },
    novo() {
      postAtual = null;
      entradaLink.value = '';
      entradaData.value = '';
      $(`input[name="${opcoes.origem}-quando"][value="agora"]`, raiz).checked = true;
      atualizar();
    },
  };
}
