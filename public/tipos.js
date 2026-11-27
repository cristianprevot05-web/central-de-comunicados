// Assuntos, tipos de comunicado e opções de visual da Central.
// "sinal" é quantos arcos do ícone de sinal ficam acesos (de 0 a 4): quanto pior a rede, menos arcos.

export const ASSUNTOS = {
  ocorrencia: {
    nome: 'Ocorrências',
    resumo: 'Queda, instabilidade, manutenção e normalização da internet.',
    cta: '👉 Acompanhe as atualizações por aqui e pelo nosso WhatsApp.',
  },
  streaming: {
    nome: 'TV e streaming',
    resumo: 'Globoplay, Telecine, OléTV, Premiere e os outros serviços.',
    cta: '👉 Acompanhe as atualizações por aqui.',
  },
  aviso: {
    nome: 'Avisos',
    resumo: 'Feriados, horário de atendimento e recados para todos os clientes.',
    cta: '👉 Salve este post para consultar depois.',
  },
  promocao: {
    nome: 'Promoções',
    resumo: 'Ofertas, novidades e datas especiais.',
    cta: '👉 Clique no link da bio e simule seu plano agora!',
  },
};

const REGIOES = {
  rotulo: 'Regiões afetadas',
  rotuloUm: 'Região afetada',
  placeholder: 'Digite um bairro e aperte Enter',
  dica: 'Deixe em branco se afetar todos os clientes.',
  emoji: '📍',
};

const SERVICOS = {
  rotulo: 'Serviços afetados',
  rotuloUm: 'Serviço afetado',
  placeholder: 'Digite um serviço e aperte Enter',
  dica: 'Toque num serviço abaixo para adicionar rápido.',
  emoji: '📺',
  sugestoes: ['Globoplay', 'Telecine', 'OléTV', 'Premiere'],
};

const DESTAQUES = {
  rotulo: 'Destaques',
  rotuloUm: 'Destaque',
  placeholder: 'Digite um destaque e aperte Enter',
  dica: 'Frases curtas, uma por destaque. Use só o que a Netflex oferece de verdade.',
  emoji: '✨',
};

