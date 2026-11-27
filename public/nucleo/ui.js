// Peças de interface usadas por todas as páginas.

export const $ = (seletor, raiz = document) => raiz.querySelector(seletor);
export const $$ = (seletor, raiz = document) => [...raiz.querySelectorAll(seletor)];

export function escapar(texto) {
  return String(texto ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export const armazenamento = {
  ler(chave, padrao) {
    try {
      const valor = localStorage.getItem(chave);
      return valor ? JSON.parse(valor) : padrao;
    } catch {
      return padrao;
    }
  },
  gravar(chave, valor) {
    try {
      localStorage.setItem(chave, JSON.stringify(valor));
      return true;
    } catch {
      return false;
    }
  },
  apagar(chave) {
    try {
      localStorage.removeItem(chave);
    } catch {
      // nada a fazer
    }
  },
};

export const movimentoReduzido = window.matchMedia('(prefers-reduced-motion: reduce)');

// ---------- Situação de um post ----------

export const STATUS = {
  rascunho: { nome: 'Rascunho', tom: 'neutro' },
  aguardando: { nome: 'Esperando aprovação', tom: 'atencao' },
  reprovado: { nome: 'Precisa de ajustes', tom: 'perigo' },
  agendado: { nome: 'Agendado', tom: 'azul' },
  publicando: { nome: 'Publicando…', tom: 'azul' },
  publicado: { nome: 'Publicado', tom: 'ok' },
  falhou: { nome: 'Não publicou', tom: 'perigo' },
  no_celular: { nome: 'Postar pelo celular', tom: 'laranja' },
  cancelado: { nome: 'Cancelado', tom: 'neutro' },
};

export function seloStatus(status) {
  const info = STATUS[status] || STATUS.rascunho;
  return `<span class="selo-status" data-tom="${info.tom}">${info.nome}</span>`;
}

export const FORMATO_NOME = { feed: 'Feed', stories: 'Stories', quadrado: 'Quadrado' };

// ---------- Datas ----------

const semana = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' });
const diaMes = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });
const horaMinuto = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });

export function mesmoDia(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function quando(iso) {
  if (!iso) return '';
  const data = new Date(iso);
  const hoje = new Date();
  const amanha = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 1);
  const ontem = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 1);
  const hora = horaMinuto.format(data);
  if (mesmoDia(data, hoje)) return `hoje, ${hora}`;
  if (mesmoDia(data, amanha)) return `amanhã, ${hora}`;
  if (mesmoDia(data, ontem)) return `ontem, ${hora}`;
  return `${semana.format(data).replace('.', '')} ${diaMes.format(data)}, ${hora}`;
}

export function haQuanto(iso) {
  if (!iso) return 'nunca';
  const segundos = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (segundos < 60) return 'agora há pouco';
  if (segundos < 3600) return `há ${Math.round(segundos / 60)} min`;
  if (segundos < 86400) return `há ${Math.round(segundos / 3600)} h`;
  const dias = Math.round(segundos / 86400);
  if (dias <= 1) return 'ontem';
  if (dias < 30) return `há ${dias} dias`;
  return diaMes.format(new Date(iso));
}

