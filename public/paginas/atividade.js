// Página "Atividade" (administradores): tudo o que aconteceu na Central, com nome, hora e de onde.
import { $, escapar, estadoVazio, notificar } from '../nucleo/ui.js';
import { sb, traduzirErro } from '../nucleo/sessao.js';

const raiz = $('#paginaAtividade');
const POR_PAGINA = 100;

const CATEGORIAS = {
  todas: { nome: 'Tudo', acoes: null },
  acesso: {
    nome: 'Entradas e senhas',
    acoes: ['entrou', 'saiu', 'errou a senha', 'errou a senha atual ao trocar a senha', 'foi bloqueado por excesso de tentativas', 'tentou entrar com acesso desativado', 'trocou a própria senha', 'mudou o próprio nome', 'saiu de todos os aparelhos', 'ativou a verificação em duas etapas', 'desativou a verificação em duas etapas', 'esqueceu um aparelho salvo', 'esqueceu todos os aparelhos salvos'],
  },
  aprovacao: { nome: 'Aprovações', acoes: ['enviou para aprovação', 'aprovou', 'pediu ajustes', 'agendou', 'reagendou', 'cancelou o envio'] },
  publicacao: {
    nome: 'Publicações',
    acoes: ['publicou', 'publicou pela agenda', 'mandou publicar agora', 'tentou publicar e falhou', 'mandou o Story para o celular', 'postou o Story pelo celular'],
  },
  conteudo: { nome: 'Posts', acoes: ['criou o post', 'editou o post', 'excluiu o post'] },
  equipe: {
    nome: 'Equipe e ajustes',
    acoes: ['adicionou à equipe', 'mudou o papel para administrador', 'mudou o papel para editor', 'desativou o acesso', 'reativou o acesso', 'redefiniu a senha', 'removeu a verificação em duas etapas', 'mudou as configurações'],
  },
};

// Ações que merecem atenção: aparecem em destaque.
const ALERTA = /errou a senha|bloqueado|desativado|falhou|excluiu|removeu a verificação|desativou/;

const PERIODOS = { hoje: 'Hoje', 7: 'Últimos 7 dias', 30: 'Últimos 30 dias', tudo: 'Tudo' };

let filtros = { pessoa: '', categoria: 'todas', periodo: '7' };
let itens = [];
let pagina = 0;
let fim = false;
let montado = false;

function aparelho(agente = '') {
  if (!agente || agente === 'agenda automática') return agente ? 'Agenda automática' : '';
  const sistema = /Android/.test(agente) ? 'Android' : /iPhone|iPad/.test(agente) ? 'iPhone' : /Windows/.test(agente) ? 'Windows' : /Mac OS/.test(agente) ? 'Mac' : /Linux/.test(agente) ? 'Linux' : '';
  const navegador = /Edg\//.test(agente) ? 'Edge' : /OPR\//.test(agente) ? 'Opera' : /Chrome\//.test(agente) ? 'Chrome' : /Firefox\//.test(agente) ? 'Firefox' : /Safari\//.test(agente) ? 'Safari' : '';
  return [navegador, sistema].filter(Boolean).join(' no ') || 'Navegador desconhecido';
}

function inicioPeriodo() {
  if (filtros.periodo === 'tudo') return null;
  const agora = new Date();
  if (filtros.periodo === 'hoje') return new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()).toISOString();
  return new Date(Date.now() - Number(filtros.periodo) * 86400_000).toISOString();
}

async function buscar() {
  let consulta = sb().from('atividades').select('*').order('criado_em', { ascending: false }).range(pagina * POR_PAGINA, pagina * POR_PAGINA + POR_PAGINA - 1);
  const desde = inicioPeriodo();
  if (desde) consulta = consulta.gte('criado_em', desde);
  if (filtros.pessoa) consulta = consulta.eq('ator', filtros.pessoa);
  const { acoes } = CATEGORIAS[filtros.categoria];
  if (acoes) consulta = consulta.in('acao', acoes);
  const { data, error } = await consulta;
  if (error) throw new Error(traduzirErro(error));
  fim = (data || []).length < POR_PAGINA;
  return data || [];
}

