// Assistente que liga a Central ao Supabase de ponta a ponta, sem precisar abrir o painel do Supabase:
// cria (ou escolhe) o projeto, monta o banco com supabase/schema.sql, fecha o cadastro aberto,
// cria o primeiro administrador e preenche o .env.
//
// Uso: npm run configurar-supabase
//
// O token de acesso da conta Supabase é digitado aqui, fica só na memória enquanto o comando roda
// e não é gravado em lugar nenhum. Depois de terminar, você pode apagar o token no painel do Supabase.
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API = 'https://api.supabase.com/v1';
const REGIAO = 'sa-east-1'; // São Paulo

const cor = {
  titulo: (t) => `\x1b[1m${t}\x1b[0m`,
  ok: (t) => `\x1b[32m${t}\x1b[0m`,
  aviso: (t) => `\x1b[33m${t}\x1b[0m`,
  erro: (t) => `\x1b[31m${t}\x1b[0m`,
  suave: (t) => `\x1b[2m${t}\x1b[0m`,
};

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function perguntar(texto, padrao = '') {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const resposta = (await rl.question(padrao ? `${texto} ${cor.suave(`[${padrao}]`)} ` : `${texto} `)).trim();
  rl.close();
  return resposta || padrao;
}

// Pergunta sem mostrar o que é digitado (token e senha).
function perguntarEscondido(texto) {
  return new Promise((resolve) => {
    const entrada = process.stdin;
    process.stdout.write(`${texto} `);
    if (!entrada.isTTY) {
      perguntar('').then(resolve);
      return;
    }
    let valor = '';
    entrada.setRawMode(true);
    entrada.resume();
    entrada.setEncoding('utf8');
    const aoDigitar = (pedaco) => {
      for (const letra of pedaco) {
        if (letra === '\r' || letra === '\n') {
          entrada.setRawMode(false);
          entrada.pause();
          entrada.off('data', aoDigitar);
          process.stdout.write('\n');
          resolve(valor.trim());
          return;
        }
        if (letra === '') {
          process.stdout.write('\n');
          process.exit(1);
        }
        if (letra === '' || letra === '\b') {
          if (valor) {
            valor = valor.slice(0, -1);
            process.stdout.write('\b \b');
          }
          continue;
        }
        valor += letra;
        process.stdout.write('•');
      }
    };
    entrada.on('data', aoDigitar);
  });
}

function parar(mensagem) {
  console.error(`\n${cor.erro('✖')} ${mensagem}\n`);
  process.exit(1);
}

let token = '';

