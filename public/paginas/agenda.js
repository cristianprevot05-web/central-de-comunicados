// Página "Agenda": calendário do mês, lista do dia e o detalhe de cada post com as ações da equipe.
import { $, $$, STATUS, escapar, estadoVazio, confirmar, icone, iconeMarca, mesmoDia, notificar, paraCampoDataHora, perguntar, quando, seloStatus, haQuanto } from '../nucleo/ui.js';
import { acaoPost, apagarImagens, app, ehAdmin, eventos, sb, traduzirErro, urlImagem } from '../nucleo/sessao.js';
import { resumoDestino, revisar, textoLink } from '../nucleo/revisao.js';
import { abreOcorrencia, duracao, encerramentos, fimDa, inicioDa } from '../nucleo/ocorrencias.js';
import { TIPOS, iconeSinal } from '../tipos.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const FILTROS = {
  todos: { nome: 'Todos', status: null },
  aguardando: { nome: 'Esperando aprovação', status: ['aguardando'] },
  agendado: { nome: 'Agendados', status: ['agendado', 'publicando'] },
  publicado: { nome: 'Publicados', status: ['publicado'] },
  rascunho: { nome: 'Rascunhos', status: ['rascunho', 'reprovado'] },
  problema: { nome: 'Com problema', status: ['falhou', 'no_celular'] },
};

const raiz = $('#paginaAgenda');
const dialogo = $('#dialogoPost');
let posts = [];
let pessoas = new Map();
let mes = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let diaEscolhido = new Date();
let filtro = 'todos';
let montado = false;
let postAberto = null;

// ---------- Dados ----------

export async function carregarPessoas() {
  const { data } = await sb().from('perfis').select('id, nome, papel');
  pessoas = new Map((data || []).map((p) => [p.id, p]));
  return pessoas;
}

export const nomeDe = (id) => (id && pessoas.get(id)?.nome) || 'Alguém';

async function carregarPosts() {
  const desde = new Date(mes.getFullYear(), mes.getMonth() - 1, 1).toISOString();
  const { data, error } = await sb()
    .from('posts')
    .select('*')
    .neq('status', 'cancelado')
    .or(`status.in.(rascunho,aguardando,reprovado,agendado,publicando,falhou,no_celular),criado_em.gte.${desde},agendado_para.gte.${desde},publicado_em.gte.${desde}`)
    .order('agendado_para', { ascending: true, nullsFirst: false })
    .limit(800);
  if (error) throw new Error(traduzirErro(error));
  posts = data || [];
}

const dataDoPost = (post) => (post.publicado_em ? new Date(post.publicado_em) : post.agendado_para ? new Date(post.agendado_para) : null);
const passaFiltro = (post) => !FILTROS[filtro].status || FILTROS[filtro].status.includes(post.status);

// ---------- Desenho ----------

