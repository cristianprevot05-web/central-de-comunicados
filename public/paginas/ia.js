// Página "Assistente IA": um chat dedicado, de página inteira, para tirar dúvidas, pedir ideias
// de post ou ajuda com legenda — além do chat curto que já existe dentro de "Subir arte". Dá para
// anexar uma imagem (a Claude entende o que tem nela) e cada conversa fica salva, com histórico.
import { $, confirmar, escapar, estadoVazio, haQuanto, icone, movimentoReduzido, notificar, restantesDeArte, textoDaIA } from '../nucleo/ui.js';
import { api, app, ehAdmin, eventos } from '../nucleo/sessao.js';

const raiz = $('#paginaIA');
const dialogoHistorico = $('#dialogoHistoricoIA');
let montado = false;
let historico = []; // { role: 'user' | 'assistant', content: string | Array<bloco> } — igual ao formato da Claude
let conversaId = null;
let anexoPendente = null; // { base64, mimeType, url } — uma imagem por vez, esperando ser enviada
let carregando = false;

const SUGESTOES = [
  'Sugira 3 ideias de post para esta semana',
  'Qual formato usar: Feed, Stories ou quadrado?',
  'Dê uma dica para melhorar minha legenda',
  'Como funciona o agendamento de posts?',
];

// ---------- Anexar imagem ----------

// Reduz e recomprime no navegador antes de mandar: menos dado para trafegar e para a IA processar.
async function comprimirImagem(arquivo, maxDimensao = 1280, qualidade = 0.85) {
  const bitmap = await createImageBitmap(arquivo);
  const escala = Math.min(1, maxDimensao / Math.max(bitmap.width, bitmap.height));
  const largura = Math.round(bitmap.width * escala);
  const altura = Math.round(bitmap.height * escala);
  const tela = document.createElement('canvas');
  tela.width = largura;
  tela.height = altura;
  tela.getContext('2d').drawImage(bitmap, 0, 0, largura, altura);
  bitmap.close?.();
  const blob = await new Promise((resolve) => tela.toBlob(resolve, 'image/jpeg', qualidade));
  const base64 = await new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(String(leitor.result).split(',')[1]);
    leitor.onerror = () => reject(new Error('Não deu para ler essa imagem.'));
    leitor.readAsDataURL(blob);
  });
  return { base64, mimeType: 'image/jpeg', url: URL.createObjectURL(blob) };
}

function renderizarAnexoPrevia() {
  const caixa = $('#iaAnexoPrevia', raiz);
  if (!caixa) return;
  caixa.replaceChildren();
  caixa.hidden = !anexoPendente;
  if (!anexoPendente) return;
  const chip = document.createElement('div');
  chip.className = 'ia-anexo-chip';
  const img = document.createElement('img');
  img.src = anexoPendente.url;
  img.alt = 'Prévia da imagem anexada';
  const remover = document.createElement('button');
  remover.type = 'button';
  remover.className = 'ia-anexo-remover';
  remover.setAttribute('aria-label', 'Remover imagem anexada');
  remover.innerHTML = icone('fechar');
  chip.append(img, remover);
  caixa.append(chip);
}

function removerAnexo() {
  if (anexoPendente?.url) URL.revokeObjectURL(anexoPendente.url);
  anexoPendente = null;
  renderizarAnexoPrevia();
  ajustarEntrada();
}

async function anexarImagem(arquivo) {
  if (!arquivo.type.startsWith('image/')) {
    notificar('Só dá para anexar imagens.', 'erro');
    return;
  }
  try {
    const comprimida = await comprimirImagem(arquivo);
    if (anexoPendente?.url) URL.revokeObjectURL(anexoPendente.url);
    anexoPendente = comprimida;
    renderizarAnexoPrevia();
    ajustarEntrada();
  } catch {
    notificar('Não deu para usar essa imagem. Tente outra.', 'erro');
  }
}

// ---------- Mensagens ----------

