// Ocorrências abertas e encerradas: um comunicado de queda fica "aberto" até sair o de normalizado
// que aponta para ele (dados.encerra). Daí sai também o tempo de reparo.
import { sb, traduzirErro } from './sessao.js';

// Tipo que abre a ocorrência → tipo que a encerra.
export const ENCERRA_COM = {
  rompimento: 'normalizado',
  instabilidade: 'normalizado',
  manutencao: 'normalizado',
  'tv-instavel': 'tv-normalizado',
};

const TIPOS_QUE_ENCERRAM = [...new Set(Object.values(ENCERRA_COM))];
const DIAS_EM_ABERTO = 7;

export const abreOcorrencia = (post) => Boolean(post && post.origem === 'modelo' && ENCERRA_COM[post.tipo]);

// Data e hora escritas no comunicado (ex.: "Início 14:30"); se não houver, a hora em que foi publicado.
function horaDoComunicado(post) {
  const estado = post.dados?.estado;
  if (estado?.data && estado?.hora1) {
    const data = new Date(`${estado.data}T${estado.hora1}`);
    if (!Number.isNaN(data.getTime())) return data;
  }
  const iso = post.publicado_em || post.agendado_para || post.criado_em;
  return iso ? new Date(iso) : null;
}

export const inicioDa = horaDoComunicado;
export const fimDa = horaDoComunicado;

export function duracao(inicio, fim = new Date()) {
  if (!inicio || !fim) return '';
  const minutos = Math.max(0, Math.round((fim - inicio) / 60000));
  if (minutos < 60) return `${minutos} min`;
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (horas < 48) return resto ? `${horas} h ${resto} min` : `${horas} h`;
  return `${Math.round(horas / 24)} dias`;
}

// Mapa: id da ocorrência → post que a encerra (o mais recente que não foi cancelado).
export async function encerramentos() {
  const desde = new Date(Date.now() - (DIAS_EM_ABERTO + 30) * 86400_000).toISOString();
  const { data, error } = await sb()
    .from('posts')
    .select('*')
    .in('tipo', TIPOS_QUE_ENCERRAM)
    .neq('status', 'cancelado')
    .gte('criado_em', desde)
    .order('criado_em', { ascending: false })
    .limit(200);
  if (error) throw new Error(traduzirErro(error));
  const mapa = new Map();
  for (const post of data || []) {
    const alvo = post.dados?.encerra;
    if (alvo && !mapa.has(alvo)) mapa.set(alvo, post);
  }
  return mapa;
}

// Ocorrências já publicadas nos últimos dias cujo normalizado ainda não saiu.
// Se o normalizado já existe (rascunho, esperando aprovação, agendado…), ele vem junto em "encerramento".
export async function ocorrenciasAbertas() {
  const desde = new Date(Date.now() - DIAS_EM_ABERTO * 86400_000).toISOString();
  const [{ data, error }, fechadas] = await Promise.all([
    sb()
      .from('posts')
      .select('*')
      .in('tipo', Object.keys(ENCERRA_COM))
      .in('status', ['publicado', 'no_celular'])
      .gte('criado_em', desde)
      .order('criado_em', { ascending: false }),
    encerramentos(),
  ]);
  if (error) throw new Error(traduzirErro(error));
  return (data || [])
    .filter((post) => post.origem === 'modelo' && fechadas.get(post.id)?.status !== 'publicado')
    .map((post) => ({ ...post, encerramento: fechadas.get(post.id) || null }));
}