function montar() {
  raiz.innerHTML = `
    <header class="pagina-cabeca">
      <div>
        <h1>Agenda</h1>
        <p class="pagina-sub">O que vai sair, o que espera aprovação e o que já foi para o Instagram.</p>
      </div>
      <div class="pagina-acoes">
        <a class="botao botao-secundario" href="#artes">${icone('arte')}Subir arte</a>
        <a class="botao botao-principal" href="#criar">${icone('criar')}Novo comunicado</a>
      </div>
    </header>
    <div class="agenda">
      <section class="agenda-calendario" aria-label="Calendário">
        <div class="agenda-barra">
          <div class="agenda-mes">
            <button type="button" class="botao-icone-simples" data-mes="-1" aria-label="Mês anterior">${icone('anterior')}</button>
            <h2 data-titulo-mes aria-live="polite"></h2>
            <button type="button" class="botao-icone-simples" data-mes="1" aria-label="Próximo mês">${icone('proximo')}</button>
            <button type="button" class="botao botao-secundario botao-pequeno" data-hoje>Hoje</button>
          </div>
          <div class="agenda-filtros" role="radiogroup" aria-label="Mostrar">
            ${Object.entries(FILTROS)
              .map(
                ([id, f]) => `<label class="filtro"><input type="radio" name="agenda-filtro" value="${id}" class="visualmente-oculto" ${id === filtro ? 'checked' : ''}><span>${f.nome}<b data-conta-filtro="${id}"></b></span></label>`,
              )
              .join('')}
          </div>
        </div>
        <div class="calendario" data-calendario></div>
      </section>
      <aside class="agenda-dia" data-dia aria-live="polite"></aside>
    </div>`;

  raiz.addEventListener('click', (evento) => {
    const mudar = evento.target.closest('[data-mes]');
    const hoje = evento.target.closest('[data-hoje]');
    const dia = evento.target.closest('[data-dia-data]');
    const post = evento.target.closest('[data-post]');
    if (post) {
      abrirDetalhes(post.dataset.post);
      return;
    }
    if (mudar) {
      mes = new Date(mes.getFullYear(), mes.getMonth() + Number(mudar.dataset.mes), 1);
      recarregar();
    } else if (hoje) {
      mes = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
      diaEscolhido = new Date();
      recarregar();
    } else if (dia) {
      diaEscolhido = new Date(dia.dataset.diaData);
      desenhar();
    }
  });
  raiz.addEventListener('change', (evento) => {
    if (evento.target.name !== 'agenda-filtro') return;
    filtro = evento.target.value;
    desenhar();
  });
}

function itemCalendario(post) {
  const data = dataDoPost(post);
  const hora = data ? data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
  return `<button type="button" class="cal-item" data-post="${post.id}" data-tom="${STATUS[post.status].tom}" title="${escapar(`${STATUS[post.status].nome}: ${post.titulo}`)}">
    <span class="cal-item-hora">${hora}</span><span class="cal-item-titulo">${escapar(post.titulo || 'Sem nome')}</span></button>`;
}

function desenharCalendario() {
  $('[data-titulo-mes]', raiz).textContent = `${MESES[mes.getMonth()]} de ${mes.getFullYear()}`;
  const primeiro = new Date(mes.getFullYear(), mes.getMonth(), 1);
  const inicio = new Date(primeiro);
  inicio.setDate(1 - primeiro.getDay());
  const hoje = new Date();
  const celulas = [];
  for (let i = 0; i < 42; i++) {
    const dia = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + i);
    if (i === 35 && dia.getMonth() !== mes.getMonth()) break;
    const doDia = posts.filter((p) => passaFiltro(p) && dataDoPost(p) && mesmoDia(dataDoPost(p), dia));
    const mostrar = doDia.slice(0, 3).map(itemCalendario).join('');
    const extra = doDia.length > 3 ? `<span class="cal-mais">+${doDia.length - 3}</span>` : '';
    celulas.push(`
      <div class="cal-dia" data-fora="${dia.getMonth() !== mes.getMonth()}" data-hoje="${mesmoDia(dia, hoje)}" data-escolhido="${mesmoDia(dia, diaEscolhido)}">
        <button type="button" class="cal-numero" data-dia-data="${dia.toISOString()}" aria-label="${dia.getDate()} de ${MESES[dia.getMonth()]}${doDia.length ? `, ${doDia.length} post${doDia.length > 1 ? 's' : ''}` : ''}">${dia.getDate()}</button>
        <div class="cal-itens">${mostrar}${extra}</div>
      </div>`);
  }
  $('[data-calendario]', raiz).innerHTML = `
    <div class="cal-semana" aria-hidden="true">${DIAS.map((d) => `<span>${d}</span>`).join('')}</div>
    <div class="cal-grade">${celulas.join('')}</div>`;
  for (const id of Object.keys(FILTROS)) {
    const n = FILTROS[id].status ? posts.filter((p) => FILTROS[id].status.includes(p.status)).length : 0;
    $(`[data-conta-filtro="${id}"]`, raiz).textContent = n ? ` ${n}` : '';
  }
}

