// Página "Criar comunicado": editor com os modelos da marca, alternativas de visual,
// padrões da equipe (assistente) e o painel de publicação.
import {
  ASSUNTOS,
  DETALHES,
  EXEMPLOS,
  LEGENDAS,
  PADROES_RECOMENDADOS,
  TIPOS,
  TIPO_PADRAO,
  iconeSinal,
  tiposDoAssunto,
} from '../tipos.js';
import { FORMATOS, LAYOUTS, MODELOS, carregarFontes, carregarImagem, desenharComunicado, layoutDoTipo } from '../render.js';
import { $, $$, armazenamento, icone, movimentoReduzido, notificar } from '../nucleo/ui.js';
import { app, ehAdmin, eventos, salvarConfiguracaoEquipe, sb, traduzirErro } from '../nucleo/sessao.js';
import { criarPainelPublicacao } from '../nucleo/publicacao.js';
import { ENCERRA_COM } from '../nucleo/ocorrencias.js';

const LIMITE_LEGENDA = 2200;
const LIMITE_DESCRICAO = 600;
const ORDEM_ASSUNTOS = Object.keys(ASSUNTOS);
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const PERGUNTAS = {
  ocorrencia: 'Como devem ficar os comunicados de ocorrência?',
  streaming: 'E os avisos de TV e streaming?',
  aviso: 'E os avisos gerais?',
  promocao: 'Por último, as promoções.',
};

// Contatos e padrões são da equipe (Supabase), iguais em qualquer computador.
const contatos = () => app.equipe.contatos || {};

let modelos = {}; // as artes de fundo de cada layout (alerta, normalizado), já carregadas
let estado = migrarRascunho(armazenamento.ler('rascunho', null));
let painel = null;
let iniciado = false;

const el = {
  assuntos: $('#assuntos'),
  tipos: $('#tipos'),
  titulo: $('#titulo'),
  criarTitulo: $('#criarTitulo'),
  criarFaixa: $('#criarFaixa'),
  rotuloDescricao: $('#rotuloDescricao'),
  descricao: $('#descricao'),
  descricaoConta: $('#descricaoConta'),
  negrito: $('#negrito'),
  campoLista: $('#campoLista'),
  rotuloLista: $('#rotuloLista'),
  dicaLista: $('#dicaLista'),
  sugestoes: $('#sugestoes'),
  fichas: $('#fichas'),
  listaItens: $('#listaItens'),
  listaEntrada: $('#listaEntrada'),
  rotuloData: $('#rotuloData'),
  data: $('#data'),
  hora1: $('#hora1'),
  hora2: $('#hora2'),
  campoHora1: $('#campoHora1'),
  campoHora2: $('#campoHora2'),
  rotuloHora1: $('#rotuloHora1'),
  rotuloHora2: $('#rotuloHora2'),
  fechamento: $('#fechamento'),
  visual: $('#visual'),
  visualPadraoTexto: $('#visualPadraoTexto'),
  visualPadraoAcoes: $('#visualPadraoAcoes'),
  salvarPadrao: $('#salvarPadrao'),
  post: $('#post'),
  tela: $('#tela'),
  avisoCorte: $('#avisoCorte'),
  legenda: $('#legenda'),
  dicaLegenda: $('#dicaLegenda'),
  legendaConta: $('#legendaConta'),
  refazerLegenda: $('#refazerLegenda'),
  editor: $('#editor'),
  assistente: $('#assistente'),
};

// ---------- Estado ----------