function linha(item) {
  const hora = new Date(item.criado_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const quem = item.ator_nome || (item.detalhes && item.detalhes.email) || 'Agenda automática';
  const alvo = item.alvo ? ` <span class="atividade-alvo">“${escapar(item.alvo)}”</span>` : '';
  const extra = item.detalhes && item.detalhes.erro ? `<span class="atividade-extra">${escapar(item.detalhes.erro)}</span>` : item.detalhes && item.detalhes.motivo ? `<span class="atividade-extra">“${escapar(item.detalhes.motivo)}”</span>` : '';
  const iniciais = quem.split(/\s+/).slice(0, 2).map((p) => (p[0] || '').toUpperCase()).join('');
  return `
    <li class="atividade" data-alerta="${ALERTA.test(item.acao)}">
      <span class="atividade-hora">${hora}</span>
      <span class="atividade-avatar" aria-hidden="true">${escapar(iniciais || '·')}</span>
      <span class="atividade-texto"><strong>${escapar(quem)}</strong> ${escapar(item.acao)}${alvo}${extra}</span>
      <span class="atividade-origem">${escapar(aparelho(item.agente))}${item.ip ? ` · IP ${escapar(item.ip)}` : ''}</span>
    </li>`;
}

function desenharLista() {
  const lista = $('[data-lista]', raiz);
  if (!itens.length) {
    lista.innerHTML = estadoVazio({ iconeDaMarca: 'suporte-tecnico', titulo: 'Nada neste filtro', texto: 'Mude a pessoa, o tipo ou o período para ver mais.' });
    $('[data-mais]', raiz).hidden = true;
    return;
  }
  const grupos = new Map();
  for (const item of itens) {
    const dia = new Date(item.criado_em).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    if (!grupos.has(dia)) grupos.set(dia, []);
    grupos.get(dia).push(item);
  }
  lista.innerHTML = [...grupos.entries()]
    .map(([dia, doDia]) => `<h2 class="atividade-dia">${dia.charAt(0).toUpperCase()}${dia.slice(1)}</h2><ol class="atividades">${doDia.map(linha).join('')}</ol>`)
    .join('');
  $('[data-mais]', raiz).hidden = fim;
}

async function recarregar() {
  pagina = 0;
  try {
    itens = await buscar();
  } catch (e) {
    notificar(e.message, 'erro');
    itens = [];
  }
  desenharLista();
}

function exportarCsv() {
  const cabecalho = ['data', 'hora', 'pessoa', 'acao', 'alvo', 'ip', 'aparelho'];
  const linhas = itens.map((i) => {
    const d = new Date(i.criado_em);
    return [d.toLocaleDateString('pt-BR'), d.toLocaleTimeString('pt-BR'), i.ator_nome, i.acao, i.alvo || '', i.ip || '', aparelho(i.agente)];
  });
  const csv = [cabecalho, ...linhas].map((l) => l.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
  const url = URL.createObjectURL(new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `atividade-central-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function montar() {
  const { data: pessoas } = await sb().from('perfis').select('id, nome').order('nome');
  raiz.innerHTML = `
    <header class="pagina-cabeca">
      <div>
        <h1>Atividade</h1>
        <p class="pagina-sub">Tudo o que acontece na Central, com nome, hora e de onde. Ninguém consegue apagar este registro.</p>
      </div>
      <div class="pagina-acoes"><button type="button" class="botao botao-secundario" data-exportar>Exportar planilha</button></div>
    </header>
    <div class="filtros-linha">
      <div class="campo">
        <label class="rotulo" for="filtroPessoa">Pessoa</label>
        <select id="filtroPessoa" data-filtro="pessoa"><option value="">Todas</option>${(pessoas || []).map((p) => `<option value="${p.id}">${escapar(p.nome)}</option>`).join('')}</select>
      </div>
      <div class="campo">
        <label class="rotulo" for="filtroCategoria">Tipo</label>
        <select id="filtroCategoria" data-filtro="categoria">${Object.entries(CATEGORIAS).map(([id, c]) => `<option value="${id}">${c.nome}</option>`).join('')}</select>
      </div>
      <div class="campo">
        <label class="rotulo" for="filtroPeriodo">Período</label>
        <select id="filtroPeriodo" data-filtro="periodo">${Object.entries(PERIODOS).map(([id, nome]) => `<option value="${id}" ${id === filtros.periodo ? 'selected' : ''}>${nome}</option>`).join('')}</select>
      </div>
    </div>
    <div data-lista></div>
    <button type="button" class="botao botao-secundario botao-carregar" data-mais hidden>Carregar mais</button>`;
  raiz.addEventListener('change', (evento) => {
    const campo = evento.target.dataset.filtro;
    if (!campo) return;
    filtros[campo] = evento.target.value;
    recarregar();
  });
  $('[data-mais]', raiz).addEventListener('click', async () => {
    pagina += 1;
    try {
      itens = itens.concat(await buscar());
    } catch (e) {
      notificar(e.message, 'erro');
    }
    desenharLista();
  });
  $('[data-exportar]', raiz).addEventListener('click', exportarCsv);
}

export async function entrarAtividade() {
  if (!montado) {
    montado = true;
    await montar();
  }
  await recarregar();
}