function criarMensagemEl(role, content) {
  const div = document.createElement('div');
  div.className = 'ia-mensagem';
  div.dataset.de = role;
  if (typeof content === 'string') {
    // O que a pessoa escreve vai como está; o que a IA responde vira negrito, listas e parágrafos.
    if (role === 'assistant') div.append(textoDaIA(content));
    else div.textContent = content;
    return div;
  }
  (content || []).forEach((bloco) => {
    if (bloco.type === 'arte') {
      // Arte que a IA desenhou: fica guardada por um endereço, e dá para baixar.
      const figura = document.createElement('figure');
      figura.className = 'ia-arte';
      const img = document.createElement('img');
      img.src = bloco.url;
      img.alt = bloco.descricao || 'Arte criada pela IA';
      img.loading = 'lazy';
      const baixar = document.createElement('a');
      baixar.className = 'link';
      baixar.href = bloco.url;
      baixar.download = 'arte-ia.png';
      baixar.target = '_blank';
      baixar.rel = 'noopener';
      baixar.textContent = 'Baixar a arte';
      figura.append(img, baixar);
      div.append(figura);
    } else if (bloco.type === 'image') {
      const img = document.createElement('img');
      img.className = 'ia-mensagem-imagem';
      img.src = `data:${bloco.source.media_type};base64,${bloco.source.data}`;
      img.alt = 'Imagem enviada';
      div.append(img);
    } else if (bloco.type === 'text' && bloco.text) {
      const p = document.createElement('p');
      p.className = 'ia-mensagem-texto';
      p.textContent = bloco.text;
      div.append(p);
    }
  });
  return div;
}

function criarIndicadorDigitando() {
  const div = document.createElement('div');
  div.className = 'ia-mensagem';
  div.dataset.de = 'assistant';
  div.dataset.carregando = '';
  div.setAttribute('aria-label', 'A IA está digitando');
  div.innerHTML = '<span class="ia-ponto"></span><span class="ia-ponto"></span><span class="ia-ponto"></span>';
  return div;
}

function criarBoasVindas() {
  const div = document.createElement('div');
  div.className = 'ia-boasvindas';
  div.innerHTML = `
    <span class="ia-boasvindas-icone">${icone('ia')}</span>
    <h2>Como posso ajudar?</h2>
    <p>Pergunte sobre legendas, formatos de post, ideias de conteúdo ou como usar a Central. Também dá para anexar uma imagem.</p>
    <div class="ia-sugestoes">${SUGESTOES.map((s) => `<button type="button" class="ia-sugestao" data-sugestao="${s}">${s}</button>`).join('')}</div>`;
  return div;
}

function mostrarRestantes() {
  const aviso = $('#iaRestantes', raiz);
  if (!aviso) return;
  const restante = restantesDeArte(app.servidor);
  aviso.hidden = !restante;
  if (!restante) return;
  aviso.textContent = restante.texto;
  aviso.dataset.nivel = restante.nivel;
}

function rolarParaFinal() {
  const area = $('.ia-entrada-area', raiz);
  area?.scrollIntoView({ block: 'end', behavior: movimentoReduzido.matches ? 'auto' : 'smooth' });
}

function renderizarHistorico() {
  const lista = $('#iaMensagens', raiz);
  if (!lista) return;
  lista.replaceChildren();
  if (!historico.length) {
    lista.append(criarBoasVindas());
    return;
  }
  historico.forEach((m) => lista.append(criarMensagemEl(m.role, m.content)));
  rolarParaFinal();
}

// ---------- Campo e envio ----------

function ajustarEntrada() {
  const entrada = $('#iaEntrada', raiz);
  const botao = $('#iaEnviar', raiz);
  if (!entrada || !botao) return;
  entrada.style.height = 'auto';
  entrada.style.height = `${entrada.scrollHeight}px`;
  botao.disabled = carregando || (!entrada.value.trim() && !anexoPendente);
}

async function enviarTexto(bruto) {
  const texto = bruto.trim();
  if ((!texto && !anexoPendente) || carregando) return;
  const lista = $('#iaMensagens', raiz);
  const entrada = $('#iaEntrada', raiz);
  if (!historico.length) lista.replaceChildren();

  const anexo = anexoPendente;
  removerAnexo();
  if (entrada) {
    entrada.value = '';
    ajustarEntrada();
  }

  const conteudo = anexo
    ? [...(texto ? [{ type: 'text', text: texto }] : []), { type: 'image', source: { type: 'base64', media_type: anexo.mimeType, data: anexo.base64 } }]
    : texto;

  lista.append(criarMensagemEl('user', conteudo));
  historico.push({ role: 'user', content: conteudo });
  atualizarCabecalho();
  carregando = true;
  ajustarEntrada();
  const indicador = criarIndicadorDigitando();
  lista.append(indicador);
  rolarParaFinal();
  try {
    const { resposta, arte, conversaId: novoId, uso } = await api('/api/chat-ia', { metodo: 'POST', corpo: { mensagens: historico, conversaId } });
    conversaId = novoId;
    const conteudo = arte ? [{ type: 'text', text: resposta }, arte] : resposta;
    historico.push({ role: 'assistant', content: conteudo });
    indicador.replaceWith(criarMensagemEl('assistant', conteudo));
    if (uso) {
      app.servidor.imagemIaUsoMensal = uso.mes;
      app.servidor.imagemIaLimiteMensal = uso.limite;
      mostrarRestantes();
    }
  } catch (e) {
    indicador.remove();
    notificar(e.message, 'erro');
    historico.pop();
  } finally {
    carregando = false;
    ajustarEntrada();
    entrada?.focus();
    rolarParaFinal();
  }
}

