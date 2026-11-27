// Página "Subir arte": a equipe envia artes prontas (designer, Canva…), o painel ajusta ao formato
// do Instagram e o post entra no mesmo fluxo de aprovação e agenda dos comunicados.
import { FORMATOS } from '../render.js';
import { $, $$, icone, notificar, restantesDeArte, textoDaIA } from '../nucleo/ui.js';
import { api, app, eventos, sb, traduzirErro, urlImagem } from '../nucleo/sessao.js';
import { criarPainelPublicacao } from '../nucleo/publicacao.js';

const LIMITE_IMAGENS = 10;
const LIMITE_ARQUIVO = 25 * 1024 * 1024;
const LIMITE_JPEG = 8 * 1024 * 1024; // limite do Instagram
const LIMITE_LEGENDA = 2200;

const FUNDOS = [
  { id: 'auto', nome: 'Da própria arte', cor: null },
  { id: 'marinho', nome: 'Marinho', cor: '#0F2351' },
  { id: 'azul', nome: 'Azul', cor: '#2B3DBC' },
  { id: 'laranja', nome: 'Laranja', cor: '#F46414' },
  { id: 'branco', nome: 'Branco', cor: '#FFFFFF' },
];

const el = {
  nome: $('#arteNome'),
  titulo: $('#arteTitulo'),
  faixa: $('#arteFaixa'),
  arquivos: $('#arteArquivos'),
  soltar: $('#arteSoltar'),
  lista: $('#arteLista'),
  formato: $('#arteFormato'),
  ajuste: $('#arteAjuste'),
  fundos: $('#arteFundos'),
  campoLegenda: $('#arteCampoLegenda'),
  legenda: $('#arteLegenda'),
  dicaLegenda: $('#arteDicaLegenda'),
  legendaConta: $('#arteLegendaConta'),
  descricaoIA: $('#arteDescricaoIA'),
  gerarLegenda: $('#arteGerarLegenda'),
  descricaoImagemIA: $('#arteDescricaoImagem'),
  gerarImagemIA: $('#arteGerarImagem'),
  restantesIA: $('#arteRestantes'),
  chatMensagens: $('#arteChatMensagens'),
  chatForm: $('#arteChatForm'),
  chatEntrada: $('#arteChatEntrada'),
  tela: $('#arteTela'),
  post: $('#artePost'),
  pontos: $('#artePontos'),
  contagem: $('#arteContagem'),
};

let estado = novoEstado();
let painel = null;
let iniciado = false;
let proximoId = 1;

function novoEstado() {
  return { imagens: [], atual: 0, formato: 'feed', ajuste: 'preencher', fundo: 'auto' };
}

// ---------- Imagens ----------

async function lerArquivo(arquivo) {
  if (!/^image\/(jpeg|png|webp)$/.test(arquivo.type)) throw new Error(`“${arquivo.name}” não é JPG, PNG nem WebP.`);
  if (arquivo.size > LIMITE_ARQUIVO) throw new Error(`“${arquivo.name}” passa de 25 MB. Exporte uma versão menor.`);
  const bitmap = await createImageBitmap(arquivo);
  return { id: proximoId++, nome: arquivo.name, bitmap, miniatura: URL.createObjectURL(arquivo), corBorda: corDaBorda(bitmap) };
}

async function adicionarArquivos(arquivos) {
  const lista = [...arquivos];
  const espaco = LIMITE_IMAGENS - estado.imagens.length;
  if (lista.length > espaco) notificar(`Cabem até ${LIMITE_IMAGENS} imagens por post. Entraram as primeiras ${Math.max(espaco, 0)}.`, 'erro');
  for (const arquivo of lista.slice(0, Math.max(espaco, 0))) {
    try {
      estado.imagens.push(await lerArquivo(arquivo));
    } catch (e) {
      notificar(e.message, 'erro');
    }
  }
  if (!el.nome.value.trim() && estado.imagens.length) {
    el.nome.value = estado.imagens[0].nome.replace(/\.[a-z]+$/i, '').replace(/[-_]+/g, ' ').slice(0, 80);
  }
  estado.atual = Math.min(estado.atual, estado.imagens.length - 1);
  atualizar();
}

