// Gera o par de chaves dos avisos no celular (Web Push). Rode uma vez e copie para o .env e a Vercel.
import webpush from 'web-push';

const { publicKey, privateKey } = webpush.generateVAPIDKeys();
console.log('Copie estas três linhas para o .env (e para as variáveis da Vercel):\n');
console.log(`VAPID_PUBLIC_KEY=${publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${privateKey}`);
console.log('VAPID_EMAIL=contato@internetflex.com.br');