// A primeira mensagem muda o cabeçalho (aparece "Nova conversa") sem precisar redesenhar a
// página toda, o que perderia o que já foi digitado ou a rolagem da conversa.
function atualizarCabecalho() {
  const acoes = $('.pagina-acoes', raiz);
  if (!acoes) return;
  let botao = $('[data-ia-nova]', acoes);
  if (historico.length && !botao) {
    botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'botao botao-fantasma';
    botao.dataset.iaNova = '';
    botao.textContent = 'Nova conversa';
    acoes.append(botao);
  } else if (!historico.length && botao) {
    botao.remove();
  }
}

function novaConversa() {
  historico = [];
  conversaId = null;
  removerAnexo();
  desenhar();
}

// ---------- Histórico de conversas ----------

function cabecalhoHistoricoHtml() {
  return `
    <header class="detalhe-cabeca">
      <h2 id="historicoIATitulo">Conversas anteriores</h2>
      <button type="button" class="botao-icone-simples" data-historico-fechar aria-label="Fechar">${icone('fechar')}</button>
    </header>`;
}

function itemHistoricoHtml(conversa) {
  return `
    <li class="historico-ia-item">
      <button type="button" class="historico-ia-abrir" data-abrir="${conversa.id}">
        <span class="historico-ia-titulo">${escapar(conversa.titulo)}</span>
        <span class="historico-ia-data">${haQuanto(conversa.atualizado_em)}</span>
      </button>
      <button type="button" class="botao-icone-simples" data-apagar="${conversa.id}" aria-label="Apagar conversa">${icone('lixeira')}</button>
    </li>`;
}

async function abrirHistorico() {
  const conteudo = $('#historicoIAConteudo');
  conteudo.innerHTML = `${cabecalhoHistoricoHtml()}<p class="dica">Carregando…</p>`;
  dialogoHistorico.showModal();
  try {
    const { conversas } = await api('/api/conversas-ia');
    conteudo.innerHTML = `${cabecalhoHistoricoHtml()}${
      conversas.length ? `<ul class="historico-ia-lista">${conversas.map(itemHistoricoHtml).join('')}</ul>` : '<p class="dica">Nenhuma conversa salva ainda.</p>'
    }`;
  } catch (e) {
    conteudo.innerHTML = `${cabecalhoHistoricoHtml()}<p class="dica">${escapar(e.message)}</p>`;
  }
}

async function abrirConversa(id) {
  try {
    const conversa = await api('/api/conversas-ia', { metodo: 'POST', corpo: { acao: 'abrir', id } });
    dialogoHistorico.close();
    historico = conversa.mensagens || [];
    conversaId = conversa.id;
    removerAnexo();
    desenhar();
  } catch (e) {
    notificar(e.message, 'erro');
  }
}

async function apagarConversa(id) {
  const ok = await confirmar({ titulo: 'Apagar esta conversa?', texto: 'Não dá para desfazer.', acao: 'Apagar', perigo: true });
  if (!ok) return;
  try {
    await api('/api/conversas-ia', { metodo: 'POST', corpo: { acao: 'apagar', id } });
    if (id === conversaId) novaConversa();
    await abrirHistorico();
  } catch (e) {
    notificar(e.message, 'erro');
  }
}

// ---------- Tela ----------

