/* TYPE: Worker
 * ROLE: Service worker de Posta (push + click).
 * RESPONSIBILITY: Mostrar el aviso que manda el servidor y abrir /notificaciones al tocarlo.
 * Sin build: vive en static/ y se registra tal cual.
 */

self.addEventListener('push', (event) => {
	let title = 'Posta';
	let body = 'Tenés un aviso nuevo.';
	let url = '/notificaciones';
	try {
		const data = event.data ? event.data.json() : null;
		if (data) {
			if (typeof data.title === 'string') title = data.title;
			if (typeof data.body === 'string') body = data.body;
			if (typeof data.url === 'string') url = data.url;
		}
	} catch {
		/* payload ilegible: se muestra el genérico */
	}
	event.waitUntil(
		self.registration.showNotification(title, { body, icon: '/icon-192.png', badge: '/icon-192.png', data: { url } })
	);
});

self.addEventListener('notificationclick', (event) => {
	event.notification.close();
	const url = (event.notification.data && event.notification.data.url) || '/notificaciones';
	event.waitUntil(
		self.clients
			.matchAll({ type: 'window', includeUncontrolled: true })
			.then((wins) => {
				for (const w of wins) {
					if (w.url.includes(url)) return w.focus();
				}
				return self.clients.openWindow(url);
			})
	);
});