export const TIPOS = {
  // ---------- Ocorrências ----------
  rompimento: {
    assunto: 'ocorrencia',
    nome: 'Sem conexão',
    titulo: 'Rompimento de fibra óptica',
    status: 'Em reparo',
    cor: '#FF4D5E',
    sinal: 1,
    emoji: '🚧',
    horarios: ['Início', 'Previsão de normalização'],
    horariosPost: ['Início', 'Previsão'],
    lista: REGIOES,
    descricao:
      'Um **rompimento de fibra óptica** deixou clientes sem conexão nas regiões abaixo. Nossa equipe técnica **já está no local** fazendo o reparo.',
    fechamento: 'Pedimos desculpas pelo transtorno.',
  },
  instabilidade: {
    assunto: 'ocorrencia',
    nome: 'Instabilidade',
    titulo: 'Instabilidade na conexão',
    status: 'Em análise',
    cor: '#FFB020',
    sinal: 2,
    emoji: '⚠️',
    horarios: ['Início', 'Previsão de normalização'],
    horariosPost: ['Início', 'Previsão'],
    lista: REGIOES,
    descricao:
      'Identificamos **lentidão e quedas de conexão** em algumas regiões. Nossa equipe técnica **já está trabalhando** para resolver.',
    fechamento: 'Pedimos desculpas pelo transtorno.',
  },
  manutencao: {
    assunto: 'ocorrencia',
    nome: 'Manutenção',
    titulo: 'Manutenção programada',
    status: 'Programada',
    cor: '#F46414', // laranja da marca
    sinal: 3,
    emoji: '🛠️',
    horarios: ['Início', 'Término previsto'],
    horariosPost: ['Início', 'Término'],
    lista: REGIOES,
    descricao:
      'Vamos fazer uma **manutenção preventiva na rede** para deixar sua conexão mais estável. Durante esse período, **a internet pode ficar indisponível**.',
    fechamento: 'Agradecemos a compreensão.',
  },
  normalizado: {
    assunto: 'ocorrencia',
    nome: 'Normalizado',
    titulo: 'Conexão normalizada',
    status: 'Resolvido',
    cor: '#22D67E',
    sinal: 4,
    emoji: '✅',
    horarios: ['Normalizado às'],
    horariosPost: ['Normalizado'],
    lista: REGIOES,
    descricao:
      'A **conexão já foi restabelecida** nas regiões afetadas. Se você ainda estiver sem acesso, **tire o roteador da tomada, espere 30 segundos e ligue de novo**.',
    fechamento: 'Obrigado pela paciência!',
  },

  // ---------- TV e streaming ----------
  'tv-instavel': {
    assunto: 'streaming',
    nome: 'Instabilidade',
    titulo: 'Instabilidade no streaming',
    status: 'Em análise',
    cor: '#FFB020',
    sinal: 2,
    emoji: '📺',
    horarios: ['Início', 'Previsão de normalização'],
    horariosPost: ['Início', 'Previsão'],
    lista: SERVICOS,
    descricao:
      'Alguns **serviços de streaming estão com instabilidade**. Já estamos falando com o parceiro para **resolver o quanto antes**.',
    fechamento: 'Pedimos desculpas pelo transtorno.',
  },
  'tv-normalizado': {
    assunto: 'streaming',
    nome: 'Normalizado',
    titulo: 'Streaming normalizado',
    status: 'Resolvido',
    cor: '#22D67E',
    sinal: 4,
    emoji: '✅',
    horarios: ['Normalizado às'],
    horariosPost: ['Normalizado'],
    lista: SERVICOS,
    descricao:
      'Os serviços de streaming **voltaram a funcionar normalmente**. Se ainda tiver algum problema, **feche o aplicativo e abra de novo**.',
    fechamento: 'Obrigado pela paciência!',
  },
  'tv-novidade': {
    assunto: 'streaming',
    nome: 'Novidade',
    titulo: 'Novidade no seu streaming',
    status: 'Novidade',
    cor: '#F46414',
    sinal: 4,
    emoji: '🍿',
    rotuloData: 'A partir de',
    horarios: [],
    horariosPost: [],
    lista: { ...SERVICOS, rotulo: 'Serviços', rotuloUm: 'Serviço', dica: 'Toque num serviço abaixo para adicionar rápido.' },
    descricao: '',
    fechamento: 'Bora maratonar?',
  },

  // ---------- Avisos ----------
  atendimento: {
    assunto: 'aviso',
    nome: 'Atendimento',
    titulo: 'Horário de atendimento no feriado',
    status: 'Aviso',
    cor: '#7C8CFF', // azul da marca, clareado para aparecer no fundo marinho
    sinal: 4,
    emoji: '🗓️',
    horarios: ['Abre às', 'Fecha às'],
    horariosPost: ['Abre', 'Fecha'],
    lista: null,
    descricao: 'No feriado, o nosso atendimento funciona em **horário especial**.',
    fechamento: 'Bom feriado!',
  },
  'canal-atendimento': {
    assunto: 'aviso',
    nome: 'Canal de atendimento',
    titulo: 'Comunicado importante',
    status: 'Em análise',
    cor: '#FFB020',
    sinal: 2,
    emoji: '💬',
    horarios: [],
    horariosPost: [],
    lista: null,
    descricao:
      'Informamos que nosso **chat de atendimento está com uma instabilidade no momento**. Durante esse período, nossa **central de atendimento por ligação segue funcionando normalmente** e está disponível para atendê-los. Nossa equipe já está atuando para normalizar o chat o mais rápido possível.',
    fechamento: 'Agradecemos pela compreensão.',
  },
  aviso: {
    assunto: 'aviso',
    nome: 'Aviso geral',
    titulo: 'Comunicado importante',
    status: 'Aviso',
    cor: '#7C8CFF',
    sinal: 4,
    emoji: '📢',
    horarios: [],
    horariosPost: [],
    lista: null,
    descricao: '',
    fechamento: '',
  },

  // ---------- Promoções ----------
  promocao: {
    assunto: 'promocao',
    nome: 'Promoção',
    titulo: 'Promoção especial',
    status: 'Promoção',
    cor: '#F46414',
    sinal: 4,
    emoji: '🔥',
    rotuloData: 'Válida até',
    horarios: [],
    horariosPost: [],
    lista: DESTAQUES,
    descricao: '',
    fechamento: 'Clique no link da bio e simule seu plano agora!',
  },
  novidade: {
    assunto: 'promocao',
    nome: 'Novidade',
    titulo: 'Novidade na Netflex',
    status: 'Novidade',
    cor: '#7C8CFF',
    sinal: 4,
    emoji: '🚀',
    horarios: [],
    horariosPost: [],
    lista: DESTAQUES,
    descricao: '',
    fechamento: 'Fale com a gente e saiba mais!',
  },
  'data-especial': {
    assunto: 'promocao',
    nome: 'Data especial',
    titulo: 'Dia do cliente',
    status: 'Data especial',
    cor: '#F46414',
    sinal: 4,
    emoji: '🧡',
    horarios: [],
    horariosPost: [],
    lista: null,
    descricao: '',
    fechamento: '',
  },
};

