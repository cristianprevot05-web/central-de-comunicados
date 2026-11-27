// Desenha o comunicado da Netflex sobre as artes da equipe: um modelo de alerta (laranja) e um de
// normalizado (verde). A arte já traz a marca, o mascote, a moldura e o rodapé; aqui entra só o que
// muda em cada comunicado — título, texto, horários, regiões e frase final — dentro do cartão branco.
// Todas as medidas abaixo são em cima da arte de 1080x1920; o desenho é escalado para o formato.

export const LARGURA = 1080;
const ALTURA_ARTE = 1920;

// "seguro": faixas de cima e de baixo que o Instagram cobre com a própria interface nos Stories.
export const FORMATOS = {
  feed: { nome: 'Feed', proporcao: '4:5', altura: 1350, seguro: [0, 0] },
  stories: { nome: 'Stories', proporcao: '9:16', altura: 1920, seguro: [210, 300] },
  quadrado: { nome: 'Quadrado', proporcao: '1:1', altura: 1080, seguro: [0, 0] },
};

export const LAYOUTS = {
  alerta: { nome: 'Alerta', resumo: 'A arte laranja com a raposa: queda, instabilidade e avisos urgentes.' },
  normalizado: { nome: 'Normalizado', resumo: 'A arte verde com a raposa: quando a conexão volta ao normal.' },
  manutencao: { nome: 'Manutenção', resumo: 'A arte azul com a raposa de capacete: manutenção programada e serviço agendado.' },
  novidade: { nome: 'Novidade', resumo: 'A arte de festa com a raposa comemorando: promoção, novidade e data especial.' },
};

const FONTE = '"Manrope", sans-serif';
const CONDENSADA = '"Anton", "Manrope", sans-serif';

// cobertura: o miolo do cartão, que apaga o texto da arte antes de escrever o do comunicado.
// area: onde o texto novo pode ficar (longe da raposa). mascote: o pedaço da arte onde a raposa
// invade o cartão — ela é recortada e volta por cima do texto. Medidas das artes, em 1080x1920.
export const MODELOS = {
  alerta: {
    arquivo: '/marca/artes/modelo-alerta.webp',
    fundo: '#FFFFFF',
    titulo: '#F4641E',
    texto: '#0F2351',
    rotulo: '#A4582C',
    caixa: '#FFF2E8',
    cobertura: { x: 222, y: 596, l: 690, a: 704 },
    area: { x: 252, y: 638, l: 630, a: 545 },
    mascote: { x: 0, y: 1080, l: 620, a: 244, entra: 'esquerda' },
    fechamentoNaArte: true, // a arte já traz "Agradecemos a compreensão."
  },
  normalizado: {
    arquivo: '/marca/artes/modelo-normalizado.webp',
    fundo: '#EEF3FB',
    titulo: '#1C6EA4',
    texto: '#0F2351',
    rotulo: '#5E6A85',
    caixa: '#E9FBFB',
    cobertura: { x: 204, y: 592, l: 614, a: 846 },
    area: { x: 228, y: 638, l: 462, a: 690 },
    mascote: { x: 620, y: 840, l: 210, a: 610, entra: 'direita' },
  },
  manutencao: {
    arquivo: '/marca/artes/modelo-manutencao.webp',
    fundo: '#4768B3',
    titulo: '#2B3DBC',
    texto: '#0F2351',
    rotulo: '#5E6A85',
    caixa: '#EDF2FE',
    cobertura: { x: 240, y: 330, l: 610, a: 1145 },
    area: { x: 256, y: 352, l: 344, a: 620 },
    mascote: { x: 500, y: 720, l: 370, a: 770, entra: 'direita' },
  },
  novidade: {
    arquivo: '/marca/artes/modelo-novidade.webp',
    fundo: '#E3A079',
    titulo: '#F4641E',
    texto: '#0F2351',
    rotulo: '#A4582C',
    caixa: '#FFF2E8',
    cobertura: { x: 340, y: 404, l: 604, a: 1046 },
    area: { x: 580, y: 430, l: 350, a: 990 },
    mascote: { x: 320, y: 760, l: 280, a: 680, entra: 'esquerda' },
  },
};

// Cada tipo de comunicado combina com uma das artes. É o que a Central sugere ao trocar de tipo;
// a pessoa ainda pode escolher outra na hora.
const ARTE_DO_STATUS = {
  Resolvido: 'normalizado',
  Programada: 'manutencao',
  Novidade: 'novidade',
  Promoção: 'novidade',
  'Data especial': 'novidade',
};

export function layoutDoTipo(tipo) {
  return ARTE_DO_STATUS[tipo.status] || 'alerta';
}

