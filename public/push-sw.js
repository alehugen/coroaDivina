// Push no service worker gerado pelo vite-plugin-pwa (workbox.importScripts no vite.config.ts).
// O texto chega pronto da Edge Function enviar-notificacao.

self.addEventListener('push', (event) => {
  let p = {}
  try {
    p = event.data?.json() ?? {}
  } catch {
    /* sem dados legíveis: mostra o aviso genérico (o iPhone cancela o push que não exibe nada) */
  }
  event.waitUntil(
    self.registration.showNotification(p.titulo || 'Coroa Divina', {
      body: p.corpo || 'Você tem um novo aviso.',
      icon: '/pwa-192x192.png',
      badge: '/notificacao-badge.png',
      tag: p.tag,
      data: { url: p.url || '/notificacoes' },
    }),
  )
})

// App aberto: traz para a frente e navega sem recarregar (src/app/pwa.ts). Fechado: abre uma janela.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const { url } = event.notification.data
  event.waitUntil(
    (async () => {
      const [janela] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      if (!janela) return self.clients.openWindow(url)
      await janela.focus()
      janela.postMessage({ tipo: 'abrir', url })
    })(),
  )
})
