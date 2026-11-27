// IA na Central, tudo pela Gemini (uma chave só, GEMINI_API_KEY): legenda e chat (texto, custa
// frações de centavo) e, opcionalmente, uma arte gerada (imagem, custa uns centavos por geração —
// bem menos que vídeo, que a Central não faz).
import { readFile } from 'node:fs/promises';
import { erro } from './_lib.js';
import { admin, urlPublicaImagem } from './_supabase.js';

const MODELO_TEXTO = 'gemini-3.5-flash-lite'; // barato e rápido, sobra para a legenda e a dica curta
const MODELO_CHAT = 'gemini-3.8-flash'; // o chat precisa de repertório: modelo maior, ainda barato
const MODELO_IMAGEM = 'gemini-2.5-flash-image';

// Trava de gasto: a Gemini cobra por imagem (sem plano gratuito para este modelo) e não tem limite
// de conta que a Central possa configurar sozinha, então o limite mensal é da própria Central.
// 0 (ou vazio) = sem limite. Definido em LIMITE_IMAGENS_IA_POR_MES no .env.
export const LIMITE_IMAGENS_MENSAL = Number(process.env.LIMITE_IMAGENS_IA_POR_MES || 0);

export function iaConfigurada() {
  return Boolean(process.env.GEMINI_API_KEY);
}

export function imagemIaConfigurada() {
  return Boolean(process.env.GEMINI_API_KEY);
}

function inicioDoMes() {
  const agora = new Date();
  return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}-01`;
}

export async function usoImagemNoMes() {
  const { data } = await admin().from('uso_ia_imagem').select('contagem').eq('mes', inicioDoMes()).maybeSingle();
  return data?.contagem || 0;
}

async function registrarUsoImagem() {
  await admin().rpc('incrementar_uso_ia_imagem', { p_mes: inicioDoMes() });
}

// Chamada de texto genérica à Gemini — legenda, chat e dica só mudam a voz (systemInstruction) e o
// que perguntam. Devolve o texto e, quando a IA pede uma ferramenta (gerar arte), a chamada dela.
// mensagemVazia é o aviso específico de cada uma para quando a IA não responde nada.
async function chamarGeminiTexto({ systemInstruction, contents, maxOutputTokens, ferramentas, mensagemVazia, modelo = MODELO_TEXTO }) {
  let resposta;
  try {
    resposta = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents,
        generationConfig: { maxOutputTokens },
        ...(ferramentas ? { tools: ferramentas } : {}),
      }),
    });
  } catch (e) {
    console.error('Falha ao chamar a Gemini (texto):', e);
    throw erro(503, 'Sem resposta da IA. Confira a internet do servidor e tente de novo.');
  }
  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw erro(502, dados.error?.message || 'A IA recusou o pedido. Tente de novo em instantes.');
  const partes = dados.candidates?.[0]?.content?.parts || [];
  const texto = partes.find((p) => p.text)?.text?.trim() || '';
  // A parte inteira, e não só o functionCall: ela carrega a assinatura de raciocínio, que a Gemini
  // exige de volta quando a conversa continua depois da ferramenta.
  const chamada = partes.find((p) => p.functionCall) || null;
  if (!texto && !chamada) throw erro(502, mensagemVazia);
  return { texto, chamada };
}

// Resumo da voz da marca (mesma linguagem descrita no PRODUCT.md, a partir dos posts reais do
// @provedornetflex): próxima, animada, com benefícios concretos e chamada para ação no fim.
const VOZ_NETFLEX = `Você escreve legendas de Instagram para a Netflex, um provedor de internet por fibra óptica.

Voz da marca (siga à risca):
- Próxima e animada: fala com "você" e "a gente" (ex.: "Aqui na Netflex, a gente entrega...").
- Fala de benefícios concretos do dia a dia: "maratonar, trabalhar ou jogar", "sem travar", "sem lag".
- Frase de abertura forte, ligada à data ou ao tema do post, com exclamações.
- Emojis pontuais: no começo de blocos (💭, 👉) e no fim de frases (🧡, ⚡, 🚀💙); nunca em excesso.
- Termina com uma chamada para ação (ex.: "Clique no link da bio e simule seu plano agora!").
- Nunca inventa números de clientes, depoimentos, descontos ou promessas que não foram informados na descrição.
- Não usa hashtags: a equipe adiciona as da empresa depois, se quiser.