function corpoChat() {
  return `
    <div class="ia-corpo">
      <div class="ia-mensagens" id="iaMensagens" role="log" aria-live="polite" aria-label="Conversa com a IA"></div>
      <div class="ia-entrada-area">
        <p class="ia-restantes" id="iaRestantes" hidden></p>
        <div class="ia-anexo-previa" id="iaAnexoPrevia" hidden></div>
        <div class="chat-ia-form ia-form-com-anexo">
          <button type="button" class="ia-anexar" id="iaAnexar" aria-label="Anexar imagem" title="Anexar imagem">${icone('anexar')}</button>
          <textarea id="iaEntrada" rows="1" placeholder="Pergunte algo para a IA…" aria-label="Sua mensagem"></textarea>
          <button type="button" class="chat-ia-enviar" id="iaEnviar" aria-label="Enviar mensagem" disabled>${icone('enviarChat')}</button>
          <input type="file" id="iaArquivo" accept="image/*" hidden>
        </div>
      </div>
    </div>`;
}

function desenhar() {
  const status = app.servidor;
  raiz.innerHTML = `
    <header class="pagina-cabeca">
      <div>
        <h1>Assistente IA</h1>
        <p class="pagina-sub">Tire dúvidas, peça ideias de post ou ajuda com a legenda.</p>
      </div>
      <div class="pagina-acoes">
        <button type="button" class="botao botao-secundario" data-ia-historico>${icone('historico')}Histórico</button>
        ${historico.length ? '<button type="button" class="botao botao-fantasma" data-ia-nova>Nova conversa</button>' : ''}
      </div>
    </header>
    ${
      !status
        ? '<p class="dica">Verificando…</p>'
        : !status.ia
          ? estadoVazio({
              iconeDaMarca: 'conversa',
              titulo: 'Assistente de IA desligado',
              texto: 'Quem cuida do servidor pode ligar isso em Configurações, definindo a chave GEMINI_API_KEY.',
              acaoHtml: ehAdmin() ? '<a class="botao botao-secundario" href="#configuracoes">Abrir configurações</a>' : '',
            })
          : corpoChat()
    }`;
  if (status?.ia) {
    renderizarHistorico();
    renderizarAnexoPrevia();
    ajustarEntrada();
    mostrarRestantes();
  }
}

function ligarEventos() {
  raiz.addEventListener('input', (evento) => {
    if (evento.target.id === 'iaEntrada') ajustarEntrada();
  });
  raiz.addEventListener('keydown', (evento) => {
    if (evento.target.id === 'iaEntrada' && evento.key === 'Enter' && !evento.shiftKey) {
      evento.preventDefault();
      enviarTexto(evento.target.value);
    }
  });
  raiz.addEventListener('paste', (evento) => {
    if (evento.target.id !== 'iaEntrada') return;
    const item = [...(evento.clipboardData?.items || [])].find((i) => i.type.startsWith('image/'));
    if (!item) return;
    evento.preventDefault();
    const arquivo = item.getAsFile();
    if (arquivo) anexarImagem(arquivo);
  });
  raiz.addEventListener('change', (evento) => {
    if (evento.target.id !== 'iaArquivo') return;
    const arquivo = evento.target.files?.[0];
    evento.target.value = '';
    if (arquivo) anexarImagem(arquivo);
  });
  raiz.addEventListener('click', (evento) => {
    if (evento.target.closest('#iaEnviar')) {
      enviarTexto($('#iaEntrada', raiz)?.value || '');
      return;
    }
    if (evento.target.closest('#iaAnexar')) {
      $('#iaArquivo', raiz)?.click();
      return;
    }
    if (evento.target.closest('.ia-anexo-remover')) {
      removerAnexo();
      return;
    }
    if (evento.target.closest('[data-ia-nova]')) {
      novaConversa();
      return;
    }
    if (evento.target.closest('[data-ia-historico]')) {
      abrirHistorico();
      return;
    }
    const sugestao = evento.target.closest('[data-sugestao]');
    if (sugestao) enviarTexto(sugestao.dataset.sugestao);
  });
  dialogoHistorico.addEventListener('click', (evento) => {
    if (evento.target.closest('[data-historico-fechar]')) {
      dialogoHistorico.close();
      return;
    }
    const apagar = evento.target.closest('[data-apagar]');
    if (apagar) {
      apagarConversa(apagar.dataset.apagar);
      return;
    }
    const abrir = evento.target.closest('[data-abrir]');
    if (abrir) abrirConversa(abrir.dataset.abrir);
  });
  eventos.addEventListener('servidor', desenhar);
}

export async function entrarIA() {
  if (!montado) {
    montado = true;
    ligarEventos();
  }
  desenhar();
}