// Valor para <input type="datetime-local"> no fuso do computador.
export function paraCampoDataHora(data) {
  const local = new Date(data.getTime() - data.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

export function dataHoraPadrao(horasAFrente = 1) {
  const data = new Date(Date.now() + horasAFrente * 3600_000);
  data.setMinutes(Math.ceil(data.getMinutes() / 15) * 15, 0, 0);
  return paraCampoDataHora(data);
}

// ---------- Notificação ----------

const ICONE_ERRO =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5"/><circle cx="12" cy="16.5" r=".6" fill="currentColor"/></svg>';
const ICONE_OK =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.6 2.6L16 9.6"/></svg>';

let temporizador;
export function notificar(mensagem, tipo = 'info', link = '') {
  const caixa = document.getElementById('notificacao');
  caixa.dataset.tipo = tipo;
  caixa.replaceChildren();
  if (tipo === 'ok' || tipo === 'erro') {
    const icone = document.createElement('span');
    icone.className = `notificacao-icone notificacao-icone-${tipo}`;
    icone.innerHTML = tipo === 'ok' ? ICONE_OK : ICONE_ERRO;
    caixa.append(icone);
  }
  const texto = document.createElement('span');
  texto.textContent = mensagem;
  if (link) {
    const a = document.createElement('a');
    a.href = link;
    if (/^https?:/.test(link)) {
      a.target = '_blank';
      a.rel = 'noopener';
    }
    a.textContent = /^https?:/.test(link) ? 'Abrir post' : 'Ver';
    texto.append(' ', a);
  }
  caixa.append(texto);
  caixa.dataset.visivel = 'true';
  clearTimeout(temporizador);
  temporizador = setTimeout(() => (caixa.dataset.visivel = 'false'), tipo === 'erro' ? 12000 : 6000);
}

// ---------- Ícones ----------

// Ícones de navegação: traço de 2px, cantos arredondados (mesmo estilo do sistema OLT da Netflex).
export const ICONES = {
  inicio: '<path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z"/>',
  criar: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',
  arte: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="m3.5 15 5-4.5 4 3.5 3-2.5 5 4"/><circle cx="15.5" cy="9" r="1.5"/>',
  agenda: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  atividade: '<path d="M4 12h4l2.5-6 3 12 2.5-6H20"/>',
  equipe: '<circle cx="9" cy="9" r="3.2"/><path d="M3.5 19c.6-3 2.8-4.8 5.5-4.8s4.9 1.8 5.5 4.8"/><path d="M15.5 6.2a3 3 0 0 1 0 5.6M17.5 14.6c1.6.6 2.7 2.1 3 4.4"/>',
  configuracoes: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.2M12 18.8V21M4.2 7.5l1.9 1.1M17.9 15.4l1.9 1.1M4.2 16.5l1.9-1.1M17.9 8.6l1.9-1.1"/>',
  conta: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.6 7-5.6s6.2 2 7 5.6"/>',
  sair: '<path d="M14 4h3.5A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5H14"/><path d="m10 8-4 4 4 4"/><path d="M6 12h9"/>',
  recolher: '<path d="m14.5 6-6 6 6 6"/>',
  fixar: '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M9.5 4.5v15"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  fechar: '<path d="M6 6l12 12M18 6 6 18"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  enviar: '<path d="M12 18V6"/><path d="m7 11 5-5 5 5"/><path d="M5 20h14"/>',
  enviarChat: '<path d="M12 19V5"/><path d="m6 11 6-6 6 6"/>',
  ia: '<path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3Z"/>',
  anexar: '<path d="M21.44 11.05 12.25 20.24a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
  historico: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  celular: '<rect x="7" y="3" width="10" height="18" rx="2.2"/><path d="M11 17.5h2"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  seta: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  anterior: '<path d="m14.5 6-6 6 6 6"/>',
  proximo: '<path d="m9.5 6 6 6-6 6"/>',
  lixeira: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
  cadeado: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  baixar: '<path d="M12 4v11"/><path d="M7.5 10.5 12 15l4.5-4.5"/><path d="M5 19.5h14"/>',
};

export function icone(nome, classe = '') {
  return `<svg class="icone ${classe}" viewBox="0 0 24 24" aria-hidden="true">${ICONES[nome] || ''}</svg>`;
}

// Ícones da marca (ícones.pdf), coloridos pela cor do texto via máscara.
export function iconeMarca(nome, classe = '') {
  return `<span class="icone-marca ${classe}" style="--icone: url('/marca/icones/${nome}.svg')" aria-hidden="true"></span>`;
}

// ---------- Diálogos simples ----------

// Pergunta de confirmação com botões nomeados pela ação. Devolve true/false.
export function confirmar({ titulo, texto, acao, perigo = false }) {
  return new Promise((resolve) => {
    const dialogo = document.getElementById('dialogoConfirmar');
    $('[data-titulo]', dialogo).textContent = titulo;
    $('[data-texto]', dialogo).textContent = texto;
    const botao = $('[data-acao]', dialogo);
    botao.textContent = acao;
    botao.classList.toggle('botao-perigo', perigo);
    dialogo.returnValue = '';
    dialogo.showModal();
    dialogo.addEventListener('close', () => resolve(dialogo.returnValue === 'sim'), { once: true });
  });
}

// Pede um texto (motivo, nome…). Devolve o texto ou null se cancelar.
export function perguntar({ titulo, texto, rotulo, acao, obrigatorio = true, valor = '', tipo = 'text' }) {
  return new Promise((resolve) => {
    const dialogo = document.getElementById('dialogoPerguntar');
    $('[data-titulo]', dialogo).textContent = titulo;
    $('[data-texto]', dialogo).textContent = texto || '';
    $('[data-rotulo]', dialogo).textContent = rotulo;
    const campo = $('[data-campo]', dialogo);
    campo.type = tipo;
    campo.value = valor;
    campo.required = obrigatorio;
    $('[data-acao]', dialogo).textContent = acao;
    dialogo.returnValue = '';
    dialogo.showModal();
    campo.focus();
    dialogo.addEventListener('close', () => resolve(dialogo.returnValue === 'sim' ? campo.value.trim() : null), { once: true });
  });
}

// Quanto ainda dá para gerar de arte com IA neste mês. O limite mora no servidor
// (LIMITE_IMAGENS_IA_POR_MES) e vem junto com o status; sem limite, não mostra nada.
export function restantesDeArte(servidor) {
  if (!servidor || !servidor.imagemIa || !servidor.imagemIaLimiteMensal) return null;
  const limite = servidor.imagemIaLimiteMensal;
  const restam = Math.max(limite - (servidor.imagemIaUsoMensal || 0), 0);
  return {
    restam,
    limite,
    nivel: restam === 0 ? 'zero' : restam <= Math.max(Math.round(limite * 0.1), 3) ? 'pouco' : 'ok',
    texto: restam === 0 ? `Acabaram as artes com IA deste mês (${limite}). O limite volta no dia 1º.` : `Restam ${restam} de ${limite} artes com IA neste mês.`,
  };
}

// ---------- Texto da IA ----------

// A IA responde em markdown simples. Aqui viram elementos de verdade (negrito, listas, parágrafos),
// em vez de aparecer "**assim**" na tela. Tudo entra por textContent: nada do que ela escreve vira HTML.
function comNegrito(texto) {
  const pedaco = document.createDocumentFragment();
  for (const parte of texto.split(/(\*\*[^*]+\*\*)/g)) {
    if (!parte) continue;
    if (parte.startsWith('**') && parte.endsWith('**')) {
      const forte = document.createElement('strong');
      forte.textContent = parte.slice(2, -2);
      pedaco.append(forte);
    } else {
      pedaco.append(document.createTextNode(parte));
    }
  }
  return pedaco;
}

export function textoDaIA(texto) {
  const pedaco = document.createDocumentFragment();
  let lista = null;
  for (const linha of String(texto).split('\n')) {
    const crua = linha.trim();
    if (!crua) {
      lista = null;
      continue;
    }
    const numerada = crua.match(/^\d+[.)]\s+(.*)$/);
    const traco = crua.match(/^[-*•]\s+(.*)$/);
    if (numerada || traco) {
      const marcador = numerada ? 'ol' : 'ul';
      if (!lista || lista.localName !== marcador) {
        lista = document.createElement(marcador);
        lista.className = 'ia-lista';
        pedaco.append(lista);
      }
      const item = document.createElement('li');
      item.append(comNegrito((numerada || traco)[1]));
      lista.append(item);
      continue;
    }
    lista = null;
    const paragrafo = document.createElement('p');
    paragrafo.append(comNegrito(crua));
    pedaco.append(paragrafo);
  }
  return pedaco;
}

export function estadoVazio({ iconeDaMarca, titulo, texto, acaoHtml = '' }) {
  return `
    <div class="vazio">
      ${iconeDaMarca ? iconeMarca(iconeDaMarca, 'vazio-icone') : ''}
      <p class="vazio-titulo">${escapar(titulo)}</p>
      <p class="vazio-texto">${escapar(texto)}</p>
      ${acaoHtml}
    </div>`;
}
