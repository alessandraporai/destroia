// Service worker do DestroIA: recebe notificações push e abre o app ao tocar.
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener("push", function (event) {
  var dados = {};
  try { dados = event.data ? event.data.json() : {}; } catch (e) { dados = { corpo: event.data ? event.data.text() : "" }; }
  var titulo = dados.titulo || "DestroIA";
  event.waitUntil(self.registration.showNotification(titulo, {
    body: dados.corpo || "Miau! Abra o DestroIA.",
    icon: "/salem-192.png",
    badge: "/salem-192.png",
    tag: dados.tag || "destroia",
    data: { url: dados.url || "/" }
  }));
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (lista) {
    for (var i = 0; i < lista.length; i++) {
      if ("focus" in lista[i]) return lista[i].focus();
    }
    return self.clients.openWindow(url);
  }));
});