export function cartaoPost(post, { mostrarQuando = true } = {}) {
  const imagem = post.imagens && post.imagens[0] ? `<img src="${urlImagem(post.imagens[0])}" alt="" loading="lazy">` : iconeMarca('mensagens');
  const data = dataDoPost(post);
  return `
    <button type="button" class="cartao-post" data-post="${post.id}" data-formato="${post.formato}">
      <span class="cartao-post-imagem">${imagem}</span>
      <span class="cartao-post-texto">
        <span class="cartao-post-titulo">${escapar(post.titulo || 'Sem nome')}</span>
        <span class="cartao-post-meta">${resumoDestino(post)}${mostrarQuando && data ? ` · ${quando(data.toISOString())}` : ''} · ${escapar(nomeDe(post.criado_por))}</span>
        ${seloStatus(post.status)}
      </span>
    </button>`;
}

function desenharDia() {
  const doDia = posts.filter((p) => passaFiltro(p) && dataDoPost(p) && mesmoDia(dataDoPost(p), diaEscolhido));
  const semData = posts.filter((p) => passaFiltro(p) && !dataDoPost(p));
  const titulo = diaEscolhido.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  $('[data-dia]', raiz).innerHTML = `
    <h2 class="agenda-dia-titulo">${titulo.charAt(0).toUpperCase()}${titulo.slice(1)}</h2>
    ${
      doDia.length
        ? `<div class="lista-posts">${doDia.map((p) => cartaoPost(p)).join('')}</div>`
        : estadoVazio({ iconeDaMarca: 'play', titulo: 'Nada neste dia', texto: 'Escolha outro dia no calendário ou crie um post para esta data.' })
    }
    ${
      semData.length
        ? `<h3 class="agenda-dia-subtitulo">Sem data marcada</h3><div class="lista-posts">${semData.map((p) => cartaoPost(p, { mostrarQuando: false })).join('')}</div>`
        : ''
    }`;
}

function desenhar() {
  desenharCalendario();
  desenharDia();
}

async function recarregar() {
  try {
    await carregarPosts();
  } catch (e) {
    notificar(e.message, 'erro');
  }
  desenhar();
}

// ---------- Detalhe do post ----------

async function historico(postId) {
  if (!ehAdmin()) return '';
  const { data } = await sb().from('atividades').select('*').eq('alvo_id', postId).order('criado_em', { ascending: true }).limit(50);
  if (!data || !data.length) return '';
  return `
    <details class="historico">
      <summary>Histórico (${data.length})</summary>
      <ol>${data.map((a) => `<li><strong>${escapar(a.ator_nome || 'Agenda automática')}</strong> ${escapar(a.acao)} <span>${quando(a.criado_em)}</span></li>`).join('')}</ol>
    </details>`;
}

function botoesDoPost(post, { podeEncerrar = false } = {}) {
  const admin = ehAdmin();
  const autor = post.criado_por === app.perfil.id;
  const podeMexer = admin || autor;
  const b = [];
  const botao = (acao, texto, estilo = 'secundario') => b.push(`<button type="button" class="botao botao-${estilo}" data-acao-post="${acao}">${texto}</button>`);
  switch (post.status) {
    case 'aguardando':
      if (podeMexer) botao('cancelar', 'Cancelar envio');
      if (admin) {
        botao('reprovar', 'Pedir ajustes');
        botao('aprovar', post.agendado_para ? 'Revisar e aprovar' : 'Revisar e publicar', 'principal');
      }
      break;
    case 'agendado':
      if (podeMexer) botao('cancelar', 'Cancelar agendamento');
      if (admin) {
        botao('reagendar', 'Mudar horário');
        botao('publicar-agora', 'Publicar agora', 'principal');
      }
      break;
    case 'rascunho':
    case 'reprovado':
    case 'falhou':
      if (podeMexer) {
        botao('excluir', 'Excluir', 'fantasma-perigo');
        botao('editar', 'Editar');
        if (admin) {
          botao('reagendar', post.status === 'falhou' ? 'Reagendar' : 'Agendar');
          botao('publicar-agora', post.status === 'falhou' ? 'Tentar de novo agora' : 'Publicar agora', 'principal');
        } else {
          botao('enviar', 'Enviar para aprovação', 'principal');
        }
      }
      break;
    case 'no_celular':
      botao('marcar-publicado', 'Já postei');
      b.push(`<a class="botao botao-${podeEncerrar ? 'secundario' : 'principal'}" href="#celular/${post.id}">${icone('celular')}Postar pelo celular</a>`);
      break;
    case 'publicado':
      if (post.permalink) b.push(`<a class="botao botao-${podeEncerrar ? 'secundario' : 'principal'}" href="${escapar(post.permalink)}" target="_blank" rel="noopener">Abrir no Instagram</a>`);
      break;
    default:
      break;
  }
  if (podeEncerrar) b.push(`<a class="botao botao-principal" href="#encerrar/${post.id}">Encerrar ocorrência</a>`);
  return b.join('');
}