export const TIPO_PADRAO = 'rompimento';

export function tiposDoAssunto(assunto) {
  return Object.keys(TIPOS).filter((id) => TIPOS[id].assunto === assunto);
}

// ---------- Opções de visual ----------

export const LEGENDAS = {
  direta: { nome: 'Direta', resumo: 'Curta: o que houve, onde e quando.' },
  proxima: { nome: 'Próxima', resumo: 'Do jeito que a Netflex fala no Instagram, com emojis pontuais.' },
  completa: { nome: 'Completa', resumo: 'Texto inteiro, chamada para ação e hashtags.' },
};

// Os contatos e a marca já vêm na arte; o que dá para ligar e desligar é a frase final.
export const DETALHES = {
  fechamento: { nome: 'Frase final', resumo: 'O recado de encerramento no pé do cartão.' },
};

// Recomendados: comunicados seguem o modelo oficial da Netflex, em Stories, como a equipe já publica;
// promoção fala como os posts de marketing do feed.
export const PADROES_RECOMENDADOS = {
  ocorrencia: { layout: 'alerta', formato: 'stories', legenda: 'proxima', detalhes: { fechamento: true } },
  streaming: { layout: 'alerta', formato: 'stories', legenda: 'proxima', detalhes: { fechamento: true } },
  aviso: { layout: 'alerta', formato: 'stories', legenda: 'proxima', detalhes: { fechamento: true } },
  promocao: { layout: 'normalizado', formato: 'feed', legenda: 'completa', detalhes: { fechamento: true } },
};

// Exemplos usados no assistente para mostrar cada alternativa com conteúdo de verdade.
// O de promoção reaproveita o texto do post de Dia do Cliente do próprio @provedornetflex.
export const EXEMPLOS = {
  ocorrencia: { tipo: 'rompimento', lista: ['Centro', 'Jardim América'], hora1: '14:30', hora2: '18:00' },
  streaming: { tipo: 'tv-instavel', lista: ['Globoplay', 'Telecine'], hora1: '20:10', hora2: '22:00' },
  aviso: { tipo: 'canal-atendimento', lista: [], hora1: '', hora2: '' },
  promocao: {
    tipo: 'data-especial',
    lista: [],
    hora1: '',
    hora2: '',
    data: '2026-09-15',
    descricao:
      'No Dia do Cliente, o nosso obrigado é em tempo real: para quem maratona sem travar, joga sem lag e sabe que pode contar com um suporte humanizado de verdade.',
    fechamento: 'A melhor conexão da nossa rede é com você!',
  },
};

// Ícone de sinal em SVG (ponto + 4 arcos), o mesmo desenho usado no post.
export function iconeSinal(cor, acesos, apagado = 'rgba(14, 22, 36, 0.14)') {
  const cx = 32;
  const cy = 40;
  const abertura = 0.17 * Math.PI;
  const arcos = [9, 16, 23, 30]
    .map((r, i) => {
      const dx = (r * Math.cos(abertura)).toFixed(2);
      const dy = (r * Math.sin(abertura)).toFixed(2);
      const traco = i < acesos ? cor : apagado;
      return `<path d="M${cx - dx} ${cy - dy} A${r} ${r} 0 0 1 ${cx + +dx} ${cy - dy}" stroke="${traco}" />`;
    })
    .join('');
  return `<svg viewBox="0 0 64 46" aria-hidden="true" focusable="false"><g fill="none" stroke-width="4.5" stroke-linecap="butt">${arcos}</g><circle cx="${cx}" cy="${cy}" r="4.5" fill="${cor}" /></svg>`;
}
