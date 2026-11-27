// Renova o token do Instagram (login do Instagram) por mais 60 dias.
// Uso: npm run renovar-token  → copie o novo token para IG_ACCESS_TOKEN (no .env e na Vercel).
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
try {
  process.loadEnvFile(path.join(raiz, '.env'));
} catch {
  // Sem .env: usa as variáveis do ambiente.
}

const token = process.env.IG_ACCESS_TOKEN;
if (!token) {
  console.error('Defina IG_ACCESS_TOKEN no .env antes de renovar.');
  process.exit(1);
}

const url = new URL('https://graph.instagram.com/refresh_access_token');
url.searchParams.set('grant_type', 'ig_refresh_token');
url.searchParams.set('access_token', token);

const resposta = await fetch(url);
const dados = await resposta.json().catch(() => ({}));
if (!resposta.ok || dados.error) {
  console.error('O Instagram recusou a renovação:', dados.error?.message || resposta.status);
  console.error('O token precisa ter mais de 24 horas e ainda estar válido. Se já expirou, gere outro no painel da Meta.');
  process.exit(1);
}

const validade = new Date(Date.now() + dados.expires_in * 1000).toLocaleDateString('pt-BR');
console.log(`Novo token (válido até ${validade}):\n\n${dados.access_token}\n`);
console.log('Troque o valor de IG_ACCESS_TOKEN no .env e nas variáveis de ambiente da Vercel.');
