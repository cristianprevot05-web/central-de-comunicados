// Página "Início": o que precisa de você agora, o que vem por aí e atalhos para os comunicados mais comuns.
import { $, STATUS, escapar, estadoVazio, iconeMarca, notificar } from '../nucleo/ui.js';
import { app, ehAdmin, eventos, sb, traduzirErro } from '../nucleo/sessao.js';
import { abrirDetalhes, carregarPessoas, cartaoPost } from './agenda.js';
import { duracao, inicioDa, ocorrenciasAbertas } from '../nucleo/ocorrencias.js';
import { TIPOS, iconeSinal } from '../tipos.js';

const raiz = $('#paginaInicio');
let montado = false;

const ATALHOS = [
  { tipo: 'rompimento', nome: 'Sem conexão', texto: 'Rompimento de fibra', icone: 'fibra-optica' },
  { tipo: 'instabilidade', nome: 'Instabilidade', texto: 'Lentidão e quedas', icone: 'wifi-ok' },
  { tipo: 'manutencao', nome: 'Manutenção', texto: 'Programada na rede', icone: 'manutencao' },
  { tipo: 'normalizado', nome: 'Normalizado', texto: 'Conexão de volta', icone: 'wifi-ok' },
  { tipo: 'canal-atendimento', nome: 'Atendimento', texto: 'Chat ou central fora', icone: 'atendente' },
];