export async function carregarFontes() {
  const amostras = [`400 60px "Anton"`, `500 36px ${FONTE}`, `700 34px ${FONTE}`, `800 56px ${FONTE}`];
  try {
    await Promise.all(amostras.map((fonte) => document.fonts.load(fonte, 'Aáç')));
  } catch {
    // Sem as fontes, o canvas usa as do sistema; o post continua legível.
  }
}

export function carregarImagem(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * dados = {
 *   tipo,                        // TIPOS[...], com cor e sinal (só para a prévia da lista de tipos)
 *   titulo, descricao, fechamento,
 *   campos: [{ rotulo, valor }], // data e horários já formatados
 *   lista: { rotulo, itens },    // regiões, serviços ou destaques
 *   modelos: { alerta, normalizado },  // as artes já carregadas
 *   estilo: { layout, formato, detalhes: { fechamento } },
 * }
 * Devolve { cortado } quando algum texto não coube inteiro.
 */
export function desenharComunicado(canvas, dados, { escala = 1 } = {}) {
  const formato = FORMATOS[dados.estilo.formato] || FORMATOS.feed;
  const W = LARGURA;
  const H = formato.altura;
  const largura = Math.round(W * escala);
  const altura = Math.round(H * escala);
  if (canvas.width !== largura) canvas.width = largura;
  if (canvas.height !== altura) canvas.height = altura;

  const ctx = canvas.getContext('2d');
  ctx.setTransform(escala, 0, 0, escala, 0, 0);
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.letterSpacing = '0px';
  ctx.globalAlpha = 1;
  ctx.imageSmoothingQuality = 'high';

  const chave = LAYOUTS[dados.estilo.layout] ? dados.estilo.layout : 'alerta';
  const modelo = MODELOS[chave];
  const arte = dados.modelos && dados.modelos[chave];
  ctx.fillStyle = modelo.fundo;
  ctx.fillRect(0, 0, W, H);
  if (!arte) return { cortado: false };

  // Stories tem a mesma proporção da arte: ela preenche a tela. Feed e quadrado são mais largos,
  // então a arte entra inteira, centralizada, e as sobras dos lados continuam a própria arte:
  // as colunas da ponta se esticam, então o fundo e a tarja de baixo seguem até a borda.
  const proporcaoParecida = Math.abs(H / W - ALTURA_ARTE / LARGURA) < 0.08;
  const fator = proporcaoParecida ? Math.max(W / LARGURA, H / ALTURA_ARTE) : Math.min(W / LARGURA, H / ALTURA_ARTE);
  const sobraLado = (W - LARGURA * fator) / 2;
  const sobraTopo = (H - ALTURA_ARTE * fator) / 2;
  if (sobraLado > 1) {
    ctx.drawImage(arte, 0, 0, 1, ALTURA_ARTE, 0, sobraTopo, sobraLado + 1, ALTURA_ARTE * fator);
    ctx.drawImage(arte, LARGURA - 1, 0, 1, ALTURA_ARTE, W - sobraLado - 1, sobraTopo, sobraLado + 1, ALTURA_ARTE * fator);
  }
  if (sobraTopo > 1) {
    ctx.drawImage(arte, 0, 0, LARGURA, 1, sobraLado, 0, LARGURA * fator, sobraTopo + 1);
    ctx.drawImage(arte, 0, ALTURA_ARTE - 1, LARGURA, 1, sobraLado, H - sobraTopo - 1, LARGURA * fator, sobraTopo + 1);
  }

  ctx.save();
  ctx.translate(sobraLado, sobraTopo);
  ctx.scale(fator, fator);
  ctx.drawImage(arte, 0, 0, LARGURA, ALTURA_ARTE);

  // O miolo do cartão volta a ser branco: o texto da arte sai, o do comunicado entra. Os cantos
  // acompanham o arredondado do cartão da arte.
  const c = modelo.cobertura;
  arredondado(ctx, c.x, c.y, c.l, c.a, 56);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  const resultado = escreverCartao(ctx, dados, modelo);

  // A raposa volta por cima, no lugar de sempre.
  const m = modelo.mascote;
  ctx.drawImage(recortarMascote(arte, m), m.x, m.y);
  ctx.restore();
  return resultado;
}

// A raposa fica por cima do cartão, então ela é recortada da arte uma vez: o fundo claro do cartão
// (e o texto antigo, que não encosta nela) vira transparente, e só a raposa volta por cima do texto
// novo. O recorte parte da borda por onde ela entra no cartão e vai pegando o que está grudado nela.
const recortes = new WeakMap();

function recortarMascote(arte, m) {
  const guardados = recortes.get(arte) || {};
  const chave = `${m.x},${m.y},${m.l},${m.a}`;
  if (guardados[chave]) return guardados[chave];

  const tela = document.createElement('canvas');
  tela.width = m.l;
  tela.height = m.a;
  const ctx = tela.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(arte, m.x, m.y, m.l, m.a, 0, 0, m.l, m.a);
  const imagem = ctx.getImageData(0, 0, m.l, m.a);
  const pixels = imagem.data;
  const total = m.l * m.a;

  // O cartão é claro e sem cor; a raposa é escura ou colorida.
  const colorido = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const r = pixels[i * 4];
    const g = pixels[i * 4 + 1];
    const b = pixels[i * 4 + 2];
    const luz = 0.299 * r + 0.587 * g + 0.114 * b;
    const cor = Math.max(r, g, b) - Math.min(r, g, b);
    colorido[i] = luz < 195 || cor > 40 ? 1 : 0;
  }

  const daRaposa = espalhar(colorido, m, 1, m.entra === 'esquerda' ? 0 : m.l - 1);
  // Focinho, dentes e brilhos são claros, mas ficam cercados pela raposa: o que não se liga à borda
  // por fora dela continua opaco.
  const foraDaRaposa = espalhar(daRaposa, m, 0, null);
  for (let i = 0; i < total; i++) {
    if (!daRaposa[i] && foraDaRaposa[i]) pixels[i * 4 + 3] = 0;
  }
  ctx.putImageData(imagem, 0, 0);

  guardados[chave] = tela;
  recortes.set(arte, guardados);
  return tela;
}

