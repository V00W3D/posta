// TYPE: Functional
// ROLE: Lógica pura de la pantalla /login (UI-03).
// RESPONSIBILITY: Nombres de destino, cuenta regresiva y fecha de suspensión.
// MAIN OPERATION: nameDestino + formatearCuentaRegresiva + formatearFechaSuspension.

import { safeFormatDate } from '$lib/utils/format';

/** Nombre amable del destino de `?redirect=` para la línea contextual. */
export const nameDestino = (redirect: string | null): string | null => {
	if (redirect === null || !redirect.startsWith('/') || redirect.startsWith('//')) return null;
	const base = redirect.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
	const conocidos: Record<string, string> = {
		'/guardados': 'Guardados',
		'/publicar': 'Publicar',
		'/ajustes': 'Ajustes',
		'/mapa': 'Mapa',
		'/feed': 'Feed',
		'/verify': 'Verificación',
		'/tablero': 'Tablero'
	};
	if (conocidos[base] !== undefined) return conocidos[base];
	if (base.startsWith('/user/')) {
		const quien = base.slice('/user/'.length);
		return quien ? `el perfil de ${quien}` : null;
	}
	if (base.startsWith('/postas/')) return 'la posta que pediste';
	if (redirect.includes('post=')) return 'la posta que pediste';
	if (base.startsWith('/grupos/')) return 'el grupo que pediste';
	return 'la página que pediste';
}

/** Segundos → "M:SS" para la cuenta regresiva del 429. */
export const formatearCuentaRegresiva = (segundos: number): string => {
	const s = Math.max(0, Math.floor(segundos));
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** ISO de `hasta` → fecha corta DIS-33 ("12 oct"); null si no se puede leer. */
export const formatearFechaSuspension = (until: string | null | undefined): string | null => {
	if (until == null || until === '') return null;
	const fecha = new Date(until);
	if (Number.isNaN(fecha.getTime())) return null;
	return safeFormatDate(until);
}