export async function abrirDetalhes(id) {
  const { data: post, error } = await sb().from('posts').select('*').eq('id', id).maybeSingle();
  if (error || !post) {
    notificar(error ? traduzirErro(error) : 'Post não encontrado. Ele pode ter sido excluído.', 'erro');
    return;
  }
  if (!pessoas.size) await carregarPessoas();
  postAberto = post;
  // Ocorrência: aberta ou já encerrada por um comunicado de normalizado (e em quanto tempo).
  const encerramento = abreOcorrencia(post) ? (await encerramentos().catch(() => new Map())).get(post.id) : null;
  const encerrada = post.dados?.encerra ? (await sb().from('posts').select('*').eq('id', post.dados.encerra).maybeSingle()).data : null;
  const noAr = ['publicado', 'no_celular'].includes(post.status);
  let linhaOcorrencia = null;
  if (encerramento) {
    linhaOcorrencia = [
      'Ocorrência',
      encerramento.status === 'publicado'
        ? `Encerrada · reparo em ${duracao(inicioDa(post), fimDa(encerramento))} <button type="button" class="link" data-ver-post="${encerramento.id}">ver normalizado</button>`
        : `Normalizado ${escapar(STATUS[encerramento.status].nome.toLowerCase())} <button type="button" class="link" data-ver-post="${encerramento.id}">ver</button>`,
    ];
  } else if (abreOcorrencia(post) && noAr) {
    // O mesmo sinal do post, para reforçar visualmente a gravidade sem só repetir texto.
    const sinal = iconeSinal('#F46414', TIPOS[post.tipo]?.sinal ?? 0, 'rgba(15, 35, 81, 0.15)');
    linhaOcorrencia = ['Ocorrência', `<span class="detalhe-sinal">${sinal}</span>Aberta há ${duracao(inicioDa(post))}`];
  }
  const linhas = [
    ['Criado por', `${escapar(nomeDe(post.criado_por))} · ${haQuanto(post.criado_em)}`],
    post.agendado_para && post.status !== 'publicado' ? ['Quando', quando(post.agendado_para)] : null,
    post.aprovado_por ? ['Aprovado por', `${escapar(nomeDe(post.aprovado_por))} · ${haQuanto(post.aprovado_em)}`] : null,
    post.publicado_em ? ['Publicado', `${quando(post.publicado_em)}${post.publicado_por ? ` · ${escapar(nomeDe(post.publicado_por))}` : ''}`] : null,
    post.link ? ['Link do Story', `<a href="${escapar(post.link)}" target="_blank" rel="noopener">${textoLink(post.link)}</a>`] : null,
    linhaOcorrencia,
    encerrada
      ? ['Encerra', `<button type="button" class="link" data-ver-post="${encerrada.id}">${escapar(encerrada.titulo)}</button>${post.status === 'publicado' ? ` · reparo em ${duracao(inicioDa(encerrada), fimDa(post))}` : ''}`]
      : null,
  ].filter(Boolean);
  const imagens = (post.imagens || []).map((c, i) => `<img src="${urlImagem(c)}" alt="Imagem ${i + 1}" loading="lazy">`).join('');
  $('#dialogoPostConteudo').innerHTML = `
    <header class="detalhe-cabeca">
      <div>
        <h2 id="dialogoPostTitulo">${escapar(post.titulo || 'Sem nome')}</h2>
        <p class="detalhe-meta">${seloStatus(post.status)} <span>${resumoDestino(post)}</span></p>
      </div>
      <button type="button" class="botao-icone-simples" data-fechar aria-label="Fechar">${icone('fechar')}</button>
    </header>
    ${post.status === 'reprovado' && post.motivo ? `<p class="faixa-aviso">Pediram ajustes: “${escapar(post.motivo)}”</p>` : ''}
    ${post.status === 'falhou' && post.erro ? `<p class="faixa-aviso faixa-perigo">Não publicou: ${escapar(post.erro)}</p>` : ''}
    <div class="detalhe-corpo">
      <div class="detalhe-imagens" data-formato="${post.formato}">${imagens || '<p class="dica">Sem imagem salva.</p>'}</div>
      <div class="detalhe-info">
        <dl class="detalhe-lista">${linhas.map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join('')}</dl>
        ${post.formato !== 'stories' && post.legenda ? `<div class="detalhe-legenda"><span class="rotulo">Legenda</span><p>${escapar(post.legenda)}</p></div>` : ''}
        ${await historico(post.id)}
      </div>
    </div>
    <footer class="dialogo-acoes detalhe-acoes">${botoesDoPost(post, { podeEncerrar: abreOcorrencia(post) && noAr && !encerramento })}</footer>`;
  if (!dialogo.open) dialogo.showModal();
}

