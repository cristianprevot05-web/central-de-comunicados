// Servidor para rodar no computador. Na Vercel ele não é usado: lá, public/ vira o site
// e cada arquivo de api/ vira uma função.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const raiz = path.dirname(fileURLToPath(import.meta.url));
const pastaPublica = path.join(raiz, 'public');

try {
  process.loadEnvFile(path.join(raiz, '.env'));
} catch {
  console.warn('Sem arquivo .env: copie o .env.example para .env e preencha.');
}

const TIPOS_ARQUIVO = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

async function rotaApi(req, res, nome) {
  const arquivo = path.join(raiz, 'api', `${nome}.js`);
  if (!/^[a-z0-9-]+$/i.test(nome) || !fs.existsSync(arquivo)) {
    res.statusCode = 404;
    return res.end();
  }
  const modulo = await import(pathToFileURL(arquivo).href);
  return modulo.default(req, res);
}

function arquivoEstatico(res, caminho) {
  let arquivo = path.normalize(path.join(pastaPublica, caminho));
  if (!arquivo.startsWith(pastaPublica)) {
    res.statusCode = 403;
    return res.end();
  }
  if (fs.existsSync(arquivo) && fs.statSync(arquivo).isDirectory()) arquivo = path.join(arquivo, 'index.html');
  if (!fs.existsSync(arquivo)) {
    res.statusCode = 404;
    return res.end('Não encontrado');
  }
  res.setHeader('Content-Type', TIPOS_ARQUIVO[path.extname(arquivo)] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'no-cache');
  fs.createReadStream(arquivo).pipe(res);
}

// Os mesmos cabeçalhos de segurança da Vercel (vercel.json), para testar igual no computador.
const CABECALHOS = (() => {
  try {
    const config = JSON.parse(fs.readFileSync(path.join(raiz, 'vercel.json'), 'utf8'));
    return (config.headers || []).find((regra) => regra.source === '/(.*)')?.headers || [];
  } catch {
    return [];
  }
})();

const porta = Number(process.env.PORT) || 3000;

// Agenda local: no computador, publica os posts que chegaram na hora a cada minuto.
// Em produção quem chama é o Supabase (pg_cron), pela rota /api/cron.
async function rodarAgenda() {
  try {
    const { supabaseConfigurado } = await import('./api/_supabase.js');
    if (!supabaseConfigurado() || process.env.AGENDA_LOCAL === 'nao') return;
    const { processarAgenda } = await import('./api/_publicacao.js');
    const resultados = await processarAgenda();
    for (const r of resultados) console.log(`Agenda: post ${r.id} → ${r.status}${r.erro ? ` (${r.erro})` : ''}`);
  } catch (erro) {
    console.error('Agenda:', erro.message);
  }
}
setInterval(rodarAgenda, 60_000);
setTimeout(rodarAgenda, 5_000);

http
  .createServer(async (req, res) => {
    try {
      for (const { key, value } of CABECALHOS) res.setHeader(key, value);
      const url = new URL(req.url, 'http://localhost');
      const caminho = decodeURIComponent(url.pathname);
      if (caminho.startsWith('/api/')) return await rotaApi(req, res, caminho.slice(5));
      return arquivoEstatico(res, caminho);
    } catch (erro) {
      console.error(erro);
      if (!res.headersSent) {
        res.statusCode = 500;
        res.end('Erro interno');
      }
    }
  })
  .listen(porta, () => console.log(`Central de comunicados: http://localhost:${porta}`));