async function gestao(caminho, { metodo = 'GET', corpo } = {}) {
  const resposta = await fetch(`${API}${caminho}`, {
    method: metodo,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const texto = await resposta.text();
  let dados;
  try {
    dados = texto ? JSON.parse(texto) : null;
  } catch {
    dados = texto;
  }
  if (!resposta.ok) {
    const motivo = (dados && (dados.message || dados.error || dados.msg)) || texto || resposta.statusText;
    throw new Error(`${resposta.status}: ${typeof motivo === 'string' ? motivo : JSON.stringify(motivo)}`);
  }
  return dados;
}

async function escolherProjeto() {
  const projetos = await gestao('/projects');
  console.log('');
  if (projetos.length) {
    console.log(cor.titulo('Projetos na sua conta:'));
    projetos.forEach((p, i) => console.log(`  ${i + 1}) ${p.name} ${cor.suave(`(${p.region}, ${p.status})`)}`));
    console.log(`  N) Criar um projeto novo para a Central`);
    const escolha = (await perguntar('Qual usar? Digite o número ou N:', 'N')).toLowerCase();
    const indice = Number(escolha) - 1;
    if (projetos[indice]) return projetos[indice];
  }
  return criarProjeto();
}

async function criarProjeto() {
  const organizacoes = await gestao('/organizations');
  if (!organizacoes.length) parar('Sua conta Supabase não tem nenhuma organização. Entre em supabase.com e crie uma (é gratuito).');
  let organizacao = organizacoes[0];
  if (organizacoes.length > 1) {
    console.log(cor.titulo('\nOrganizações:'));
    organizacoes.forEach((o, i) => console.log(`  ${i + 1}) ${o.name}`));
    organizacao = organizacoes[Number(await perguntar('Em qual criar?', '1')) - 1] || organizacoes[0];
  }
  const nome = await perguntar('Nome do projeto:', 'central-comunicados-netflex');
  // A senha do banco não é usada pela Central; se um dia precisar, dá para trocar no painel do Supabase.
  const senhaBanco = randomBytes(24).toString('base64url');
  console.log(cor.suave(`\nCriando o projeto em São Paulo (plano gratuito)…`));
  const projeto = await gestao('/projects', {
    metodo: 'POST',
    corpo: { name: nome, organization_id: organizacao.slug || organizacao.id, region: REGIAO, db_pass: senhaBanco },
  });
  return projeto;
}

async function aguardarProjeto(ref) {
  process.stdout.write(cor.suave('Esperando o projeto ficar pronto (leva de 1 a 3 minutos) '));
  for (let tentativa = 0; tentativa < 90; tentativa++) {
    const projeto = await gestao(`/projects/${ref}`);
    if (projeto.status === 'ACTIVE_HEALTHY') {
      process.stdout.write(cor.ok(' pronto\n'));
      return;
    }
    process.stdout.write('.');
    await esperar(5000);
  }
  parar('O projeto demorou demais para ficar pronto. Rode o comando de novo daqui a alguns minutos e escolha esse projeto na lista.');
}

// Chaves antigas (anon/service_role) ou as novas (publishable/secret): a Central funciona com as duas.
async function buscarChaves(ref) {
  const chaves = await gestao(`/projects/${ref}/api-keys?reveal=true`);
  const acha = (...nomes) => chaves.find((c) => nomes.includes(c.name) || nomes.includes(c.type))?.api_key;
  const publica = acha('anon') || acha('publishable');
  const secreta = acha('service_role') || acha('secret');
  if (!publica || !secreta) parar('Não consegui ler as chaves do projeto. Confira se o token tem acesso a ele.');
  return { publica, secreta };
}

async function rodarSql(ref, sql, descricao) {
  process.stdout.write(`${descricao}… `);
  try {
    await gestao(`/projects/${ref}/database/query`, { metodo: 'POST', corpo: { query: sql } });
    console.log(cor.ok('ok'));
  } catch (e) {
    console.log(cor.erro('falhou'));
    parar(`O banco recusou o comando: ${e.message}`);
  }
}

async function fecharCadastro(ref) {
  process.stdout.write('Fechando o cadastro aberto (só entra quem o administrador adicionar)… ');
  try {
    await gestao(`/projects/${ref}/config/auth`, { metodo: 'PATCH', corpo: { disable_signup: true } });
    console.log(cor.ok('ok'));
  } catch (e) {
    console.log(cor.aviso('não deu'));
    console.log(cor.aviso(`  Faça à mão: Supabase → Authentication → Sign In / Providers → desligue "Allow new users to sign up". (${e.message})`));
  }
}

async function jaTemEquipe(url, secreta) {
  const resposta = await fetch(`${url}/rest/v1/perfis?select=id&limit=1`, { headers: { apikey: secreta, Authorization: `Bearer ${secreta}` } });
  if (!resposta.ok) return false;
  return (await resposta.json()).length > 0;
}

async function criarAdministrador(url, secreta) {
  console.log(cor.titulo('\nSeu login de administrador'));
  console.log(cor.suave('É com ele que você entra na Central. Depois você adiciona o resto da equipe pela própria Central.'));
  const nome = await perguntar('Seu nome:');
  const email = (await perguntar('Seu e-mail:')).toLowerCase();
  let senha = '';
  for (;;) {
    senha = await perguntarEscondido('Crie uma senha (10 caracteres ou mais, com letras e números):');
    if (senha.length < 10 || !/[a-zA-Z]/.test(senha) || !/\d/.test(senha)) {
      console.log(cor.aviso('  Senha fraca: use pelo menos 10 caracteres, com letras e números.'));
      continue;
    }
    if ((await perguntarEscondido('Repita a senha:')) !== senha) {
      console.log(cor.aviso('  As senhas não bateram. Vamos de novo.'));
      continue;
    }
    break;
  }
  const resposta = await fetch(`${url}/auth/v1/admin/users`, {
    method: 'POST',
    headers: { apikey: secreta, Authorization: `Bearer ${secreta}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: senha, email_confirm: true, user_metadata: { nome }, app_metadata: { central: 'equipe' } }),
  });
  if (!resposta.ok) {
    const dados = await resposta.json().catch(() => ({}));
    parar(`Não deu para criar o login: ${dados.msg || dados.message || resposta.status}`);
  }
  console.log(cor.ok(`Login criado para ${email}. O primeiro login da Central vira administrador.`));
}

function gravarEnv(valores) {
  const arquivo = path.join(raiz, '.env');
  const base = fs.existsSync(arquivo) ? fs.readFileSync(arquivo, 'utf8') : fs.readFileSync(path.join(raiz, '.env.example'), 'utf8');
  let texto = base;
  for (const [chave, valor] of Object.entries(valores)) {
    const linha = `${chave}=${valor}`;
    texto = new RegExp(`^${chave}=.*$`, 'm').test(texto) ? texto.replace(new RegExp(`^${chave}=.*$`, 'm'), linha) : `${texto.trimEnd()}\n${linha}\n`;
  }
  fs.writeFileSync(arquivo, texto);
}

async function principal() {
  console.log(cor.titulo('\nCentral de comunicados · ligar o Supabase\n'));
  console.log('Você vai precisar de um token de acesso da sua conta Supabase:');
  console.log(`  1. Entre em ${cor.titulo('https://supabase.com/dashboard/account/tokens')}`);
  console.log('  2. Clique em "Generate new token", dê um nome (ex.: central) e copie o token.');
  console.log(cor.suave('  O token fica só na memória enquanto este comando roda. Depois você pode apagá-lo nessa mesma página.\n'));

  token = await perguntarEscondido('Cole o token aqui e aperte Enter:');
  if (!token.startsWith('sbp_')) console.log(cor.aviso('  Esse não parece um token de acesso (eles começam com sbp_). Vou tentar mesmo assim.'));
  try {
    await gestao('/projects');
  } catch (e) {
    parar(`O Supabase recusou o token (${e.message}). Gere um novo e tente de novo.`);
  }

  const projeto = await escolherProjeto();
  const ref = projeto.id || projeto.ref;
  if (!ref) parar('Não consegui identificar o projeto.');
  await aguardarProjeto(ref);

  const url = `https://${ref}.supabase.co`;
  const { publica, secreta } = await buscarChaves(ref);

  console.log(cor.titulo('\nMontando o banco'));
  const schema = fs.readFileSync(path.join(raiz, 'supabase', 'schema.sql'), 'utf8');
  await rodarSql(ref, schema, 'Criando tabelas, regras de acesso e registro de atividade');
  await fecharCadastro(ref);

  gravarEnv({ SUPABASE_URL: url, SUPABASE_ANON_KEY: publica, SUPABASE_SERVICE_ROLE_KEY: secreta });
  console.log(cor.ok('Chaves salvas no arquivo .env deste computador.'));

  if (await jaTemEquipe(url, secreta)) {
    console.log(cor.suave('\nEsse projeto já tem gente na equipe: pulei a criação do administrador.'));
  } else {
    await criarAdministrador(url, secreta);
  }

  console.log(cor.titulo('\nPronto!'));
  console.log('  1. Reinicie o servidor da Central (feche e rode npm start de novo).');
  console.log('  2. Abra http://localhost:3000 e entre com o e-mail e a senha que você acabou de criar.');
  console.log(cor.suave('  3. Se quiser, apague o token em https://supabase.com/dashboard/account/tokens. A Central não precisa dele.\n'));
}

principal().catch((e) => parar(e.message));