function hojeISO() {
  const agora = new Date();
  const local = new Date(agora.getTime() - agora.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function copiarEstilo(estilo) {
  return { layout: estilo.layout, formato: estilo.formato, legenda: estilo.legenda, detalhes: { ...estilo.detalhes } };
}

// Padrão salvo antes de uma mudança de layouts pode apontar para um que não existe mais.
// O layout vem do tipo (problema → alerta, resolvido → normalizado); o resto vem do padrão da equipe.
function padraoDe(assunto, tipoId) {
  const padroes = app.equipe.padroes;
  const salvo = padroes && padroes.assuntos && padroes.assuntos[assunto];
  const estilo = copiarEstilo(salvo && LAYOUTS[salvo.layout] ? salvo : PADROES_RECOMENDADOS[assunto]);
  if (tipoId && TIPOS[tipoId]) estilo.layout = layoutDoTipo(TIPOS[tipoId]);
  return estilo;
}

function mesmoEstilo(a, b) {
  return (
    a.layout === b.layout &&
    a.formato === b.formato &&
    a.legenda === b.legenda &&
    Object.keys(DETALHES).every((chave) => Boolean(a.detalhes[chave]) === Boolean(b.detalhes[chave]))
  );
}

function assuntoDe(tipoId) {
  return TIPOS[tipoId].assunto;
}


function estadoInicial(tipoId) {
  const tipo = TIPOS[tipoId];
  return {
    tipo: tipoId,
    titulo: tipo.titulo,
    descricao: tipo.descricao,
    fechamento: tipo.fechamento,
    lista: [],
    data: hojeISO(),
    hora1: '',
    hora2: '',
    legenda: '',
    legendaEditada: false,
    estilo: padraoDe(tipo.assunto, tipoId),
    estiloPersonalizado: false,
  };
}

// Rascunhos salvos por versões anteriores do painel continuam abrindo.
function migrarRascunho(rascunho) {
  if (!rascunho || !TIPOS[rascunho.tipo]) return estadoInicial(TIPO_PADRAO);
  const padrao = padraoDe(assuntoDe(rascunho.tipo), rascunho.tipo);
  const migrado = { ...estadoInicial(rascunho.tipo), ...rascunho };
  if (!Array.isArray(migrado.lista)) migrado.lista = Array.isArray(rascunho.regioes) ? rascunho.regioes : [];
  delete migrado.regioes;
  const estilo = rascunho.estilo || {};
  migrado.estilo = {
    layout: LAYOUTS[estilo.layout] ? estilo.layout : padrao.layout,
    formato: FORMATOS[estilo.formato] ? estilo.formato : padrao.formato,
    legenda: LEGENDAS[estilo.legenda] ? estilo.legenda : padrao.legenda,
    detalhes: { ...padrao.detalhes, ...(estilo.detalhes || {}) },
  };
  return migrado;
}

// ---------- Formatação ----------

function dataCurta(iso) {
  if (!iso) return '';
  const [, mes, dia] = iso.split('-');
  return `${dia}/${mes}`;
}

function dataLonga(iso) {
  if (!iso) return '';
  const [ano, mes, dia] = iso.split('-').map(Number);
  const semana = new Date(ano, mes - 1, dia).toLocaleDateString('pt-BR', { weekday: 'long' });
  return `${semana.charAt(0).toUpperCase()}${semana.slice(1)}, ${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}/${ano}`;
}

function dataPorExtenso(iso) {
  const [, mes, dia] = iso.split('-').map(Number);
  return `${dia} de ${MESES[mes - 1]}`;
}

function hora(valor) {
  if (!valor) return '';
  const [h, m] = valor.split(':');
  return m === '00' ? `${Number(h)}h` : `${Number(h)}h${m}`;
}

const semDestaques = (texto) => (texto || '').replace(/\*\*/g, '');

function perfilInstagram() {
  const manual = (contatos().instagram || '').trim().replace(/^@/, '');
  return manual || app.servidor?.instagram?.username || '';
}

function contatosDoPost() {
  return {
    whatsapp: (contatos().whatsapp || '').trim(),
    site: (contatos().site || '').trim().replace(/^https?:\/\//, '').replace(/\/$/, ''),
    instagram: perfilInstagram(),
    recado: (contatos().recado || '').trim(),
  };
}

function camposDe(e) {
  const tipo = TIPOS[e.tipo];
  const campos = [];
  if (e.data) campos.push({ rotulo: (tipo.rotuloData || 'Data').toUpperCase(), valor: dataCurta(e.data) });
  [e.hora1, e.hora2].forEach((valor, i) => {
    if (valor && tipo.horariosPost[i]) campos.push({ rotulo: tipo.horariosPost[i].toUpperCase(), valor: hora(valor) });
  });
  return campos;
}

function dadosDoPost(e, estilo, tipoVisual) {
  const tipo = TIPOS[e.tipo];
  return {
    tipo: tipoVisual || tipo,
    titulo: e.titulo,
    descricao: semDestaques(e.descricao),
    descricaoRica: e.descricao,
    fechamento: e.fechamento,
    campos: camposDe(e),
    dataLonga: e.data ? dataPorExtenso(e.data) : '',
    lista: tipo.lista ? { rotulo: tipo.lista.rotulo, rotuloUm: tipo.lista.rotuloUm, itens: e.lista } : null,
    contatos: contatosDoPost(),
    modelos,
    estilo,
  };
}

function linhasQuando(e, tipo) {
  const linhas = [];
  if (e.data) linhas.push({ icone: '📅', texto: `${tipo.rotuloData ? `${tipo.rotuloData}: ` : ''}${dataLonga(e.data)}` });
  [e.hora1, e.hora2].forEach((valor, i) => {
    if (valor && tipo.horarios[i]) linhas.push({ icone: i ? '⏳' : '🕐', texto: `${tipo.horarios[i]}: ${hora(valor)}` });
  });
  return linhas;
}

// Três jeitos de escrever a legenda. "Próxima" segue a voz dos posts do @provedornetflex.
function montarLegenda(e, estiloLegenda) {
  const tipo = TIPOS[e.tipo];
  const assunto = ASSUNTOS[tipo.assunto];
  const doPost = contatosDoPost();
  const texto = semDestaques(e.descricao).trim();
  const itens = tipo.lista && e.lista.length ? e.lista.join(', ') : '';
  const quando = linhasQuando(e, tipo);
  const blocos = [`${tipo.emoji} ${e.titulo.trim()}`];
  if (texto) blocos.push(texto);

  if (estiloLegenda === 'direta') {
    const info = [];
    if (itens) info.push(`${e.lista.length === 1 ? tipo.lista.rotuloUm : tipo.lista.rotulo}: ${itens}`);
    if (quando.length) info.push(quando.map((linha) => linha.texto).join(' · '));
    if (info.length) blocos.push(info.join('\n'));
    if (doPost.whatsapp) blocos.push(`WhatsApp: ${doPost.whatsapp}`);
    return blocos.join('\n\n').slice(0, LIMITE_LEGENDA);
  }

  const info = [];
  if (itens) info.push(`${tipo.lista.emoji} ${e.lista.length === 1 ? tipo.lista.rotuloUm : tipo.lista.rotulo}: ${itens}`);
  quando.forEach((linha) => info.push(`${linha.icone} ${linha.texto}`));
  if (info.length) blocos.push(info.join('\n'));
  if (e.fechamento.trim()) blocos.push(e.fechamento.trim());
  if (doPost.whatsapp && tipo.assunto !== 'promocao') blocos.push(`💬 Dúvidas? Chama a gente no WhatsApp: ${doPost.whatsapp}`);
  if (estiloLegenda === 'completa') {
    if (!e.fechamento.includes('link da bio')) blocos.push(assunto.cta);
    if ((contatos().hashtags || '').trim()) blocos.push(contatos().hashtags.trim());
  }
  return blocos.join('\n\n').slice(0, LIMITE_LEGENDA);
}

// ---------- Desenho ----------

const DURACAO_SINAL = 300;

// A mesma curva do CSS (--ease-out): cubic-bezier(0.23, 1, 0.32, 1).
function curvaSaida(t) {
  const [x1, y1, x2, y2] = [0.23, 1, 0.32, 1];
  const bezier = (a, b, s) => 3 * a * s * (1 - s) ** 2 + 3 * b * s ** 2 * (1 - s) + s ** 3;
  let s = t;
  for (let i = 0; i < 8; i++) {
    const erro = bezier(x1, x2, s) - t;
    const inclinacao = 3 * x1 * (1 - s) ** 2 + 6 * (x2 - x1) * s * (1 - s) + 3 * (1 - x2) * s ** 2;
    if (Math.abs(erro) < 1e-5 || !inclinacao) break;
    s = Math.min(Math.max(s - erro / inclinacao, 0), 1);
  }
  return bezier(y1, y2, s);
}

function misturarCor(a, b, k) {
  const ca = parseInt(a.slice(1), 16);
  const cb = parseInt(b.slice(1), 16);
  const canal = (deslocamento) => {
    const x = (ca >> deslocamento) & 255;
    const y = (cb >> deslocamento) & 255;
    return Math.round(x + (y - x) * k);
  };
  return `#${((canal(16) << 16) | (canal(8) << 8) | canal(0)).toString(16).padStart(6, '0')}`;
}

function sinalDoTipo(id) {
  return { cor: TIPOS[id].cor, acesos: TIPOS[id].sinal };
}

let sinalNaTela = sinalDoTipo(estado.tipo);
let animacaoSinal = 0;

// Ao trocar de tipo, os arcos do sinal acendem (ou apagam) um a um e a cor passa para a nova.
// Parte sempre do que está na tela, então trocar de novo no meio do caminho não dá salto.
function animarSinal(destino) {
  cancelAnimationFrame(animacaoSinal);
  animacaoSinal = 0;
  if (movimentoReduzido.matches) {
    sinalNaTela = destino;
    desenhar();
    return;
  }
  const origem = sinalNaTela;
  const inicio = performance.now();
  const passo = (agora) => {
    const t = Math.min((agora - inicio) / DURACAO_SINAL, 1);
    const k = curvaSaida(t);
    sinalNaTela = {
      cor: misturarCor(origem.cor, destino.cor, k),
      acesos: origem.acesos + (destino.acesos - origem.acesos) * k,
    };
    desenhar();
    animacaoSinal = t < 1 ? requestAnimationFrame(passo) : 0;
  };
  animacaoSinal = requestAnimationFrame(passo);
}

// A imagem exportada é sempre o quadro final e atual: encerra a transição e redesenha na hora,
// sem depender do próximo quadro da tela (que pode nem ter vindo se a pessoa clicou rápido).
function finalizarAnimacao() {
  if (animacaoSinal) {
    cancelAnimationFrame(animacaoSinal);
    animacaoSinal = 0;
    sinalNaTela = sinalDoTipo(estado.tipo);
  }
  desenhar();
}

function desenhar() {
  const tipoVisual = { ...TIPOS[estado.tipo], cor: sinalNaTela.cor, sinal: sinalNaTela.acesos };
  const { cortado } = desenharComunicado(el.tela, dadosDoPost(estado, estado.estilo, tipoVisual));
  el.avisoCorte.hidden = !cortado;
  el.post.dataset.formato = estado.estilo.formato;
}

let quadroAgendado = false;
function atualizar() {
  const stories = estado.estilo.formato === 'stories';
  if (!estado.legendaEditada) estado.legenda = montarLegenda(estado, estado.estilo.legenda);
  if (el.legenda.value !== estado.legenda) el.legenda.value = estado.legenda;
  el.legenda.disabled = stories;
  el.dicaLegenda.textContent = stories
    ? 'Stories não levam legenda: todo o texto vai na imagem.'
    : `Estilo ${LEGENDAS[estado.estilo.legenda].nome.toLowerCase()}. Você pode editar.`;
  el.refazerLegenda.hidden = !estado.legendaEditada || stories;
  el.legendaConta.textContent = stories ? '' : `${estado.legenda.length}/${LIMITE_LEGENDA}`;
  el.descricaoConta.textContent = `${estado.descricao.length}/${LIMITE_DESCRICAO}`;
  $$('[data-perfil-instagram]').forEach((nome) => {
    nome.textContent = perfilInstagram() || 'seu perfil';
  });
  atualizarPadraoVisual();
  armazenamento.gravar('rascunho', estado);
  if (painel) painel.atualizar();
  seletorVisual.sincronizar();
  agendarMiniaturas();

  // Durante a transição do sinal, cada quadro já redesenha com o estado atual.
  if (quadroAgendado || animacaoSinal) return;
  quadroAgendado = true;
  requestAnimationFrame(() => {
    quadroAgendado = false;
    desenhar();
  });
}

let temporizadorMiniaturas = 0;
function agendarMiniaturas() {
  clearTimeout(temporizadorMiniaturas);
  temporizadorMiniaturas = setTimeout(() => seletorVisual.desenharMiniaturas(), 140);
}

// ---------- Seletor de visual (usado no editor e no assistente) ----------

function criarSeletorVisual(raiz, opcoes) {
  const id = opcoes.id;
  raiz.innerHTML = `
    <div class="seletor-bloco" role="group" aria-labelledby="${id}-layout-rotulo">
      <span class="rotulo" id="${id}-layout-rotulo">Layout</span>
      <div class="seletor-layouts">
        ${Object.entries(LAYOUTS)
          .map(
            ([chave, layout]) => `
          <label class="opcao-layout">
            <input type="radio" name="${id}-layout" value="${chave}" class="visualmente-oculto">
            <span class="opcao-layout-tela"><canvas data-layout="${chave}" aria-hidden="true"></canvas></span>
            <span class="opcao-layout-nome">${layout.nome}<span class="selo-recomendado" data-recomendado="${chave}" hidden>Recomendado</span></span>
            <span class="opcao-layout-resumo">${layout.resumo}</span>
          </label>`,
          )
          .join('')}
      </div>
    </div>
    <div class="seletor-linha">
      <div class="seletor-bloco" role="group" aria-labelledby="${id}-formato-rotulo">
        <span class="rotulo" id="${id}-formato-rotulo">Formato</span>
        <div class="segmentado">
          ${Object.entries(FORMATOS)
            .map(
              ([chave, formato]) => `
            <label class="segmento">
              <input type="radio" name="${id}-formato" value="${chave}" class="visualmente-oculto">
              <span class="segmento-forma segmento-forma-${chave}" aria-hidden="true"></span>
              <span class="segmento-texto">${formato.nome}<small>${formato.proporcao}</small></span>
            </label>`,
            )
            .join('')}
        </div>
      </div>
      <div class="seletor-bloco" role="group" aria-labelledby="${id}-legenda-rotulo">
        <span class="rotulo" id="${id}-legenda-rotulo">Legenda</span>
        <div class="segmentado">
          ${Object.entries(LEGENDAS)
            .map(
              ([chave, legenda]) => `
            <label class="segmento">
              <input type="radio" name="${id}-legenda" value="${chave}" class="visualmente-oculto">
              <span class="segmento-texto">${legenda.nome}</span>
            </label>`,
            )
            .join('')}
        </div>
        <p class="dica" data-dica-legenda></p>
      </div>
    </div>
    <div class="seletor-bloco" role="group" aria-labelledby="${id}-detalhes-rotulo">
      <span class="rotulo" id="${id}-detalhes-rotulo">Detalhes</span>
      <div class="seletor-detalhes">
        ${Object.entries(DETALHES)
          .map(
            ([chave, detalhe]) => `
          <label class="interruptor">
            <input type="checkbox" role="switch" data-detalhe="${chave}" class="visualmente-oculto">
            <span class="interruptor-trilho" aria-hidden="true"></span>
            <span class="interruptor-texto"><strong>${detalhe.nome}</strong><small>${detalhe.resumo}</small></span>
          </label>`,
          )
          .join('')}
      </div>
    </div>`;

  raiz.addEventListener('change', (evento) => {
    const alvo = evento.target;
    const novo = copiarEstilo(opcoes.estilo());
    if (alvo.name === `${id}-layout`) novo.layout = alvo.value;
    else if (alvo.name === `${id}-formato`) novo.formato = alvo.value;
    else if (alvo.name === `${id}-legenda`) novo.legenda = alvo.value;
    else if (alvo.dataset.detalhe) novo.detalhes[alvo.dataset.detalhe] = alvo.checked;
    else return;
    opcoes.mudar(novo, alvo);
  });

  function sincronizar() {
    const estilo = opcoes.estilo();
    const marcar = (nome, valor) => {
      const entrada = raiz.querySelector(`input[name="${id}-${nome}"][value="${valor}"]`);
      if (entrada) entrada.checked = true;
    };
    marcar('layout', estilo.layout);
    marcar('formato', estilo.formato);
    marcar('legenda', estilo.legenda);
    $$('[data-detalhe]', raiz).forEach((entrada) => {
      entrada.checked = Boolean(estilo.detalhes[entrada.dataset.detalhe]);
    });
    const recomendado = opcoes.recomendado ? opcoes.recomendado() : null;
    $$('[data-recomendado]', raiz).forEach((selo) => {
      selo.hidden = !recomendado || selo.dataset.recomendado !== recomendado.layout;
    });
    $('[data-dica-legenda]', raiz).textContent =
      estilo.formato === 'stories' ? 'Stories não levam legenda; vale quando o post for para o feed.' : LEGENDAS[estilo.legenda].resumo;
    raiz.dataset.formato = estilo.formato;
  }

  function desenharMiniaturas() {
    const base = opcoes.dados();
    const estilo = opcoes.estilo();
    $$('canvas[data-layout]', raiz).forEach((tela) => {
      desenharComunicado(tela, { ...base, estilo: { ...estilo, layout: tela.dataset.layout } }, { escala: opcoes.escala || 0.2 });
    });
  }

  return { sincronizar, desenharMiniaturas };
}

const seletorVisual = criarSeletorVisual(el.visual, {
  id: 'editor',
  estilo: () => estado.estilo,
  dados: () => dadosDoPost(estado, estado.estilo),
  recomendado: () => padraoDe(assuntoDe(estado.tipo), estado.tipo),
  mudar(novo) {
    const antes = estado.estilo;
    estado.estilo = novo;
    estado.estiloPersonalizado = !mesmoEstilo(novo, padraoDe(assuntoDe(estado.tipo), estado.tipo));
    if (antes.legenda !== novo.legenda) estado.legendaEditada = false;
    atualizar();
  },
});

function atualizarPadraoVisual() {
  const assunto = ASSUNTOS[assuntoDe(estado.tipo)];
  const igual = mesmoEstilo(estado.estilo, padraoDe(assuntoDe(estado.tipo), estado.tipo));
  el.visualPadraoTexto.textContent = igual
    ? `Este é o padrão de ${assunto.nome}.`
    : `Você mudou o visual deste post. O padrão de ${assunto.nome} continua o mesmo.`;
  el.visualPadraoAcoes.hidden = igual;
  el.salvarPadrao.textContent = `Salvar como padrão de ${assunto.nome}`;
}

// ---------- Formulário ----------

function montarAssuntos() {
  el.assuntos.innerHTML = ORDEM_ASSUNTOS.map(
    (id) => `
    <label class="segmento segmento-assunto">
      <input type="radio" name="assunto" value="${id}" class="visualmente-oculto">
      <span class="segmento-texto">${ASSUNTOS[id].nome}</span>
    </label>`,
  ).join('');
  el.assuntos.addEventListener('change', (evento) => trocarTipo(tiposDoAssunto(evento.target.value)[0]));
}

function montarTipos() {
  const assunto = assuntoDe(estado.tipo);
  el.tipos.innerHTML = tiposDoAssunto(assunto)
    .map((id) => {
      const tipo = TIPOS[id];
      return `
      <label class="tipo" style="--cor: ${tipo.cor}">
        <input type="radio" name="tipo" value="${id}" class="visualmente-oculto">
        <span class="tipo-icone">${iconeSinal(tipo.cor, tipo.sinal, 'rgba(255, 255, 255, 0.18)')}</span>
        <span class="tipo-nome">${tipo.nome}</span>
        <span class="tipo-status">${tipo.status}</span>
      </label>`;
    })
    .join('');
  const radio = el.tipos.querySelector(`input[value="${estado.tipo}"]`);
  if (radio) radio.checked = true;
}

// Ao trocar o tipo, só substitui os textos que a pessoa ainda não mudou.
// Trocar de assunto também troca o visual para o padrão daquele assunto.
function trocarTipo(novoId) {
  const anterior = TIPOS[estado.tipo];
  const novo = TIPOS[novoId];
  for (const campo of ['titulo', 'descricao', 'fechamento']) {
    const atual = estado[campo].trim();
    if (!atual || atual === anterior[campo]) estado[campo] = novo[campo];
  }
  if (!novo.horarios[1]) estado.hora2 = '';
  if (!novo.horarios[0]) estado.hora1 = '';
  if (anterior.assunto !== novo.assunto) {
    estado.lista = [];
    estado.estilo = padraoDe(novo.assunto, novoId);
    estado.estiloPersonalizado = false;
    estado.legendaEditada = false;
  } else if (!novo.lista) {
    estado.lista = [];
  }
  // Trocou de tipo: a arte acompanha, a não ser que a pessoa tenha escolhido outra de propósito
  // (mexer no formato ou na legenda não conta).
  const arteSeguiaOTipo = estado.estilo.layout === layoutDoTipo(anterior);
  estado.tipo = novoId;
  if (arteSeguiaOTipo) estado.estilo.layout = layoutDoTipo(novo);
  preencherFormulario();
  animarSinal(sinalDoTipo(novoId));
  atualizar();
}

function preencherFormulario() {
  const tipo = TIPOS[estado.tipo];
  const assunto = assuntoDe(estado.tipo);
  const radioAssunto = el.assuntos.querySelector(`input[value="${assunto}"]`);
  if (radioAssunto) radioAssunto.checked = true;
  montarTipos();
  el.titulo.value = estado.titulo;
  el.descricao.value = estado.descricao;
  el.fechamento.value = estado.fechamento;
  el.data.value = estado.data;
  el.hora1.value = estado.hora1;
  el.hora2.value = estado.hora2;
  el.rotuloDescricao.textContent = assunto === 'ocorrencia' ? 'O que aconteceu' : 'Texto do post';
  el.rotuloData.textContent = tipo.rotuloData || 'Data';
  el.campoHora1.hidden = !tipo.horarios[0];
  el.campoHora2.hidden = !tipo.horarios[1];
  el.rotuloHora1.textContent = tipo.horarios[0] || '';
  el.rotuloHora2.textContent = tipo.horarios[1] || '';

  el.campoLista.hidden = !tipo.lista;
  if (tipo.lista) {
    el.rotuloLista.textContent = tipo.lista.rotulo;
    el.listaEntrada.placeholder = tipo.lista.placeholder;
    el.dicaLista.textContent = tipo.lista.dica;
  }
  desenharSugestoes();
  desenharLista(false);
}

function ligarCampo(elemento, chave) {
  elemento.addEventListener('input', () => {
    estado[chave] = elemento.value;
    atualizar();
  });
}

// Botão de negrito: põe ou tira ** em volta do trecho selecionado.
function alternarNegrito() {
  const campo = el.descricao;
  const { selectionStart: inicio, selectionEnd: fim, value } = campo;
  if (inicio === fim) {
    notificar('Selecione o trecho que quer destacar e toque em Negrito.');
    campo.focus();
    return;
  }
  const trecho = value.slice(inicio, fim);
  const jaDestacado = value.slice(inicio - 2, inicio) === '**' && value.slice(fim, fim + 2) === '**';
  let novo;
  let selecao;
  if (jaDestacado) {
    novo = value.slice(0, inicio - 2) + trecho + value.slice(fim + 2);
    selecao = [inicio - 2, fim - 2];
  } else {
    const limpo = trecho.replace(/\*\*/g, '');
    novo = `${value.slice(0, inicio)}**${limpo}**${value.slice(fim)}`;
    selecao = [inicio + 2, inicio + 2 + limpo.length];
  }
  if (novo.length > LIMITE_DESCRICAO) return;
  campo.value = novo;
  estado.descricao = novo;
  campo.focus();
  campo.setSelectionRange(...selecao);
  atualizar();
}

// ---------- Lista (regiões, serviços, destaques) ----------

// Só a ficha recém-adicionada entra com animação; as outras já estavam na tela.
let itensNaTela = new Set();
function desenharLista(animarNovas = true) {
  el.listaItens.innerHTML = '';
  estado.lista.forEach((item, i) => {
    const li = document.createElement('li');
    li.className = animarNovas && !itensNaTela.has(item) ? 'ficha entrando' : 'ficha';
    li.textContent = item;
    const remover = document.createElement('button');
    remover.type = 'button';
    remover.className = 'ficha-remover';
    remover.setAttribute('aria-label', `Remover ${item}`);
    remover.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg>';
    remover.addEventListener('click', () => {
      estado.lista.splice(i, 1);
      desenharLista();
      desenharSugestoes();
      atualizar();
      el.listaEntrada.focus();
    });
    li.append(remover);
    el.listaItens.append(li);
  });
  itensNaTela = new Set(estado.lista);
}

function desenharSugestoes() {
  const tipo = TIPOS[estado.tipo];
  const sugestoes = (tipo.lista && tipo.lista.sugestoes) || [];
  const faltando = sugestoes.filter((s) => !estado.lista.some((item) => item.toLowerCase() === s.toLowerCase()));
  el.sugestoes.hidden = !faltando.length;
  el.sugestoes.innerHTML = faltando
    .map((s) => `<button type="button" class="sugestao" data-sugestao="${s}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>${s}</button>`)
    .join('');
}

function adicionarItens(texto) {
  const novos = texto
    .split(/[,;\n]/)
    .map((parte) => parte.trim().replace(/\s+/g, ' '))
    .filter(Boolean)
    .filter((parte) => !estado.lista.some((item) => item.toLowerCase() === parte.toLowerCase()));
  if (!novos.length) return;
  estado.lista.push(...novos);
  desenharLista();
  desenharSugestoes();
  atualizar();
}

function ligarLista() {
  const entrada = el.listaEntrada;
  entrada.addEventListener('keydown', (evento) => {
    if (evento.key === 'Enter' || evento.key === ',') {
      evento.preventDefault();
      adicionarItens(entrada.value);
      entrada.value = '';
    } else if (evento.key === 'Backspace' && !entrada.value && estado.lista.length) {
      estado.lista.pop();
      desenharLista();
      desenharSugestoes();
      atualizar();
    }
  });
  entrada.addEventListener('paste', (evento) => {
    const texto = evento.clipboardData.getData('text');
    if (/[,;\n]/.test(texto)) {
      evento.preventDefault();
      adicionarItens(texto);
    }
  });
  entrada.addEventListener('blur', () => {
    adicionarItens(entrada.value);
    entrada.value = '';
  });
  el.fichas.addEventListener('click', (evento) => {
    if (evento.target === el.fichas || evento.target === el.listaItens) entrada.focus();
  });
  el.sugestoes.addEventListener('click', (evento) => {
    const botao = evento.target.closest('[data-sugestao]');
    if (botao) adicionarItens(botao.dataset.sugestao);
  });
}

// ---------- Assistente de visual ----------
// No primeiro acesso, mostra como a Central funciona e pergunta como cada assunto deve ser
// publicado, com alternativas de verdade.

const assistente = { passo: 0, escolhas: {}, seletores: {} };
const PRIMEIRO_ASSUNTO = 2; // 0: como funciona · 1: visual dos posts · depois os assuntos
const TOTAL_PASSOS = ORDEM_ASSUNTOS.length + 3; // + a revisão no fim

const GUIA = [
  ['inicio', 'Início', 'O que precisa de você agora: ocorrências abertas, posts esperando aprovação e o que não publicou. Quando a rede normalizar, toque em Encerrar: o comunicado de volta já sai preenchido.'],
  ['criar', 'Novo comunicado', 'Queda, instabilidade, manutenção, avisos e promoções no modelo da Netflex. A imagem e a legenda saem prontas.'],
  ['arte', 'Subir arte', 'Publique uma arte pronta ou peça uma para a IA, com a raposa da Netflex.'],
  ['ia', 'Assistente IA', 'Tire dúvidas, peça ideias de post e ajuda com a legenda. Dá para anexar uma imagem.'],
  ['agenda', 'Agenda', 'Tudo o que vai sair. Post aprovado com data publica sozinho no horário marcado.'],
  ['equipe', 'Equipe e aprovação', 'Editores montam e enviam; administradores aprovam ou pedem ajustes antes de publicar.'],
  ['configuracoes', 'Configurações e Minha conta', 'Contatos que vão nos posts, conexão com o Instagram, avisos no celular e verificação em duas etapas.'],
];

function estadoDeExemplo(assunto) {
  const exemplo = EXEMPLOS[assunto];
  const tipo = TIPOS[exemplo.tipo];
  return {
    tipo: exemplo.tipo,
    titulo: tipo.titulo,
    descricao: exemplo.descricao ?? tipo.descricao,
    fechamento: exemplo.fechamento ?? tipo.fechamento,
    lista: exemplo.lista || [],
    data: exemplo.data || hojeISO(),
    hora1: exemplo.hora1 || '',
    hora2: exemplo.hora2 || '',
  };
}

function resumoDoEstilo(estilo) {
  const detalhes = Object.keys(DETALHES)
    .filter((chave) => estilo.detalhes[chave])
    .map((chave) => DETALHES[chave].nome.toLowerCase());
  return [
    LAYOUTS[estilo.layout].nome,
    `${FORMATOS[estilo.formato].nome} ${FORMATOS[estilo.formato].proporcao}`,
    `legenda ${LEGENDAS[estilo.legenda].nome.toLowerCase()}`,
    detalhes.length ? detalhes.join(', ') : 'sem detalhes extras',
  ].join(' · ');
}

function montarAssistente() {
  const corpo = $('.assistente-corpo', el.assistente);
  const passos = $('.assistente-passos ol', el.assistente);
  passos.innerHTML = ['Como funciona', 'Visual dos posts', ...ORDEM_ASSUNTOS.map((a) => ASSUNTOS[a].nome), 'Revisar']
    .map((nome, i) => `<li><button type="button" class="assistente-passo" data-ir="${i}"><span class="assistente-passo-numero">${i + 1}</span>${nome}</button></li>`)
    .join('');

  const guia = `
    <section class="assistente-tela" data-passo="0">
      <h2 id="assistenteTitulo">Boas-vindas à Central</h2>
      <p class="assistente-texto">Aqui a equipe monta, aprova e publica os posts da Netflex no Instagram. Em um minuto, o que cada parte faz:</p>
      <ul class="guia">
        ${GUIA.map(
          ([nomeIcone, titulo, texto]) => `
          <li class="guia-item">
            <span class="guia-icone">${icone(nomeIcone)}</span>
            <span class="guia-texto"><strong>${titulo}</strong>${texto}</span>
          </li>`,
        ).join('')}
      </ul>
      <p class="dica">Nos próximos passos você escolhe o visual padrão de cada tipo de post. Se preferir, use o recomendado e pule: dá para mudar depois em Configurações.</p>
    </section>`;

  const boasVindas = `
    <section class="assistente-tela" data-passo="1" hidden>
      <h2>Como a Netflex vai publicar?</h2>
      <p class="assistente-texto">São quatro perguntas rápidas, uma por assunto. Em cada uma você escolhe o layout, o formato, o estilo da legenda e os detalhes do post. Isso vira o padrão: todo comunicado novo já abre assim, e dá para trocar na hora em cada um.</p>
      <div class="assistente-vitrine">
        ${ORDEM_ASSUNTOS.map(
          (a) => `<figure class="vitrine-item"><canvas data-vitrine="${a}" aria-hidden="true"></canvas><figcaption>${ASSUNTOS[a].nome}</figcaption></figure>`,
        ).join('')}
      </div>
      <p class="dica">Acima, o que vem recomendado para cada assunto. Os comunicados seguem o modelo oficial da Netflex.</p>
    </section>`;

  const telasAssuntos = ORDEM_ASSUNTOS.map(
    (a, i) => `
    <section class="assistente-tela" data-passo="${i + PRIMEIRO_ASSUNTO}" hidden>
      <h2>${PERGUNTAS[a]}</h2>
      <p class="assistente-texto">${ASSUNTOS[a].resumo} O exemplo usa um post de verdade.</p>
      <div class="assistente-seletor" data-seletor="${a}"></div>
      <div class="amostra-legenda" data-amostra="${a}">
        <span class="rotulo">Como a legenda fica</span>
        <p><strong data-amostra-perfil>provedornetflex</strong> <span data-amostra-texto></span></p>
      </div>
    </section>`,
  ).join('');

  const revisar = `
    <section class="assistente-tela" data-passo="${TOTAL_PASSOS - 1}" hidden>
      <h2>Tudo certo? Confira os padrões.</h2>
      <p class="assistente-texto">É assim que cada assunto vai abrir. Dá para mudar depois em Configurações ou direto em cada post.</p>
      <ul class="revisao" data-revisao></ul>
    </section>`;

  corpo.innerHTML = guia + boasVindas + telasAssuntos + revisar;

  for (const a of ORDEM_ASSUNTOS) {
    const exemplo = estadoDeExemplo(a);
    assistente.seletores[a] = criarSeletorVisual($(`[data-seletor="${a}"]`, corpo), {
      id: `assistente-${a}`,
      escala: 0.18,
      estilo: () => assistente.escolhas[a],
      dados: () => dadosDoPost(exemplo, assistente.escolhas[a]),
      recomendado: () => PADROES_RECOMENDADOS[a],
      mudar(novo) {
        assistente.escolhas[a] = novo;
        atualizarPassoAssunto(a);
      },
    });
  }
}

function atualizarPassoAssunto(assunto) {
  const seletor = assistente.seletores[assunto];
  seletor.sincronizar();
  seletor.desenharMiniaturas();
  const estilo = assistente.escolhas[assunto];
  const texto = montarLegenda(estadoDeExemplo(assunto), estilo.legenda);
  const amostra = $(`[data-amostra="${assunto}"]`, el.assistente);
  $('[data-amostra-texto]', amostra).textContent = texto.length > 260 ? `${texto.slice(0, 260).trimEnd()}… mais` : texto;
  amostra.hidden = estilo.formato === 'stories';
}

function desenharVitrine() {
  $$('[data-vitrine]', el.assistente).forEach((tela) => {
    const a = tela.dataset.vitrine;
    desenharComunicado(tela, dadosDoPost(estadoDeExemplo(a), assistente.escolhas[a]), { escala: 0.16 });
  });
}

function desenharRevisao() {
  const lista = $('[data-revisao]', el.assistente);
  lista.innerHTML = ORDEM_ASSUNTOS.map(
    (a, i) => `
    <li class="revisao-item">
      <canvas data-revisao-tela="${a}" aria-hidden="true"></canvas>
      <div class="revisao-texto">
        <strong>${ASSUNTOS[a].nome}</strong>
        <span>${resumoDoEstilo(assistente.escolhas[a])}</span>
      </div>
      <button type="button" class="link" data-ir="${i + PRIMEIRO_ASSUNTO}">Alterar</button>
    </li>`,
  ).join('');
  $$('[data-revisao-tela]', lista).forEach((tela) => {
    const a = tela.dataset.revisaoTela;
    desenharComunicado(tela, dadosDoPost(estadoDeExemplo(a), assistente.escolhas[a]), { escala: 0.1 });
  });
}

function mostrarPasso(passo) {
  assistente.passo = Math.max(0, Math.min(passo, TOTAL_PASSOS - 1));
  $$('.assistente-tela', el.assistente).forEach((tela) => {
    tela.hidden = Number(tela.dataset.passo) !== assistente.passo;
  });
  $$('.assistente-passo', el.assistente).forEach((botao) => {
    const i = Number(botao.dataset.ir);
    if (i === assistente.passo) botao.setAttribute('aria-current', 'step');
    else botao.removeAttribute('aria-current');
    botao.dataset.feito = String(i < assistente.passo);
  });
  const atual = assistente.passo;
  const ultimo = atual === TOTAL_PASSOS - 1;
  if (atual === 1) desenharVitrine();
  else if (atual >= PRIMEIRO_ASSUNTO && !ultimo) atualizarPassoAssunto(ORDEM_ASSUNTOS[atual - PRIMEIRO_ASSUNTO]);
  else if (ultimo) desenharRevisao();

  $('#assistenteVoltar').hidden = atual === 0;
  $('#assistenteAvancar').textContent =
    atual === 0
      ? 'Próximo: visual dos posts'
      : atual === 1
        ? 'Começar'
        : ultimo
          ? 'Salvar padrões'
          : atual === TOTAL_PASSOS - 2
            ? 'Revisar'
            : `Próximo: ${ASSUNTOS[ORDEM_ASSUNTOS[atual - PRIMEIRO_ASSUNTO + 1]].nome}`;
  const tela = $(`.assistente-tela[data-passo="${assistente.passo}"]`, el.assistente);
  $('.assistente-corpo', el.assistente).scrollTop = 0;
  const titulo = $('h2', tela);
  titulo.tabIndex = -1;
  titulo.focus({ preventScroll: true });
}

// O assistente pode abrir de qualquer página (Início, Configurações): monta o editor antes, porque é
// ele que cria as telas e liga os botões do assistente.
function abrirAssistente(passoInicial = 0) {
  iniciarCriar();
  assistente.escolhas = Object.fromEntries(ORDEM_ASSUNTOS.map((a) => [a, padraoDe(a)]));
  $$('[data-amostra-perfil]', el.assistente).forEach((nome) => {
    nome.textContent = perfilInstagram() || 'provedornetflex';
  });
  el.assistente.returnValue = '';
  el.assistente.showModal();
  mostrarPasso(passoInicial);
}

// Os padrões valem para a equipe toda: ficam no Supabase e só administradores mudam.
async function salvarPadroes(escolhas) {
  try {
    await salvarConfiguracaoEquipe('padroes', { assuntos: escolhas, salvoEm: new Date().toISOString() });
  } catch (e) {
    notificar(e.message, 'erro');
    return false;
  }
  armazenamento.gravar('assistenteVisto', true);
  if (!estado.estiloPersonalizado) {
    estado.estilo = padraoDe(assuntoDe(estado.tipo), estado.tipo);
    estado.legendaEditada = false;
  }
  atualizar();
  return true;
}

// No primeiro acesso de um administrador, se a equipe ainda não tem padrões, o assistente abre sozinho.
export function talvezAbrirAssistente() {
  if (!ehAdmin() || app.equipe.padroes || armazenamento.ler('assistenteVisto', false) || el.assistente.open) return;
  abrirAssistente(0);
}

export function abrirAssistenteVisual(passo = PRIMEIRO_ASSUNTO) {
  abrirAssistente(passo);
}

function ligarAssistente() {
  el.assistente.addEventListener('click', (evento) => {
    const ir = evento.target.closest('[data-ir]');
    if (ir) mostrarPasso(Number(ir.dataset.ir));
  });
  $('#assistenteVoltar').addEventListener('click', () => mostrarPasso(assistente.passo - 1));
  $('#assistenteFechar').addEventListener('click', () => el.assistente.close());
  $('#assistenteAvancar').addEventListener('click', async () => {
    if (assistente.passo < TOTAL_PASSOS - 1) {
      mostrarPasso(assistente.passo + 1);
      return;
    }
    if (!(await salvarPadroes(assistente.escolhas))) return;
    el.assistente.close('salvo');
    notificar('Padrões salvos para a equipe. Todo comunicado novo já abre assim.', 'ok');
  });
  $('#assistentePular').addEventListener('click', async () => {
    if (!(await salvarPadroes(Object.fromEntries(ORDEM_ASSUNTOS.map((a) => [a, copiarEstilo(PADROES_RECOMENDADOS[a])]))))) return;
    el.assistente.close('recomendado');
    notificar('Usando o visual recomendado. Dá para mudar em Configurações.', 'ok');
  });
  // Fechar sem salvar não insiste de novo; o recomendado continua valendo.
  el.assistente.addEventListener('close', () => armazenamento.gravar('assistenteVisto', true));
}

// ---------- Baixar, salvar e publicar ----------

function nomeDoArquivo() {
  return `comunicado-${estado.tipo}-${estado.estilo.formato}-${estado.data || hojeISO()}.jpg`;
}

function imagemFinal() {
  finalizarAnimacao();
  return new Promise((resolve, reject) => {
    el.tela.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Não foi possível gerar a imagem.'))), 'image/jpeg', 0.92);
  });
}

async function baixarImagem() {
  const blob = await imagemFinal();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nomeDoArquivo();
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  notificar('Imagem baixada.');
}

function textoDaChecagem() {
  const tipo = TIPOS[estado.tipo];
  const partes = [];
  if (tipo.lista && estado.lista.length) partes.push(tipo.lista.rotulo.toLowerCase());
  if (estado.data) partes.push(tipo.rotuloData ? tipo.rotuloData.toLowerCase() : 'data');
  if ((estado.hora1 && tipo.horarios[0]) || (estado.hora2 && tipo.horarios[1])) partes.push('horários');
  if (!partes.length) return 'As informações do post estão certas.';
  // "As informações de X estão certas": X vira objeto da preposição, não sujeito — não muda
  // com o gênero ou o número do que entrou na lista (por isso não vira "Data estão certos.").
  const lista = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} e ${partes[partes.length - 1]}` : partes[0];
  return `As informações de ${lista} estão certas.`;
}

function novoComunicado(tipo = estado.tipo) {
  estado = estadoInicial(tipo);
  preencherFormulario();
  atualizar();
  painel.novo();
  el.criarTitulo.textContent = 'Novo comunicado';
  el.criarFaixa.hidden = true;
  if (location.hash !== '#criar') history.replaceState(null, '', '#criar');
}

// Reabre um post salvo (rascunho ou com ajustes pedidos) para editar.
async function abrirPost(id) {
  delete estado.encerra;
  const { data: post, error } = await sb().from('posts').select('*').eq('id', id).maybeSingle();
  if (error || !post) {
    notificar(error ? traduzirErro(error) : 'Post não encontrado. Ele pode ter sido excluído.', 'erro');
    return;
  }
  if (post.origem !== 'modelo') {
    location.hash = `#artes/${id}`;
    return;
  }
  if (post.dados && post.dados.estado) estado = migrarRascunho(post.dados.estado);
  preencherFormulario();
  atualizar();
  painel.carregar(post);
  el.criarTitulo.textContent = 'Editar comunicado';
  const editavel = ['rascunho', 'reprovado'].includes(post.status);
  const avisos = [];
  if (post.status === 'reprovado' && post.motivo) avisos.push(`Pediram ajustes: “${post.motivo}”. Ajuste e envie de novo.`);
  if (!editavel) avisos.push('Este post já foi enviado. Salvar agora cria uma cópia; para mudar o original, cancele o envio na Agenda.');
  // Rascunho que encerra uma ocorrência: recado informativo (azul); o resto é aviso (amarelo).
  const soInforma = Boolean(post.dados && post.dados.encerra) && post.status === 'rascunho';
  if (soInforma) avisos.push('Este comunicado encerra uma ocorrência: quando for publicado, ela sai das abertas no Início.');
  el.criarFaixa.textContent = avisos.join(' ');
  el.criarFaixa.classList.toggle('faixa-dica', soInforma);
  el.criarFaixa.classList.toggle('faixa-aviso', !soInforma);
  el.criarFaixa.hidden = !avisos.length;
}

async function carregarModelos() {
  const chaves = Object.keys(MODELOS);
  const imagens = await Promise.all(chaves.map((chave) => carregarImagem(MODELOS[chave].arquivo)));
  modelos = Object.fromEntries(chaves.map((chave, i) => [chave, imagens[i]]));
}

function atualizarPermissoes() {
  el.salvarPadrao.hidden = !ehAdmin();
  $('#abrirAssistenteVisual').hidden = !ehAdmin();
}

// ---------- Início da página ----------

export function iniciarCriar() {
  if (iniciado) return;
  iniciado = true;
  montarAssuntos();
  montarAssistente();
  preencherFormulario();
  ligarCampo(el.titulo, 'titulo');
  ligarCampo(el.descricao, 'descricao');
  ligarCampo(el.fechamento, 'fechamento');
  ligarCampo(el.data, 'data');
  ligarCampo(el.hora1, 'hora1');
  ligarCampo(el.hora2, 'hora2');
  ligarLista();
  ligarAssistente();

  el.tipos.addEventListener('change', (evento) => trocarTipo(evento.target.value));
  el.negrito.addEventListener('click', alternarNegrito);
  el.legenda.addEventListener('input', () => {
    estado.legenda = el.legenda.value;
    estado.legendaEditada = true;
    atualizar();
  });
  el.refazerLegenda.addEventListener('click', () => {
    estado.legendaEditada = false;
    atualizar();
  });
  $('#limpar').addEventListener('click', () => novoComunicado());
  $('#voltarPadrao').addEventListener('click', () => {
    estado.estilo = padraoDe(assuntoDe(estado.tipo), estado.tipo);
    estado.estiloPersonalizado = false;
    estado.legendaEditada = false;
    atualizar();
  });
  el.salvarPadrao.addEventListener('click', async () => {
    const assunto = assuntoDe(estado.tipo);
    const escolhas = Object.fromEntries(ORDEM_ASSUNTOS.map((a) => [a, padraoDe(a)]));
    escolhas[assunto] = copiarEstilo(estado.estilo);
    estado.estiloPersonalizado = false;
    if (await salvarPadroes(escolhas)) notificar(`Novo padrão de ${ASSUNTOS[assunto].nome} salvo para a equipe.`, 'ok');
  });
  $('#abrirAssistenteVisual').addEventListener('click', () => abrirAssistente(ORDEM_ASSUNTOS.indexOf(assuntoDe(estado.tipo)) + PRIMEIRO_ASSUNTO));

  painel = criarPainelPublicacao($('#publicacaoCriar'), {
    origem: 'modelo',
    formato: () => estado.estilo.formato,
    validar() {
      if (!estado.titulo.trim()) return 'Escreva um título para o comunicado.';
      if (!modelos[estado.estilo.layout]) return 'A arte do modelo não carregou. Recarregue a página e tente de novo.';
      return '';
    },
    campos: () => ({
      titulo: `${estado.titulo.trim()}${estado.data ? ` · ${dataCurta(estado.data)}` : ''}`,
      assunto: assuntoDe(estado.tipo),
      tipo: estado.tipo,
      formato: estado.estilo.formato,
      legenda: estado.estilo.formato === 'stories' ? '' : estado.legenda,
      dados: estado.encerra ? { estado, encerra: estado.encerra } : { estado },
    }),
    imagens: async () => [await imagemFinal()],
    checagem: textoDaChecagem,
    baixar: baixarImagem,
    aoConcluir: () => novoComunicado(),
  });

  eventos.addEventListener('configuracoes', () => {
    if (!estado.estiloPersonalizado) estado.estilo = padraoDe(assuntoDe(estado.tipo), estado.tipo);
    atualizar();
  });
  eventos.addEventListener('servidor', () => atualizar());
  eventos.addEventListener('perfil', atualizarPermissoes);
  atualizarPermissoes();

  atualizar();
  Promise.all([carregarFontes(), carregarModelos()]).then(() => {
    atualizar();
    seletorVisual.desenharMiniaturas();
  });
  document.fonts.addEventListener('loadingdone', () => atualizar());
}

// Atalhos do Início: abre um comunicado novo já no tipo escolhido (ex.: #novo/rompimento).
export function novoComTipo(tipo) {
  iniciarCriar();
  atualizarPermissoes();
  novoComunicado(TIPOS[tipo] ? tipo : estado.tipo);
  animarSinal(sinalDoTipo(estado.tipo));
  el.titulo.focus({ preventScroll: true });
}

// "Encerrar ocorrência": o comunicado de normalizado já nasce com as regiões, o visual e a hora de agora,
// e fica ligado ao comunicado de queda (dados.encerra) para a Central saber que ela acabou.
export async function encerrarOcorrencia(id) {
  iniciarCriar();
  atualizarPermissoes();
  const { data: original, error } = await sb().from('posts').select('*').eq('id', id).maybeSingle();
  if (error || !original || !ENCERRA_COM[original.tipo]) {
    notificar(error ? traduzirErro(error) : 'Não achei esse comunicado de ocorrência.', 'erro');
    novoComunicado('normalizado');
    return;
  }
  const antes = original.dados && original.dados.estado ? migrarRascunho(original.dados.estado) : null;
  const agora = new Date();
  novoComunicado(ENCERRA_COM[original.tipo]);
  estado.lista = antes ? [...antes.lista] : [];
  estado.hora1 = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`;
  if (antes) {
    estado.estilo = copiarEstilo(antes.estilo);
    estado.estiloPersonalizado = antes.estiloPersonalizado;
  }
  estado.encerra = original.id;
  preencherFormulario();
  atualizar();
  animarSinal(sinalDoTipo(estado.tipo));
  history.replaceState(null, '', '#criar');
  el.criarTitulo.textContent = 'Encerrar ocorrência';
  el.criarFaixa.textContent = `Encerrando “${original.titulo}”. As regiões e o visual vieram do comunicado original: confira a hora em que normalizou. Depois de publicado, a ocorrência sai das abertas e o tempo de reparo fica registrado.`;
  el.criarFaixa.classList.replace('faixa-aviso', 'faixa-dica');
  el.criarFaixa.hidden = false;
}

export async function entrarCriar(parametro) {
  iniciarCriar();
  atualizarPermissoes();
  if (parametro) await abrirPost(parametro);
  else desenhar();
}