// Marca tudo que está grudado numa borda e tem o mesmo valor na máscara.
function espalhar(mascara, m, tipo, coluna) {
  const marcado = new Uint8Array(m.l * m.a);
  const fila = [];
  const semear = (i) => {
    if (mascara[i] === tipo && !marcado[i]) {
      marcado[i] = 1;
      fila.push(i);
    }
  };
  if (coluna === null) {
    for (let y = 0; y < m.a; y++) {
      semear(y * m.l);
      semear(y * m.l + m.l - 1);
    }
    for (let x = 0; x < m.l; x++) {
      semear(x);
      semear((m.a - 1) * m.l + x);
    }
  } else {
    for (let y = 0; y < m.a; y++) semear(y * m.l + coluna);
  }
  while (fila.length) {
    const i = fila.pop();
    const x = i % m.l;
    const y = (i - x) / m.l;
    if (x > 0) semear(i - 1);
    if (x < m.l - 1) semear(i + 1);
    if (y > 0) semear(i - m.l);
    if (y < m.a - 1) semear(i + m.l);
  }
  return marcado;
}

// ---------- Conteúdo do cartão ----------

// Tamanhos em ordem: encolhe tudo junto até caber na área do cartão que sobra da raposa.
const DEGRAUS = [1, 0.92, 0.84, 0.76, 0.68, 0.6, 0.54];

function escreverCartao(ctx, d, modelo) {
  const { area } = modelo;
  let plano = null;
  for (const degrau of DEGRAUS) {
    plano = montarPlano(ctx, d, modelo, degrau);
    if (plano.altura <= area.a) break;
  }
  const cortado = plano.altura > area.a;
  // Sobrou espaço: o conteúdo desce um pouco, para não ficar colado no topo do cartão.
  let y = area.y + Math.max((area.a - plano.altura) * 0.35, 0);
  for (const parte of plano.partes) {
    y += parte.antes;
    parte.desenhar(y);
    y += parte.altura;
  }
  return { cortado };
}

