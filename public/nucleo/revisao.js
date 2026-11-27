// Tela "Revise antes de publicar": mostra a imagem final, o destino, a hora e a legenda,
// e só libera o botão depois das duas confirmações.
import { $, $$, FORMATO_NOME, escapar, quando as quandoFormatado } from './ui.js';

const dialogo = $('#confirmar');
dialogo.addEventListener('change', () => {
  $('#aprovarBotao').disabled = !$$('input[type="checkbox"]', dialogo).every((caixa) => caixa.checked);
});

export function revisar({ imagens, formato, perfil, agendadoPara, legenda, checagem, acao = 'Aprovar e publicar' }) {
  const caixa = $('#aprovarImagem');
  caixa.replaceChildren();
  imagens.slice(0, 10).forEach((src, i) => {
    const img = document.createElement('img');
    img.src = src;
    img.alt = imagens.length > 1 ? `Imagem ${i + 1} de ${imagens.length}` : 'Imagem que vai ser publicada';
    caixa.append(img);
  });
  caixa.dataset.varias = String(imagens.length > 1);
  const stories = formato === 'stories';
  const tipo = stories ? (imagens.length > 1 ? `${imagens.length} Stories` : 'Stories') : imagens.length > 1 ? `Carrossel de ${imagens.length} imagens no feed` : `${FORMATO_NOME[formato]}`;
  $('#aprovarDestino').textContent = `${tipo} do ${perfil ? `@${perfil}` : 'Instagram da empresa'}`;
  $('#aprovarQuando').textContent = agendadoPara ? quandoFormatado(agendadoPara) : 'Agora';
  $('#aprovarLegenda').textContent = stories ? 'Stories não levam legenda. Todo o texto vai na imagem.' : legenda || 'Sem legenda.';
  $('#aprovarChecagemDados').textContent = checagem || 'As informações do post estão certas.';
  $$('input[type="checkbox"]', dialogo).forEach((caixaMarcar) => {
    caixaMarcar.checked = false;
  });
  const botao = $('#aprovarBotao');
  botao.disabled = true;
  botao.textContent = acao;
  dialogo.returnValue = '';
  dialogo.showModal();
  return new Promise((resolve) => {
    dialogo.addEventListener('close', () => resolve(dialogo.returnValue === 'publicar'), { once: true });
  });
}

export function resumoDestino(post) {
  const n = (post.imagens || []).length;
  if (post.formato === 'stories') return n > 1 ? `${n} Stories` : 'Story';
  return n > 1 ? `Carrossel (${n})` : FORMATO_NOME[post.formato];
}

export function textoLink(url) {
  try {
    const u = new URL(url);
    return escapar(u.host + (u.pathname === '/' ? '' : u.pathname));
  } catch {
    return escapar(url);
  }
}
