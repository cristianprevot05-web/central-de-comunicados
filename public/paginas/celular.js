// Página "Postar pelo celular": Story com link. A API do Instagram não coloca a figurinha de link,
// então a Central deixa tudo pronto: a imagem vai para o Instagram pelo compartilhar do celular
// e o link fica copiado para colar na figurinha.
import { $, escapar, estadoVazio, icone, iconeMarca, notificar, quando, seloStatus } from '../nucleo/ui.js';
import { acaoPost, sb, traduzirErro, urlImagem } from '../nucleo/sessao.js';
import { textoLink } from '../nucleo/revisao.js';

const raiz = $('#paginaCelular');
let post = null;
let arquivos = []; // imagens já baixadas: o compartilhar do celular precisa delas na hora do toque
let montado = false;

async function baixarArquivos() {
  arquivos = [];
  for (const [i, caminho] of (post.imagens || []).entries()) {
    const resposta = await fetch(urlImagem(caminho));
    const blob = await resposta.blob();
    arquivos.push(new File([blob], `netflex-story-${i + 1}.jpg`, { type: 'image/jpeg' }));
  }
}

async function copiarLink() {
  try {
    await navigator.clipboard.writeText(post.link);
    return true;
  } catch {
    return false;
  }
}

function baixarPeloNavegador() {
  for (const arquivo of arquivos) {
    const url = URL.createObjectURL(arquivo);
    const a = document.createElement('a');
    a.href = url;
    a.download = arquivo.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
}

async function abrirNoInstagram() {
  const copiou = await copiarLink();
  if (arquivos.length && navigator.canShare && navigator.canShare({ files: arquivos })) {
    try {
      await navigator.share({ files: arquivos });
      notificar(copiou ? 'Link copiado. No Instagram, escolha Stories e cole o link na figurinha.' : 'Escolha Stories no Instagram. Copie o link aqui antes de colar na figurinha.', 'ok');
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  baixarPeloNavegador();
  notificar(copiou ? 'Imagem salva e link copiado. Abra o Instagram e poste pela galeria.' : 'Imagem salva. Abra o Instagram e poste pela galeria.', 'ok');
}

function desenhar() {
  if (!post) {
    raiz.innerHTML = estadoVazio({ iconeDaMarca: 'mensagens', titulo: 'Post não encontrado', texto: 'Ele pode ter sido excluído. Veja a agenda para os posts atuais.', acaoHtml: '<a class="botao botao-secundario" href="#agenda">Abrir agenda</a>' });
    return;
  }
  const pronto = post.status === 'no_celular';
  const imagens = (post.imagens || []).map((c, i) => `<img src="${urlImagem(c)}" alt="Story ${i + 1} de “${escapar(post.titulo)}”">`).join('');
  raiz.innerHTML = `
    <header class="pagina-cabeca">
      <div>
        <h1>${escapar(post.titulo || 'Story com link')}</h1>
        <p class="pagina-sub">${seloStatus(post.status)} ${post.agendado_para ? `· marcado para ${quando(post.agendado_para)}` : ''}</p>
      </div>
    </header>
    ${
      pronto
        ? ''
        : `<p class="faixa-dica">${post.status === 'publicado' ? `Este Story já foi marcado como postado${post.publicado_em ? ` ${quando(post.publicado_em)}` : ''}.` : 'Este post não está esperando publicação pelo celular.'} <a href="#agenda">Voltar para a agenda</a></p>`
    }
    <div class="celular-grade">
      <div class="celular-previa" data-quantidade="${(post.imagens || []).length}">${imagens || iconeMarca('play')}</div>
      <div class="celular-passos">
        <div class="celular-link">
          <span class="rotulo">Link da figurinha</span>
          <p class="celular-link-texto">${icone('link')}<a href="${escapar(post.link)}" target="_blank" rel="noopener">${textoLink(post.link)}</a></p>
          <button type="button" class="botao botao-secundario botao-pequeno" data-copiar>Copiar link</button>
        </div>
        <ol class="passos">
          <li>
            <strong>Abra a imagem no Instagram</strong>
            <span>O botão copia o link e abre o compartilhar do celular. Escolha <em>Instagram</em> e depois <em>Stories</em>.</span>
            <button type="button" class="botao botao-principal botao-largo" data-abrir ${pronto ? '' : 'disabled'}>${icone('celular')}Abrir no Instagram</button>
          </li>
          <li>
            <strong>Coloque a figurinha de link</strong>
            <span>No editor do Story, toque no ícone de figurinhas (o quadrado sorrindo), escolha <em>Link</em> e cole.</span>
          </li>
          <li>
            <strong>Publique e confirme aqui</strong>
            <span>Depois de postar, toque abaixo para a equipe saber que o Story saiu.</span>
            <button type="button" class="botao botao-secundario botao-largo" data-postei ${pronto ? '' : 'disabled'}>Já postei</button>
          </li>
        </ol>
        <p class="dica"><span>No computador? Abra este aviso no celular, ou use <button type="button" class="link" data-baixar>baixar a imagem</button> e passe para o celular.</span></p>
      </div>
    </div>`;
}

export async function entrarCelular(id) {
  if (!montado) {
    montado = true;
    raiz.addEventListener('click', async (evento) => {
      const alvo = evento.target.closest('[data-copiar], [data-abrir], [data-postei], [data-baixar]');
      if (!alvo || !post) return;
      if (alvo.matches('[data-copiar]')) {
        const copiou = await copiarLink();
        notificar(copiou ? 'Link copiado.' : 'Não deu para copiar. Segure o link e copie manualmente.', copiou ? 'ok' : 'erro');
      } else if (alvo.matches('[data-abrir]')) {
        await abrirNoInstagram();
      } else if (alvo.matches('[data-baixar]')) {
        baixarPeloNavegador();
      } else if (alvo.matches('[data-postei]')) {
        alvo.disabled = true;
        try {
          await acaoPost(post.id, 'marcar-publicado');
          notificar('Pronto. O Story ficou marcado como postado.', 'ok');
          location.hash = '#inicio';
        } catch (e) {
          alvo.disabled = false;
          notificar(e.message, 'erro');
        }
      }
    });
  }
  post = null;
  raiz.innerHTML = '<p class="dica carregando-texto">Abrindo o Story…</p>';
  if (id) {
    const { data, error } = await sb().from('posts').select('*').eq('id', id).maybeSingle();
    if (error) throw new Error(traduzirErro(error));
    post = data;
  }
  desenhar();
  if (post) baixarArquivos().catch(() => notificar('Não deu para preparar a imagem. Confira a internet e recarregue.', 'erro'));
}