function montarPlano(ctx, d, modelo, k) {
  const { area } = modelo;
  const partes = [];
  const titulo = (d.titulo || '').trim().toUpperCase();
  if (titulo) {
    partes.push(
      blocoDeTexto(ctx, titulo, {
        fonte: `400 ${Math.round(54 * k)}px ${CONDENSADA}`,
        cor: modelo.titulo,
        entrelinha: 1.06,
        maxLinhas: 3,
        area,
        antes: 0,
      }),
    );
  }
  const descricao = (d.descricao || '').trim();
  if (descricao) {
    partes.push(
      blocoDeTexto(ctx, descricao, {
        fonte: `700 ${Math.round(36 * k)}px ${FONTE}`,
        cor: modelo.texto,
        entrelinha: 1.32,
        maxLinhas: 9,
        area,
        antes: Math.round(26 * k),
      }),
    );
  }
  // Data e horários entram numa caixa só ("19/09 · 14h30 → 18h00"): no cartão o espaço é curto.
  const campos = d.campos || [];
  if (campos.length) {
    const horarios = campos.slice(1).map((c) => c.valor);
    const valor = [campos[0].valor, horarios.join(' → ')].filter(Boolean).join(' · ');
    partes.push(blocoDeCaixa(ctx, 'QUANDO', valor, modelo, k, area, Math.round(20 * k)));
  }
  if (d.lista && d.lista.itens.length) {
    const rotulo = (d.lista.itens.length === 1 && d.lista.rotuloUm ? d.lista.rotuloUm : d.lista.rotulo).toUpperCase();
    partes.push(blocoDeCaixa(ctx, rotulo, d.lista.itens.join(' • '), modelo, k, area, Math.round(12 * k)));
  }
  const fechamento = (d.fechamento || '').trim();
  if (fechamento && d.estilo.detalhes.fechamento && !modelo.fechamentoNaArte) {
    partes.push(
      blocoDeTexto(ctx, fechamento, {
        fonte: `800 ${Math.round(32 * k)}px ${FONTE}`,
        cor: modelo.texto,
        entrelinha: 1.3,
        maxLinhas: 3,
        area,
        antes: Math.round(30 * k),
      }),
    );
  }
  return { partes, altura: partes.reduce((soma, p) => soma + p.antes + p.altura, 0) };
}

function blocoDeTexto(ctx, texto, { fonte, cor, entrelinha, maxLinhas, area, antes }) {
  ctx.font = fonte;
  const tamanho = Number(fonte.match(/(\d+)px/)[1]);
  const linhas = quebrar(ctx, texto, area.l, maxLinhas);
  const passo = Math.round(tamanho * entrelinha);
  return {
    antes,
    altura: linhas.length * passo,
    desenhar(y) {
      ctx.font = fonte;
      ctx.fillStyle = cor;
      ctx.textAlign = 'center';
      linhas.forEach((linha, i) => ctx.fillText(linha, area.x + area.l / 2, y + i * passo));
      ctx.textAlign = 'left';
    },
  };
}

// Caixa clara com o rótulo em cima e o valor embaixo (NORMALIZADO 11h30, REGIÕES AFETADAS...).
function blocoDeCaixa(ctx, rotulo, valor, modelo, k, area, antes) {
  const fonteRotulo = `700 ${Math.round(19 * k)}px ${FONTE}`;
  const fonteValor = `700 ${Math.round(31 * k)}px ${FONTE}`;
  const recheio = Math.round(18 * k);
  ctx.font = fonteValor;
  const linhas = quebrar(ctx, valor, area.l - recheio * 2, 3);
  const passoValor = Math.round(31 * k * 1.25);
  const altura = recheio * 2 + Math.round(19 * k * 1.3) + linhas.length * passoValor;
  return {
    antes,
    altura,
    desenhar(y) {
      arredondado(ctx, area.x, y, area.l, altura, Math.round(16 * k));
      ctx.fillStyle = modelo.caixa;
      ctx.fill();
      ctx.textAlign = 'left';
      ctx.font = fonteRotulo;
      ctx.fillStyle = modelo.rotulo;
      ctx.letterSpacing = '0.06em';
      ctx.fillText(rotulo, area.x + recheio, y + recheio);
      ctx.letterSpacing = '0px';
      ctx.font = fonteValor;
      ctx.fillStyle = modelo.texto;
      linhas.forEach((linha, i) => ctx.fillText(linha, area.x + recheio, y + recheio + Math.round(19 * k * 1.3) + i * passoValor));
    },
  };
}

function quebrar(ctx, texto, largura, maxLinhas) {
  const linhas = [];
  for (const paragrafo of String(texto).split('\n')) {
    let linha = '';
    for (const palavra of paragrafo.split(/\s+/).filter(Boolean)) {
      const tentativa = linha ? `${linha} ${palavra}` : palavra;
      if (ctx.measureText(tentativa).width <= largura || !linha) {
        linha = tentativa;
        continue;
      }
      linhas.push(linha);
      linha = palavra;
      if (linhas.length === maxLinhas) break;
    }
    if (linhas.length === maxLinhas) break;
    if (linha) linhas.push(linha);
  }
  if (linhas.length > maxLinhas) linhas.length = maxLinhas;
  return linhas;
}

function arredondado(ctx, x, y, largura, altura, raio) {
  const r = Math.min(raio, largura / 2, altura / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + largura, y, x + largura, y + altura, r);
  ctx.arcTo(x + largura, y + altura, x, y + altura, r);
  ctx.arcTo(x, y + altura, x, y, r);
  ctx.arcTo(x, y, x + largura, y, r);
  ctx.closePath();
}