Escreva só a legenda final, pronta para colar no Instagram: sem explicações antes ou depois, sem aspas ao redor.`;

export async function gerarLegenda({ descricao }) {
  const { texto } = await chamarGeminiTexto({
    systemInstruction: VOZ_NETFLEX,
    contents: [{ role: 'user', parts: [{ text: `Escreva a legenda para este post:\n\n${descricao}` }] }],
    maxOutputTokens: 400,
    mensagemVazia: 'A IA não gerou nada. Tente descrever de outro jeito.',
  });
  return texto;
}

// Gera uma arte no estilo das artes da equipe: render 3D com o mascote (a raposa). Sem texto
// embutido de propósito — IA erra acentuação e poderia inventar preço ou oferta; o texto do post
// entra à parte (legenda, ou por cima da arte num editor).
const ESTILO_IMAGEM = `Arte para um post de Instagram da Netflex, provedor de internet por fibra óptica, no mesmo
estilo das artes da marca: render 3D de filme de animação, iluminação suave e cinematográfica, cores vivas.
Paleta: azul da marca (#2B3DBC) e azul-marinho (#0F2351), com detalhes em laranja (#F46414).

O protagonista é o mascote da Netflex, exatamente o personagem das imagens de referência: uma raposa laranja
antropomórfica, de camisa polo azul com o símbolo da Netflex no peito, calça jeans e tênis claros (pode usar
boné azul). Mantenha o rosto, as cores e as proporções dele. Só deixe o mascote de fora se o pedido for
claramente outra coisa.

Deixe uma área de fundo limpa (sem elementos) para o texto entrar depois. Não escreva nenhum texto,
número, preço ou logotipo na imagem — nada de letras. As referências servem só para mostrar o personagem
e o estilo: não copie o texto, a logo nem a diagramação delas.`;

// O mascote vai como referência em toda geração, para a Gemini manter o mesmo personagem das artes
// da equipe em vez de inventar uma raposa nova a cada vez. Lidas uma vez e guardadas.
const ARQUIVOS_MASCOTE = ['raposa-instabilidade.jpg', 'raposa-normalizado.jpg'].map(
  (nome) => new URL(`../public/marca/artes/${nome}`, import.meta.url),
);
let referenciasMascote = null;

async function mascote() {
  if (!referenciasMascote) {
    try {
      referenciasMascote = await Promise.all(
        ARQUIVOS_MASCOTE.map(async (arquivo) => ({ inlineData: { mimeType: 'image/jpeg', data: (await readFile(arquivo)).toString('base64') } })),
      );
    } catch (e) {
      console.error('Referências do mascote não encontradas; a arte sai sem elas.', e);
      referenciasMascote = [];
    }
  }
  return referenciasMascote;
}

const PROPORCOES = { stories: '9:16', feed: '4:5', quadrado: '1:1' };

// Com referência: a mesma chamada aceita uma imagem da pessoa junto do texto — o modelo edita/
// reinterpreta essa imagem em vez de partir do zero. É o "melhore esta arte" e o "gere parecido com isto".
export async function gerarImagem({ descricao, referencia, formato }) {
  if (LIMITE_IMAGENS_MENSAL > 0 && (await usoImagemNoMes()) >= LIMITE_IMAGENS_MENSAL) {
    throw erro(429, `A Central já gerou ${LIMITE_IMAGENS_MENSAL} artes por IA este mês, o limite combinado para controlar o gasto. Volta mês que vem, ou aumente LIMITE_IMAGENS_IA_POR_MES no servidor.`);
  }
  const partes = [...(await mascote())];
  if (referencia) partes.push({ inlineData: { mimeType: referencia.mimeType, data: referencia.base64 } });
  partes.push({
    text: referencia
      ? `${ESTILO_IMAGEM}\n\nA última imagem é a arte que a pessoa quer usar de base: siga a composição dela. ${descricao ? `Instrução: ${descricao}` : 'Melhore-a, mantendo a ideia original.'}`
      : `${ESTILO_IMAGEM}\n\nO que desenhar: ${descricao}`,
  });
  const proporcao = PROPORCOES[formato];
  let resposta;
  try {
    resposta = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODELO_IMAGEM}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({ contents: [{ parts: partes }], ...(proporcao ? { generationConfig: { imageConfig: { aspectRatio: proporcao } } } : {}) }),
    });
  } catch (e) {
    console.error('Falha ao chamar a Gemini (imagem):', e);
    throw erro(503, 'Sem resposta da IA de imagem. Confira a internet do servidor e tente de novo.');
  }
  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw erro(502, dados.error?.message || 'A IA de imagem recusou o pedido. Tente de novo em instantes.');
  const saida = dados.candidates?.[0]?.content?.parts || [];
  const imagem = saida.find((parte) => parte.inlineData)?.inlineData;
  if (!imagem) throw erro(502, 'A IA não gerou uma imagem dessa vez. Tente descrever de outro jeito.');
  await registrarUsoImagem();
  return { base64: imagem.data, mimeType: imagem.mimeType || 'image/png' };
}

// Dica rápida sobre o post (não é a legenda final, é um empurrão: o que destacar, se um formato
// diferente serviria melhor, um ajuste de tom). Usa o mesmo modelo barato da legenda.
const VOZ_DICA = `Você ajuda a equipe de marketing da Netflex (provedor de internet por fibra óptica) a melhorar um
post antes de publicar. Dado um resumo do que a pessoa já montou, dê no máximo 2 sugestões curtas e concretas
(uma frase cada) — pode ser sobre o texto, o formato (feed, Stories ou quadrado) ou o que destacar mais.
Nunca invente fatos sobre o post. Se estiver tudo bem encaminhado, diga isso em uma frase, sem forçar sugestão.
Responda direto, sem saudação, sem "aqui vão as dicas": só o conteúdo, curto.`;

export async function gerarDica({ contexto }) {
  const { texto } = await chamarGeminiTexto({
    systemInstruction: VOZ_DICA,
    contents: [{ role: 'user', parts: [{ text: `O que já foi montado:\n\n${contexto}` }] }],
    maxOutputTokens: 250,
    mensagemVazia: 'A IA não teve uma dica dessa vez.',
  });
  return texto;
}

// Chat da Central: tanto o balão curto dentro de "Subir arte" quanto a aba "Assistente IA" (página
// inteira, na barra lateral) usam o mesmo endpoint e a mesma voz. Sem memória no servidor: o
// navegador manda o histórico da conversa a cada mensagem.
const VOZ_CHAT = `Você é o assistente de IA da Central de comunicados da Netflex (provedor de internet por
fibra óptica, @provedornetflex). Ajuda a equipe de marketing no dia a dia: ideias de post, legenda,
escolher entre Feed/Stories/Quadrado, revisar o tom, ou explicar como a Central funciona (montar o
comunicado, agenda, aprovação, publicação no Instagram). Às vezes a pessoa anexa uma imagem — pode ser
a arte do post, para você comentar, ou uma referência.

A Central monta comunicados em cima de quatro artes com a raposa mascote: Alerta (queda e
instabilidade), Normalizado (a conexão voltou), Manutenção (serviço programado) e Novidade (promoção,
novidade, data especial). Quem cria escolhe o tipo, escreve título e texto, e a arte sai pronta.

Você também desenha: quando pedirem uma arte, uma imagem ou um post para ver, chame a ferramenta
gerar_arte com uma descrição visual curta da cena (o que aparece, sem texto escrito na imagem) e o
formato pedido. Uma arte por vez; se a pessoa só quer ideias, responda em texto mesmo.

Como responder:
- Em português, direto ao ponto: curto quando a pergunta é curta, lista numerada quando são opções.
- Cada ideia em no máximo duas linhas: o que aparece no post e em que formato. Concreto, pensado para
  um provedor de internet — nada de conselho genérico de rede social. Só detalhe mais se pedirem.
- Nunca repita uma ideia que já apareceu nesta conversa. Pediram mais? Mude o ângulo: educativo,
  bastidor da equipe, humor, engajamento, suporte, data do calendário, bairro atendido, comparação.
- Nunca invente fatos da empresa: número de clientes, preço, plano ou promoção que a pessoa não disse.
- Se a pergunta não tiver relação com a Central nem com marketing de redes sociais, diga isso em uma
  frase e ofereça ajudar com o que a Central faz.`;

const FERRAMENTA_ARTE = {
  name: 'gerar_arte',
  description: 'Desenha uma arte no estilo da Netflex (render 3D com o mascote) para a pessoa ver no chat. Use quando pedirem uma arte, imagem, ilustração ou post para visualizar.',
  parameters: {
    type: 'object',
    properties: {
      descricao: { type: 'string', description: 'A cena a desenhar, em uma frase: o que aparece, onde, o clima. Sem texto escrito na imagem.' },
      formato: { type: 'string', enum: ['stories', 'feed', 'quadrado'], description: 'Formato do post. Use feed se a pessoa não disser.' },
    },
    required: ['descricao'],
  },
};

// Nosso formato interno de mensagem (igual ao da Anthropic, já salvo assim no banco) vira o formato
// da Gemini só na hora de chamar: role 'assistant' → 'model', e cada bloco vira uma "parte".
// As artes que a IA já desenhou viram só uma nota: a imagem em si não volta para o modelo.
function paraParteGemini(bloco) {
  if (bloco.type === 'image') return { inlineData: { mimeType: bloco.source.media_type, data: bloco.source.data } };
  if (bloco.type === 'arte') return { text: `(arte que você desenhou: ${bloco.descricao || 'sem descrição'})` };
  return { text: bloco.text };
}

// A arte feita no chat vai para o mesmo lugar das imagens dos posts e fica guardada por um endereço,
// em vez de trafegar em toda mensagem seguinte da conversa.
export async function guardarArte({ base64, mimeType }, usuarioId) {
  const extensao = (mimeType || 'image/png').split('/')[1] || 'png';
  const caminho = `ia/${usuarioId}/${Date.now()}.${extensao}`;
  const { error } = await admin().storage.from('posts').upload(caminho, Buffer.from(base64, 'base64'), { contentType: mimeType, upsert: false });
  if (error) throw erro(500, 'A arte foi criada, mas não deu para guardar. Tente de novo.');
  return urlPublicaImagem(caminho);
}

// gerarArte: função que desenha de verdade (e cobra do limite do mês). Quando vem, a IA pode pedir
// uma arte; aí a imagem é feita e a conversa volta para a IA escrever a frase que acompanha.
export async function conversar({ mensagens, gerarArte }) {
  const contents = mensagens.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: typeof m.content === 'string' ? [{ text: m.content }] : m.content.map(paraParteGemini),
  }));
  const vazio = 'A IA não respondeu dessa vez. Tente de novo.';
  const primeira = await chamarGeminiTexto({
    modelo: MODELO_CHAT,
    systemInstruction: VOZ_CHAT,
    contents,
    maxOutputTokens: 1200,
    ferramentas: gerarArte ? [{ functionDeclarations: [FERRAMENTA_ARTE] }] : undefined,
    mensagemVazia: vazio,
  });
  if (!primeira.chamada) return { texto: primeira.texto };

  const pedido = primeira.chamada.functionCall.args || {};
  const arte = await gerarArte({ descricao: String(pedido.descricao || '').slice(0, 400), formato: pedido.formato });
  const segunda = await chamarGeminiTexto({
    modelo: MODELO_CHAT,
    systemInstruction: VOZ_CHAT,
    contents: [
      ...contents,
      { role: 'model', parts: [primeira.chamada] },
      { role: 'user', parts: [{ functionResponse: { name: FERRAMENTA_ARTE.name, response: { ok: true, mostrada: true } } }] },
    ],
    maxOutputTokens: 300,
    mensagemVazia: vazio,
  });
  return { texto: segunda.texto || 'Prontinho, aqui está a arte.', arte };
}