// Cor média das bordas: fundo que continua a arte quando ela é mostrada inteira.
function corDaBorda(bitmap) {
  const tela = new OffscreenCanvas(40, 40);
  const ctx = tela.getContext('2d');
  ctx.drawImage(bitmap, 0, 0, 40, 40);
  const { data } = ctx.getImageData(0, 0, 40, 40);
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      if (x > 1 && x < 38 && y > 1 && y < 38) continue;
      const i = (y * 40 + x) * 4;
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
      n += 1;
    }
  }
  const hex = (v) => Math.round(v / n).toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

function corDeFundo(imagem) {
  const fundo = FUNDOS.find((f) => f.id === estado.fundo);
  return fundo && fundo.cor ? fundo.cor : imagem.corBorda;
}

// Desenha a arte no tamanho do formato: preenchendo (corta sobras) ou inteira (completa com cor).
function desenharArte(tela, imagem, escala = 1) {
  const largura = 1080;
  const altura = FORMATOS[estado.formato].altura;
  tela.width = Math.round(largura * escala);
  tela.height = Math.round(altura * escala);
  const ctx = tela.getContext('2d');
  ctx.setTransform(escala, 0, 0, escala, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  const { bitmap } = imagem;
  const cobrir = estado.ajuste === 'preencher';
  const proporcao = cobrir ? Math.max(largura / bitmap.width, altura / bitmap.height) : Math.min(largura / bitmap.width, altura / bitmap.height);
  const w = bitmap.width * proporcao;
  const h = bitmap.height * proporcao;
  if (!cobrir) {
    ctx.fillStyle = corDeFundo(imagem);
    ctx.fillRect(0, 0, largura, altura);
  }
  ctx.drawImage(bitmap, (largura - w) / 2, (altura - h) / 2, w, h);
}

async function paraJpeg(imagem) {
  const tela = document.createElement('canvas');
  desenharArte(tela, imagem);
  for (const qualidade of [0.92, 0.85, 0.75]) {
    const blob = await new Promise((resolve) => tela.toBlob(resolve, 'image/jpeg', qualidade));
    if (blob && blob.size <= LIMITE_JPEG) return blob;
  }
  throw new Error(`“${imagem.nome}” ficou pesada demais mesmo comprimida. Exporte uma versão menor.`);
}

// ---------- IA (legenda e, opcionalmente, a própria arte) ----------

async function gerarLegendaComIA() {
  const descricao = el.descricaoIA.value.trim();
  if (!descricao) {
    notificar('Descreva em poucas palavras o que a arte anuncia.', 'erro');
    el.descricaoIA.focus();
    return;
  }
  const botao = el.gerarLegenda;
  const textoOriginal = botao.textContent;
  botao.disabled = true;
  botao.textContent = 'Gerando…';
  try {
    const { legenda } = await api('/api/legenda-ia', { metodo: 'POST', corpo: { descricao } });
    const hashtags = (app.equipe.contatos?.hashtags || '').trim();
    el.legenda.value = hashtags ? `${legenda}\n\n${hashtags}` : legenda;
    el.legenda.dispatchEvent(new Event('input'));
    notificar('Rascunho gerado. Revise antes de publicar.', 'ok');
  } catch (e) {
    notificar(e.message, 'erro');
  } finally {
    botao.disabled = false;
    botao.textContent = textoOriginal;
  }
}

// A imagem volta em base64; tratamos como se fosse um arquivo escolhido, para passar pelo
// mesmo ajuste de formato e cor de fundo de qualquer outra arte.
// A arte que a IA desenhou no chat, com o botão para usar neste post.
function arteDoChat(bloco) {
  const figura = document.createElement('figure');
  figura.className = 'ia-arte';
  const img = document.createElement('img');
  img.src = bloco.url;
  img.alt = bloco.descricao || 'Arte criada pela IA';
  img.loading = 'lazy';
  const usar = document.createElement('button');
  usar.type = 'button';
  usar.className = 'botao botao-secundario';
  usar.textContent = 'Usar esta arte';
  usar.addEventListener('click', async () => {
    usar.disabled = true;
    try {
      const blob = await fetch(bloco.url).then((r) => r.blob());
      await adicionarArquivos([new File([blob], `arte-ia-${Date.now()}.png`, { type: blob.type || 'image/png' })]);
      notificar('Arte adicionada ao post.', 'ok');
    } catch {
      notificar('Não deu para usar essa arte agora. Baixe e envie pelo botão de enviar arte.', 'erro');
    } finally {
      usar.disabled = false;
    }
  });
  figura.append(img, usar);
  return figura;
}

// Quanto ainda dá para gerar neste mês, do lado do botão: a pessoa vê quando está acabando.
function mostrarRestantesIA() {
  const restante = restantesDeArte(app.servidor);
  el.restantesIA.hidden = !restante;
  if (!restante) return;
  el.restantesIA.textContent = restante.texto;
  el.restantesIA.dataset.nivel = restante.nivel;
  el.gerarImagemIA.disabled = restante.nivel === 'zero';
}

async function gerarArteComIA() {
  const campo = el.descricaoImagemIA;
  const descricao = campo.value.trim();
  if (!descricao) {
    notificar('Descreva em poucas palavras a arte que você quer.', 'erro');
    campo.focus();
    return;
  }
  const botao = el.gerarImagemIA;
  const textoOriginal = botao.textContent;
  botao.disabled = true;
  botao.textContent = 'Gerando…';
  try {
    const { imagem, uso } = await api('/api/imagem-ia', { metodo: 'POST', corpo: { descricao, formato: estado.formato } });
    if (uso) {
      app.servidor.imagemIaUsoMensal = uso.mes;
      app.servidor.imagemIaLimiteMensal = uso.limite;
      mostrarRestantesIA();
    }
    // Sem fetch('data:…'): o Content-Security-Policy de produção (connect-src) bloqueia esse endereço.
    const [cabecalho, base64] = imagem.split(',');
    const tipo = cabecalho.slice(5, cabecalho.indexOf(';')) || 'image/png';
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const arquivo = new File([bytes], `arte-ia-${Date.now()}.${tipo.split('/')[1] || 'png'}`, { type: tipo });
    await adicionarArquivos([arquivo]);
    campo.value = '';
    notificar('Arte gerada. Ajuste o formato e a cor de fundo como preferir.', 'ok');
  } catch (e) {
    notificar(e.message, 'erro');
  } finally {
    botao.disabled = false;
    botao.textContent = textoOriginal;
  }
}

// ---------- Chat com a IA ----------

let historicoChat = [];

function acrescentarMensagemChat(role, texto) {
  const li = document.createElement('li');
  li.className = 'chat-ia-mensagem';
  li.dataset.de = role;
  if (Array.isArray(texto)) {
    // Resposta com arte: o texto da IA e, abaixo, a imagem que ela desenhou (com botão para usar).
    for (const bloco of texto) {
      if (bloco.type === 'text') li.append(textoDaIA(bloco.text));
      else if (bloco.type === 'arte') li.append(arteDoChat(bloco));
    }
  } else if (role === 'assistant') {
    li.append(textoDaIA(texto));
  } else {
    li.textContent = texto;
  }
  el.chatMensagens.append(li);
  el.chatMensagens.scrollTop = el.chatMensagens.scrollHeight;
}

// A caixa cresce junto com o texto (até o limite do CSS) e o botão só acorda quando há o que enviar.
function ajustarChatEntrada() {
  el.chatEntrada.style.height = 'auto';
  el.chatEntrada.style.height = `${el.chatEntrada.scrollHeight}px`;
  $('.chat-ia-enviar', el.chatForm).disabled = !el.chatEntrada.value.trim();
}

async function enviarMensagemChat() {
  const texto = el.chatEntrada.value.trim();
  if (!texto) return;
  el.chatEntrada.value = '';
  ajustarChatEntrada();
  acrescentarMensagemChat('user', texto);
  historicoChat.push({ role: 'user', content: texto });
  const botao = $('.chat-ia-enviar', el.chatForm);
  botao.disabled = true;
  try {
    const { resposta, arte, uso } = await api('/api/chat-ia', { metodo: 'POST', corpo: { mensagens: historicoChat } });
    const conteudo = arte ? [{ type: 'text', text: resposta }, arte] : resposta;
    historicoChat.push({ role: 'assistant', content: conteudo });
    acrescentarMensagemChat('assistant', conteudo);
    if (uso) {
      app.servidor.imagemIaUsoMensal = uso.mes;
      app.servidor.imagemIaLimiteMensal = uso.limite;
      mostrarRestantesIA();
    }
  } catch (e) {
    notificar(e.message, 'erro');
    historicoChat.pop();
  } finally {
    ajustarChatEntrada();
    el.chatEntrada.focus();
  }
}

// ---------- Tela ----------

function montarControles() {
  el.formato.innerHTML = Object.entries(FORMATOS)
    .map(
      ([chave, formato]) => `
      <label class="segmento">
        <input type="radio" name="arte-formato" value="${chave}" class="visualmente-oculto">
        <span class="segmento-forma segmento-forma-${chave}" aria-hidden="true"></span>
        <span class="segmento-texto">${formato.nome}<small>${formato.proporcao}</small></span>
      </label>`,
    )
    .join('');
  el.ajuste.innerHTML = `
    <label class="segmento"><input type="radio" name="arte-ajuste" value="preencher" class="visualmente-oculto"><span class="segmento-texto">Preencher e cortar</span></label>
    <label class="segmento"><input type="radio" name="arte-ajuste" value="inteira" class="visualmente-oculto"><span class="segmento-texto">Mostrar inteira</span></label>`;
  el.fundos.innerHTML = `<span class="rotulo">Cor de fundo</span><div class="arte-fundos-lista">${FUNDOS.map(
    (fundo) => `
      <label class="amostra-cor" title="${fundo.nome}">
        <input type="radio" name="arte-fundo" value="${fundo.id}" class="visualmente-oculto">
        <span class="amostra-cor-bolinha" ${fundo.cor ? `style="background:${fundo.cor}"` : 'data-auto'}></span>
        <span class="amostra-cor-nome">${fundo.nome}</span>
      </label>`,
  ).join('')}</div>`;
}

function desenharLista() {
  el.lista.innerHTML = estado.imagens
    .map(
      (imagem, i) => `
      <li class="arte-item" data-atual="${i === estado.atual}">
        <button type="button" class="arte-item-ver" data-ver="${i}" aria-label="Ver imagem ${i + 1}">
          <img src="${imagem.miniatura}" alt="">
          <span class="arte-item-numero">${i + 1}</span>
        </button>
        <div class="arte-item-acoes">
          <button type="button" class="arte-item-botao" data-mover="${i}" data-direcao="-1" aria-label="Mover imagem ${i + 1} para antes" ${i === 0 ? 'disabled' : ''}>${icone('anterior')}</button>
          <button type="button" class="arte-item-botao" data-mover="${i}" data-direcao="1" aria-label="Mover imagem ${i + 1} para depois" ${i === estado.imagens.length - 1 ? 'disabled' : ''}>${icone('proximo')}</button>
          <button type="button" class="arte-item-botao" data-remover="${i}" aria-label="Remover imagem ${i + 1}">${icone('lixeira')}</button>
        </div>
      </li>`,
    )
    .join('');
}

function desenharPrevia() {
  const imagem = estado.imagens[estado.atual];
  el.post.dataset.formato = estado.formato;
  if (!imagem) {
    const ctx = el.tela.getContext('2d');
    el.tela.width = 1080;
    el.tela.height = FORMATOS[estado.formato].altura;
    ctx.fillStyle = '#E7EAF2';
    ctx.fillRect(0, 0, el.tela.width, el.tela.height);
    ctx.fillStyle = '#8A93AA';
    ctx.font = '600 44px "Manrope", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('A arte aparece aqui', 540, el.tela.height / 2);
    return;
  }
  desenharArte(el.tela, imagem);
}

function atualizar() {
  const stories = estado.formato === 'stories';
  $(`input[name="arte-formato"][value="${estado.formato}"]`, el.formato).checked = true;
  $(`input[name="arte-ajuste"][value="${estado.ajuste}"]`, el.ajuste).checked = true;
  $(`input[name="arte-fundo"][value="${estado.fundo}"]`, el.fundos).checked = true;
  el.fundos.hidden = estado.ajuste !== 'inteira';
  el.campoLegenda.hidden = stories;
  el.legendaConta.textContent = `${el.legenda.value.length}/${LIMITE_LEGENDA}`;
  el.soltar.hidden = estado.imagens.length >= LIMITE_IMAGENS;
  const n = estado.imagens.length;
  el.contagem.textContent = n > 1 ? (stories ? `${estado.atual + 1} de ${n} Stories` : `${estado.atual + 1} de ${n} · carrossel`) : 'Prévia';
  el.pontos.hidden = n < 2;
  el.pontos.innerHTML = estado.imagens
    .map((_, i) => `<button type="button" class="arte-ponto" data-ver="${i}" aria-label="Ver imagem ${i + 1}" aria-current="${i === estado.atual}"></button>`)
    .join('');
  $$('[data-perfil-instagram]').forEach((nome) => {
    nome.textContent = (app.equipe.contatos?.instagram || '').replace(/^@/, '') || 'seu perfil';
  });
  desenharLista();
  desenharPrevia();
  if (painel) painel.atualizar();
}

function novaArte() {
  estado.imagens.forEach((imagem) => URL.revokeObjectURL(imagem.miniatura));
  estado = novoEstado();
  el.nome.value = '';
  el.legenda.value = '';
  el.titulo.textContent = 'Subir arte';
  el.faixa.hidden = true;
  historicoChat = [];
  el.chatMensagens.replaceChildren();
  el.chatEntrada.value = '';
  ajustarChatEntrada();
  if (painel) painel.novo();
  if (location.hash !== '#artes') history.replaceState(null, '', '#artes');
  atualizar();
}

// Reabre uma arte salva: baixa as imagens já ajustadas do Storage.
async function abrirPost(id) {
  const { data: post, error } = await sb().from('posts').select('*').eq('id', id).maybeSingle();
  if (error || !post) {
    notificar(error ? traduzirErro(error) : 'Post não encontrado. Ele pode ter sido excluído.', 'erro');
    return;
  }
  if (post.origem !== 'arte') {
    location.hash = `#criar/${id}`;
    return;
  }
  novaArte();
  history.replaceState(null, '', `#artes/${id}`);
  estado.formato = post.formato;
  estado.ajuste = 'preencher';
  for (const caminho of post.imagens) {
    try {
      const blob = await fetch(urlImagem(caminho)).then((r) => r.blob());
      estado.imagens.push(await lerArquivo(new File([blob], caminho.split('/').pop(), { type: 'image/jpeg' })));
    } catch {
      notificar('Uma das imagens não carregou. Envie de novo se precisar.', 'erro');
    }
  }
  el.nome.value = post.titulo;
  el.legenda.value = post.legenda || '';
  el.titulo.textContent = 'Editar arte';
  painel.carregar(post);
  const avisos = [];
  if (post.status === 'reprovado' && post.motivo) avisos.push(`Pediram ajustes: “${post.motivo}”. Ajuste e envie de novo.`);
  if (!['rascunho', 'reprovado'].includes(post.status)) avisos.push('Este post já foi enviado. Salvar agora cria uma cópia; para mudar o original, cancele o envio na Agenda.');
  el.faixa.textContent = avisos.join(' ');
  el.faixa.hidden = !avisos.length;
  atualizar();
}

export function iniciarArtes() {
  if (iniciado) return;
  iniciado = true;
  montarControles();

  el.arquivos.addEventListener('change', async () => {
    await adicionarArquivos(el.arquivos.files);
    el.arquivos.value = '';
  });
  ['dragenter', 'dragover'].forEach((tipo) =>
    el.soltar.addEventListener(tipo, (evento) => {
      evento.preventDefault();
      el.soltar.dataset.arrastando = 'true';
    }),
  );
  ['dragleave', 'drop'].forEach((tipo) =>
    el.soltar.addEventListener(tipo, () => {
      el.soltar.dataset.arrastando = 'false';
    }),
  );
  el.soltar.addEventListener('drop', (evento) => {
    evento.preventDefault();
    adicionarArquivos(evento.dataTransfer.files);
  });

  const lidarComCliqueNaLista = (evento) => {
    const ver = evento.target.closest('[data-ver]');
    const mover = evento.target.closest('[data-mover]');
    const remover = evento.target.closest('[data-remover]');
    if (ver) estado.atual = Number(ver.dataset.ver);
    if (mover) {
      const i = Number(mover.dataset.mover);
      const j = i + Number(mover.dataset.direcao);
      [estado.imagens[i], estado.imagens[j]] = [estado.imagens[j], estado.imagens[i]];
      estado.atual = j;
    }
    if (remover) {
      const [removida] = estado.imagens.splice(Number(remover.dataset.remover), 1);
      URL.revokeObjectURL(removida.miniatura);
      estado.atual = Math.max(0, Math.min(estado.atual, estado.imagens.length - 1));
    }
    if (ver || mover || remover) atualizar();
  };
  el.lista.addEventListener('click', lidarComCliqueNaLista);
  el.pontos.addEventListener('click', lidarComCliqueNaLista);

  $('#formArte').addEventListener('change', (evento) => {
    const alvo = evento.target;
    if (alvo.name === 'arte-formato') estado.formato = alvo.value;
    else if (alvo.name === 'arte-ajuste') estado.ajuste = alvo.value;
    else if (alvo.name === 'arte-fundo') estado.fundo = alvo.value;
    else return;
    atualizar();
  });
  el.legenda.addEventListener('input', () => {
    el.legendaConta.textContent = `${el.legenda.value.length}/${LIMITE_LEGENDA}`;
  });
  el.gerarLegenda.addEventListener('click', gerarLegendaComIA);
  el.gerarImagemIA.addEventListener('click', gerarArteComIA);
  $('.chat-ia-enviar', el.chatForm).addEventListener('click', enviarMensagemChat);
  el.chatEntrada.addEventListener('input', ajustarChatEntrada);
  el.chatEntrada.addEventListener('keydown', (evento) => {
    if (evento.key === 'Enter' && !evento.shiftKey) {
      evento.preventDefault();
      enviarMensagemChat();
    }
  });
  $('#arteLimpar').addEventListener('click', novaArte);

  painel = criarPainelPublicacao($('#publicacaoArte'), {
    origem: 'arte',
    formato: () => estado.formato,
    validar() {
      if (!estado.imagens.length) return 'Envie pelo menos uma imagem.';
      if (!el.nome.value.trim()) return 'Dê um nome ao post, para a equipe achar na agenda.';
      return '';
    },
    campos: () => ({
      titulo: el.nome.value.trim(),
      assunto: null,
      tipo: null,
      formato: estado.formato,
      legenda: estado.formato === 'stories' ? '' : el.legenda.value.trim(),
      dados: { arte: { ajuste: estado.ajuste, fundo: estado.fundo, arquivos: estado.imagens.map((i) => i.nome) } },
    }),
    imagens: () => Promise.all(estado.imagens.map(paraJpeg)),
    checagem: () => 'As imagens estão na ordem certa e nada importante foi cortado.',
    baixar: null,
    aoConcluir: () => novaArte(),
  });

  eventos.addEventListener('configuracoes', atualizar);
  eventos.addEventListener('servidor', mostrarRestantesIA);
  mostrarRestantesIA();
  atualizar();
}

export async function entrarArtes(parametro) {
  iniciarArtes();
  if (parametro) await abrirPost(parametro);
  else atualizar();
}

