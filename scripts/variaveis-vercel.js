// Manda as variáveis do .env para a Vercel (Production, Preview e Development).
// O valor vai do arquivo direto para a CLI pela entrada padrão: nada é impresso na tela.
// Uso: npm run variaveis-vercel        (ou -- --simular, para só ver o que seria enviado)
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const AMBIENTES = ['production', 'preview', 'development'];

// Guardadas como "Sensitive" na Vercel: dá para trocar depois, mas não para ler de volta no painel.
const SECRETAS = new Set([
  'SUPABASE_SERVICE_ROLE_KEY',
  'GEMINI_API_KEY',
  'RESEND_API_KEY',
  'IG_ACCESS_TOKEN',
  'VAPID_PRIVATE_KEY',
  'CRON_SECRET',
]);

const CHAVES = [
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'IG_ACCESS_TOKEN',
  'IG_USER_ID',
  'IG_API_HOST',
  'IG_API_VERSION',
  'VAPID_PUBLIC_KEY',
  'VAPID_PRIVATE_KEY',
  'VAPID_EMAIL',
  'CRON_SECRET',
  'GEMINI_API_KEY',
  'LIMITE_IMAGENS_IA_POR_MES',
  'RESEND_API_KEY',
  'EMAIL_REMETENTE',
];

const simular = process.argv.includes('--simular');

function lerEnv() {
  let texto;
  try {
    texto = readFileSync(new URL('../.env', import.meta.url), 'utf8');
  } catch {
    console.error('Não achei o arquivo .env aqui na pasta do projeto.');
    process.exit(1);
  }
  const valores = {};
  for (const linha of texto.split('\n')) {
    const limpa = linha.trim();
    if (!limpa || limpa.startsWith('#')) continue;
    const corte = limpa.indexOf('=');
    if (corte < 1) continue;
    valores[limpa.slice(0, corte)] = limpa.slice(corte + 1).trim();
  }
  return valores;
}

const valores = lerEnv();
const pendentes = CHAVES.filter((chave) => valores[chave]);
const vazias = CHAVES.filter((chave) => !valores[chave]);

console.log(`Vou enviar ${pendentes.length} variáveis para a Vercel, em ${AMBIENTES.length} ambientes cada.`);
if (vazias.length) console.log(`Sem valor no .env (puladas): ${vazias.join(', ')}`);
if (simular) {
  console.log('\nModo simulação: nada foi enviado. Rode sem --simular para valer.');
  process.exit(0);
}

let falhas = 0;
for (const chave of pendentes) {
  const tipo = SECRETAS.has(chave) ? '--sensitive' : '--no-sensitive';
  const feitos = [];
  for (const ambiente of AMBIENTES) {
    try {
      execFileSync('npx', ['--yes', 'vercel@latest', 'env', 'add', chave, ambiente, '--force', tipo], {
        input: valores[chave],
        stdio: ['pipe', 'ignore', 'pipe'],
        shell: true,
      });
      feitos.push(ambiente);
    } catch (e) {
      falhas += 1;
      console.error(`  ✗ ${chave} em ${ambiente}: ${String(e.stderr || e.message).trim().split('\n').pop()}`);
    }
  }
  console.log(`  ✓ ${chave} (${feitos.join(', ') || 'nenhum ambiente'})${SECRETAS.has(chave) ? ' · secreta' : ''}`);
}

console.log(falhas ? `\nTerminou com ${falhas} falha(s).` : '\nTodas as variáveis foram enviadas.');
console.log('Agora rode: npx vercel deploy --prod   (ou clique em Redeploy no painel) para o site pegar as variáveis.');
