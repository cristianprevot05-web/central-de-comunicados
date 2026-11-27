// Página "Configurações": contatos que vão nos posts, visual padrão por assunto e conexão com o Instagram.
// Valem para a equipe toda; só administradores mudam.
import { $, escapar, notificar } from '../nucleo/ui.js';
import { ASSUNTOS, LEGENDAS } from '../tipos.js';
import { FORMATOS, LAYOUTS } from '../render.js';
import { CONTATOS_PADRAO, app, carregarStatusServidor, ehAdmin, eventos, salvarConfiguracaoEquipe } from '../nucleo/sessao.js';
import { abrirAssistenteVisual } from './criar.js';

const raiz = $('#paginaConfiguracoes');
let montado = false;

const CAMPOS = [
  { id: 'whatsapp', rotulo: 'WhatsApp', dica: 'Aparece no rodapé dos posts e na legenda.', tipo: 'tel' },
  { id: 'site', rotulo: 'Site', dica: 'Sem “https://”. Ex.: internetflex.com.br', tipo: 'text' },
  { id: 'instagram', rotulo: 'Perfil do Instagram', dica: 'Sem o @.', tipo: 'text' },
  { id: 'recado', rotulo: 'Recado do rodapé do comunicado', dica: 'A frase do meio no rodapé do modelo oficial.', tipo: 'text' },
  { id: 'hashtags', rotulo: 'Hashtags da legenda completa', dica: 'Só entram quando a legenda é do estilo “Completa”.', tipo: 'text' },
];

function resumoPadroes() {
  const padroes = app.equipe.padroes?.assuntos;
  if (!padroes) return '<p class="dica">A equipe ainda usa o visual recomendado para todos os assuntos.</p>';
  return `<ul class="resumo-padroes">${Object.entries(ASSUNTOS)
    .map(([id, assunto]) => {
      const p = padroes[id];
      if (!p) return '';
      return `<li><strong>${assunto.nome}</strong><span>${(LAYOUTS[p.layout] || { nome: 'Layout antigo' }).nome} · ${FORMATOS[p.formato].nome} ${FORMATOS[p.formato].proporcao} · legenda ${LEGENDAS[p.legenda].nome.toLowerCase()}</span></li>`;
    })
    .join('')}</ul>`;
}

function blocoInstagram() {
  const status = app.servidor;
  if (!status) return '<p class="dica">Verificando…</p>';
  if (status.instagram.connected) {
    return `<p class="status-linha" data-estado="ok"><span class="status-ponto"></span>Conectado como <strong>@${escapar(status.instagram.username)}</strong>.</p>
      <p class="dica">O token do Instagram vence a cada 60 dias. Quem cuida do servidor renova com <code>npm run renovar-token</code> (passo a passo no README).</p>`;
  }
  return `<p class="status-linha" data-estado="${status.instagram.error ? 'erro' : 'desligado'}"><span class="status-ponto"></span>${status.instagram.error ? `O Instagram recusou o acesso: ${escapar(status.instagram.error)}` : 'Ainda não conectado.'}</p>
    <p class="dica">A conexão é feita no servidor, pelo token da API oficial da Meta: veja “Conectar o Instagram” no README. Enquanto isso, dá para montar, aprovar e agendar; os posts saem quando conectar.</p>`;
}

function blocoIA() {
  const status = app.servidor;
  if (!status) return '<p class="dica">Verificando…</p>';
  const linha = (ligado, textoLigado, textoDesligado) =>
    `<p class="status-linha" data-estado="${ligado ? 'ok' : 'desligado'}"><span class="status-ponto"></span>${ligado ? textoLigado : textoDesligado}</p>`;
  return `
    ${linha(status.ia, 'Legenda com IA ligada.', 'Legenda com IA desligada.')}
    <p class="dica">Sugere um rascunho de legenda no tom da Netflex a partir de uma frase curta, em “Subir arte”. Custa frações de centavo; usa a mesma <code>GEMINI_API_KEY</code> de “Gerar arte com IA”, logo abaixo.</p>
    ${linha(status.imagemIa, 'Gerar arte com IA ligado.', 'Gerar arte com IA desligado.')}
    <p class="dica">Cria uma ilustração a partir de uma descrição, em “Subir arte”. Custa alguns centavos por imagem; para ligar, defina <code>GEMINI_API_KEY</code> no servidor. Vídeo por IA não existe na Central — custa bem mais e o Instagram trata como um tipo de post à parte.</p>
    ${
      status.imagemIaLimiteMensal
        ? `<p class="dica">Limite combinado: <strong>${status.imagemIaUsoMensal} de ${status.imagemIaLimiteMensal}</strong> artes geradas este mês. Passou disso, a Central recusa novos pedidos até o mês seguinte, sem gastar nada. Para mudar, defina <code>LIMITE_IMAGENS_IA_POR_MES</code> no servidor (0 tira o limite).</p>`
        : status.imagemIa
          ? `<p class="dica">Sem limite mensal definido — cada arte gerada é cobrada, sem teto. Para colocar um limite, defina <code>LIMITE_IMAGENS_IA_POR_MES</code> no servidor.</p>`
          : ''
    }`;
}