function linhaOcorrencia(post) {
  const lista = post.dados?.estado?.lista || [];
  const onde = lista.length ? lista.slice(0, 3).join(', ') + (lista.length > 3 ? ` e mais ${lista.length - 3}` : '') : 'Todos os clientes';
  const inicio = inicioDa(post);
  const futura = inicio && inicio > new Date();
  // O mesmo sinal de rede do post (quantos arcos acesos): a "cara" da ocorrência, não um ícone genérico.
  const sinal = iconeSinal('#FFFFFF', TIPOS[post.tipo]?.sinal ?? 0, 'rgba(255,255,255,0.35)');
  return `
    <li class="ocorrencia" data-tipo="${escapar(post.tipo)}">
      <span class="ocorrencia-icone">${sinal}</span>
      <button type="button" class="ocorrencia-texto" data-post="${post.id}">
        <strong>${escapar(TIPOS[post.tipo]?.nome || post.titulo)}</strong>
        <span>${escapar(onde)}</span>
      </button>
      <span class="ocorrencia-tempo">${futura ? `começa ${inicio.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : `aberta há ${duracao(inicio)}`}${post.encerramento ? ` · normalizado ${escapar(STATUS[post.encerramento.status].nome.toLowerCase())}` : ''}</span>
      ${acaoOcorrencia(post)}
    </li>`;
}

// Sem normalizado: Encerrar. Com normalizado em rascunho: abrir para terminar. Já enviado: ver o andamento.
function acaoOcorrencia(post) {
  const encerramento = post.encerramento;
  if (!encerramento) return `<a class="botao botao-principal botao-pequeno" href="#encerrar/${post.id}">Encerrar</a>`;
  if (['rascunho', 'reprovado', 'falhou'].includes(encerramento.status)) {
    return `<a class="botao botao-secundario botao-pequeno" href="#criar/${encerramento.id}">Abrir rascunho</a>`;
  }
  return `<button type="button" class="botao botao-secundario botao-pequeno" data-post="${encerramento.id}">Ver</button>`;
}

function saudacao() {
  const hora = new Date().getHours();
  const periodo = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
  return `${periodo}, ${escapar(app.perfil.nome.split(/\s+/)[0])}`;
}

async function desenhar() {
  const admin = ehAdmin();
  const eu = app.perfil.id;
  await carregarPessoas();
  const agora = new Date();
  const semana = new Date(agora.getTime() + 7 * 86400_000).toISOString();
  const [{ data: pendentes, error }, { data: proximos }, { data: publicados }, abertas] = await Promise.all([
    sb().from('posts').select('*').in('status', ['aguardando', 'reprovado', 'falhou', 'no_celular']).order('atualizado_em', { ascending: false }),
    sb().from('posts').select('*').eq('status', 'agendado').lte('agendado_para', semana).order('agendado_para').limit(8),
    sb().from('posts').select('*').eq('status', 'publicado').order('publicado_em', { ascending: false }).limit(5),
    ocorrenciasAbertas().catch(() => []),
  ]);
  if (error) throw new Error(traduzirErro(error));

  const minhas = (pendentes || []).filter((p) =>
    admin ? ['aguardando', 'falhou', 'no_celular'].includes(p.status) || (p.status === 'reprovado' && p.criado_por === eu) : p.criado_por === eu || p.status === 'no_celular',
  );
  const instagram = app.servidor?.instagram;
  const alertas = [];
  if (instagram && !instagram.connected) {
    alertas.push(
      `<p class="faixa-aviso">${instagram.error ? `O Instagram recusou o acesso: ${escapar(instagram.error)}` : 'O Instagram ainda não está conectado no servidor. Dá para montar e agendar posts, mas nada sai até conectar.'} ${admin ? '<a href="#configuracoes">Ver como conectar</a>' : ''}</p>`,
    );
  }
  if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
    alertas.push('<p class="faixa-dica">Ative os avisos neste aparelho para saber na hora quando um post precisa de você. <a href="#conta">Ativar avisos</a></p>');
  }

  raiz.innerHTML = `
    <header class="pagina-cabeca">
      <div>
        <h1 id="inicioTitulo">${saudacao()}</h1>
        <p class="pagina-sub">${minhas.length ? `${minhas.length} ${minhas.length === 1 ? 'coisa precisa' : 'coisas precisam'} de você.` : 'Nada pendente com você agora.'}</p>
      </div>
    </header>
    ${alertas.join('')}
    ${
      abertas.length
        ? `<section class="bloco bloco-ocorrencias" aria-labelledby="blocoAbertas">
            <h2 id="blocoAbertas" class="bloco-titulo">${abertas.length === 1 ? 'Ocorrência aberta' : `${abertas.length} ocorrências abertas`}<span class="bloco-nota">Quando normalizar, toque em Encerrar: o comunicado de volta já sai preenchido.</span></h2>
            <ul class="ocorrencias">${abertas.map(linhaOcorrencia).join('')}</ul>
          </section>`
        : ''
    }
    <div class="inicio-grade">
      <section class="bloco bloco-pendencias" aria-labelledby="blocoPendencias">
        <h2 id="blocoPendencias" class="bloco-titulo">Precisa de você</h2>
        ${
          minhas.length
            ? `<div class="lista-posts">${minhas.map((p) => cartaoPost(p)).join('')}</div>`
            : estadoVazio({
                iconeDaMarca: 'wifi-ok',
                titulo: 'Tudo em dia',
                texto: admin ? 'Nenhum post esperando aprovação, com erro ou para postar pelo celular.' : 'Nenhum post seu precisa de ajuste agora.',
              })
        }
      </section>

      <section class="bloco bloco-atalhos" aria-labelledby="blocoAtalhos">
        <h2 id="blocoAtalhos" class="bloco-titulo">Comunicado rápido</h2>
        <div class="atalhos">
          ${ATALHOS.map(
            (a) => `<a class="atalho" href="#novo/${a.tipo}">${iconeMarca(a.icone, 'atalho-icone')}<span class="atalho-nome">${a.nome}</span><span class="atalho-texto">${a.texto}</span></a>`,
          ).join('')}
          <a class="atalho atalho-arte" href="#artes">${iconeMarca('play', 'atalho-icone')}<span class="atalho-nome">Subir arte</span><span class="atalho-texto">Promoção, data especial…</span></a>
        </div>
      </section>

      <section class="bloco" aria-labelledby="blocoProximos">
        <h2 id="blocoProximos" class="bloco-titulo">Próximos 7 dias <a class="bloco-link" href="#agenda">Ver agenda</a></h2>
        ${
          proximos && proximos.length
            ? `<div class="lista-posts">${proximos.map((p) => cartaoPost(p)).join('')}</div>`
            : estadoVazio({ iconeDaMarca: 'mensagens', titulo: 'Nada agendado', texto: 'Agende posts para a semana e eles saem sozinhos, depois de aprovados.' })
        }
      </section>

      <section class="bloco" aria-labelledby="blocoPublicados">
        <h2 id="blocoPublicados" class="bloco-titulo">Publicados recentemente</h2>
        ${
          publicados && publicados.length
            ? `<div class="lista-posts">${publicados.map((p) => cartaoPost(p)).join('')}</div>`
            : estadoVazio({ iconeDaMarca: 'play', titulo: 'Nada publicado ainda', texto: 'Os posts que saírem pela Central aparecem aqui, com link para o Instagram.' })
        }
      </section>
    </div>`;
}

export async function entrarInicio() {
  if (!montado) {
    montado = true;
    raiz.addEventListener('click', (evento) => {
      const post = evento.target.closest('[data-post]');
      if (post) abrirDetalhes(post.dataset.post);
    });
    const redesenhar = () => {
      if (!raiz.closest('.pagina').hidden) desenhar().catch((e) => notificar(e.message, 'erro'));
    };
    eventos.addEventListener('posts', redesenhar);
    eventos.addEventListener('servidor', redesenhar);
  }
  await desenhar();
}