async function executarAcao(acao) {
  const post = postAberto;
  if (!post) return;
  try {
    if (acao === 'editar') {
      dialogo.close();
      location.hash = post.origem === 'arte' ? `#artes/${post.id}` : `#criar/${post.id}`;
      return;
    }
    if (acao === 'excluir') {
      const ok = await confirmar({ titulo: 'Excluir este post?', texto: `“${post.titulo}” e as imagens dele somem da Central. Isso não pode ser desfeito.`, acao: 'Excluir', perigo: true });
      if (!ok) return;
      const { error } = await sb().from('posts').delete().eq('id', post.id);
      if (error) throw new Error(traduzirErro(error));
      apagarImagens(post.imagens).catch(() => {});
      dialogo.close();
      notificar('Post excluído.');
    } else if (acao === 'aprovar') {
      const ok = await revisar({
        imagens: post.imagens.map(urlImagem),
        formato: post.formato,
        perfil: app.equipe.contatos?.instagram,
        agendadoPara: post.agendado_para && new Date(post.agendado_para) > new Date() ? post.agendado_para : null,
        legenda: post.legenda,
        checagem: 'As informações do post estão certas.',
        acao: post.agendado_para && new Date(post.agendado_para) > new Date() ? 'Aprovar e agendar' : 'Aprovar e publicar',
      });
      if (!ok) return;
      const { resultado } = await acaoPost(post.id, 'aprovar');
      if (!resultado) notificar(`Aprovado e agendado para ${quando(post.agendado_para)}.`, 'ok');
      else if (resultado.status === 'publicado') notificar('Aprovado e publicado.', 'ok', resultado.permalink);
      else if (resultado.status === 'no_celular') notificar('Aprovado. O Story com link foi para o celular.', 'ok', `#celular/${post.id}`);
      else notificar(`Aprovado, mas não publicou: ${resultado.erro || ''}`, 'erro');
    } else if (acao === 'reprovar') {
      const motivo = await perguntar({ titulo: 'Pedir ajustes', texto: 'Quem criou recebe o aviso com o seu recado.', rotulo: 'O que precisa mudar?', acao: 'Enviar recado' });
      if (motivo === null) return;
      await acaoPost(post.id, 'reprovar', { motivo });
      notificar('Recado enviado para quem criou.', 'ok');
    } else if (acao === 'reagendar') {
      const sugestao = post.agendado_para && new Date(post.agendado_para) > new Date() ? paraCampoDataHora(new Date(post.agendado_para)) : paraCampoDataHora(new Date(Date.now() + 3600_000));
      const valor = await perguntar({ titulo: 'Dia e hora da publicação', texto: 'Horário de Brasília. O post sai sozinho nessa hora.', rotulo: 'Quando publicar', acao: 'Agendar', tipo: 'datetime-local', valor: sugestao });
      if (!valor) return;
      await acaoPost(post.id, 'agendar', { agendadoPara: new Date(valor).toISOString() });
      notificar(`Agendado para ${quando(new Date(valor).toISOString())}.`, 'ok');
    } else if (acao === 'publicar-agora') {
      const ok = await revisar({ imagens: post.imagens.map(urlImagem), formato: post.formato, perfil: app.equipe.contatos?.instagram, agendadoPara: null, legenda: post.legenda, checagem: 'As informações do post estão certas.' });
      if (!ok) return;
      const { resultado } = await acaoPost(post.id, 'publicar-agora');
      if (resultado.status === 'publicado') notificar('Publicado no Instagram.', 'ok', resultado.permalink);
      else if (resultado.status === 'no_celular') notificar('O Story com link foi para o celular.', 'ok', `#celular/${post.id}`);
      else notificar(`Não foi publicado. ${resultado.erro || ''}`, 'erro');
    } else if (acao === 'cancelar') {
      const ok = await confirmar({ titulo: 'Cancelar o envio?', texto: 'O post volta a ser rascunho e sai da fila. Dá para editar e enviar de novo.', acao: 'Cancelar envio' });
      if (!ok) return;
      await acaoPost(post.id, 'cancelar');
      notificar('Envio cancelado. O post voltou a ser rascunho.');
    } else if (acao === 'enviar') {
      const agendadoPara = post.agendado_para && new Date(post.agendado_para) > new Date() ? post.agendado_para : null;
      await acaoPost(post.id, 'enviar', { agendadoPara });
      notificar('Enviado para aprovação. Os administradores foram avisados.', 'ok');
    } else if (acao === 'marcar-publicado') {
      await acaoPost(post.id, 'marcar-publicado');
      notificar('Marcado como publicado.', 'ok');
    }
    eventos.dispatchEvent(new Event('posts'));
    if (dialogo.open) await abrirDetalhes(post.id);
  } catch (e) {
    notificar(e.message, 'erro');
  }
}

dialogo.addEventListener('click', (evento) => {
  if (evento.target === dialogo || evento.target.closest('[data-fechar]')) {
    dialogo.close();
    return;
  }
  const outro = evento.target.closest('[data-ver-post]');
  if (outro) {
    abrirDetalhes(outro.dataset.verPost);
    return;
  }
  const botao = evento.target.closest('[data-acao-post]');
  if (botao) executarAcao(botao.dataset.acaoPost);
});
dialogo.addEventListener('close', () => {
  postAberto = null;
  if (/^#agenda\/.+/.test(location.hash)) history.replaceState(null, '', '#agenda');
});

// ---------- Entrada na página ----------

export async function entrarAgenda(parametro) {
  if (!montado) {
    montado = true;
    montar();
    eventos.addEventListener('posts', () => {
      if (!raiz.closest('.pagina').hidden) recarregar();
    });
  }
  await carregarPessoas();
  await recarregar();
  if (parametro) {
    const post = posts.find((p) => p.id === parametro);
    const data = post && dataDoPost(post);
    if (data) {
      diaEscolhido = data;
      mes = new Date(data.getFullYear(), data.getMonth(), 1);
      await recarregar();
    }
    await abrirDetalhes(parametro);
  }
}