function desenhar() {
  const admin = ehAdmin();
  const contatos = { ...CONTATOS_PADRAO, ...(app.equipe.contatos || {}) };
  raiz.innerHTML = `
    <header class="pagina-cabeca">
      <div>
        <h1>Configurações</h1>
        <p class="pagina-sub">${admin ? 'Valem para a equipe toda.' : 'Só administradores mudam estas configurações.'}</p>
      </div>
    </header>

    <section class="bloco" aria-labelledby="cfgContatos">
      <h2 id="cfgContatos" class="bloco-titulo">Contatos nos posts</h2>
      <form class="form-grade" data-form-contatos>
        ${CAMPOS.map(
          (c) => `
          <div class="campo">
            <label class="rotulo" for="cfg-${c.id}">${c.rotulo}</label>
            <input id="cfg-${c.id}" name="${c.id}" type="${c.tipo}" value="${escapar(contatos[c.id] || '')}" ${admin ? '' : 'disabled'} maxlength="80">
            <p class="dica"><span>${c.dica}</span></p>
          </div>`,
        ).join('')}
        ${admin ? '<div class="form-acoes"><button class="botao botao-principal" type="submit">Salvar contatos</button></div>' : ''}
      </form>
    </section>

    <section class="bloco" aria-labelledby="cfgVisual">
      <h2 id="cfgVisual" class="bloco-titulo">Visual padrão de cada assunto</h2>
      ${resumoPadroes()}
      ${admin ? '<button type="button" class="botao botao-secundario" data-assistente>Rever o visual de cada assunto</button>' : ''}
    </section>

    <section class="bloco" aria-labelledby="cfgInstagram">
      <h2 id="cfgInstagram" class="bloco-titulo">Instagram</h2>
      ${blocoInstagram()}
      <button type="button" class="link" data-verificar>Verificar de novo</button>
    </section>

    <section class="bloco" aria-labelledby="cfgIA">
      <h2 id="cfgIA" class="bloco-titulo">IA em "Subir arte"</h2>
      ${blocoIA()}
    </section>

    <section class="bloco" aria-labelledby="cfgAgenda">
      <h2 id="cfgAgenda" class="bloco-titulo">Como a agenda funciona</h2>
      <ul class="lista-explicacao">
        <li>Posts aprovados com data saem sozinhos no horário marcado (horário de Brasília).</li>
        <li>Stories com link vão para o celular de quem criou e dos administradores: o aviso abre a imagem e deixa o link copiado para a figurinha.</li>
        <li>Se algo falhar, o post fica em “Com problema” na Agenda e quem criou é avisado.</li>
      </ul>
    </section>`;

  const form = $('[data-form-contatos]', raiz);
  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const dados = Object.fromEntries(new FormData(form).entries());
    dados.instagram = String(dados.instagram || '').replace(/^@/, '').trim();
    try {
      await salvarConfiguracaoEquipe('contatos', dados);
      notificar('Contatos salvos. Os próximos posts já saem com eles.', 'ok');
    } catch (e) {
      notificar(e.message, 'erro');
    }
  });
  $('[data-assistente]', raiz)?.addEventListener('click', () => abrirAssistenteVisual(1));
  $('[data-verificar]', raiz).addEventListener('click', () => carregarStatusServidor());
}

export async function entrarConfiguracoes() {
  if (!montado) {
    montado = true;
    const redesenhar = () => {
      if (!raiz.closest('.pagina').hidden) desenhar();
    };
    eventos.addEventListener('configuracoes', redesenhar);
    eventos.addEventListener('servidor', redesenhar);
  }
  desenhar();
}
