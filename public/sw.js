// Service worker da Central: só cuida dos avisos. Não guarda páginas em cache,
// para ninguém trabalhar numa versão velha da agenda.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (evento) => evento.waitUntil(self.clients.claim()));

self.addEventListener('push', (evento) => {
  let dados = {};
  try {
    dados = evento.data ? evento.data.json() : {};
  } catch {
    dados = { texto: evento.data ? evento.data.text() : '' };
  }
  evento.waitUntil(
    self.registration.showNotification(dados.titulo || 'Central de comunicados', {
      body: dados.texto || '',
      icon: '/marca/icone-aviso-96.png',
      badge: '/marca/icone-selo-72.png',
      tag: dados.tag || undefined,
      renotify: Boolean(dados.tag),
      data: { url: dados.url || '/' },
      lang: 'pt-BR',
    }),
  );
});

// Tocar no aviso abre a Central na página certa (reaproveita uma aba já aberta).
self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();
  const destino = new URL(evento.notification.data?.url || '/', self.location.origin).href;
  evento.waitUntil(
    (async () => {
      const abas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const aba = abas.find((cliente) => new URL(cliente.url).origin === self.location.origin);
      if (aba) {
        await aba.focus();
        return aba.navigate(destino).catch(() => aba.postMessage({ irPara: destino }));
      }
      return self.clients.openWindow(destino);
    })(),
  );
});
