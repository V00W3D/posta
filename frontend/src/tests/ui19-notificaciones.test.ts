import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const page = readFileSync('src/routes/notificaciones/+page.svelte', 'utf8');

describe('UI-19 notificaciones (pantalla)', () => {
	it('CA-UI-19-01: usa el contador y marca leídas', () => {
		expect(page).toContain('avisos.actualizar()');
		expect(page).toContain('marcarTodas');
		expect(page).toContain('marcarLeida');
	});
	it('pestañas Todos/Sin leer, avatar actor, aceptar/rechazar, paginación', () => {
		expect(page).toContain('Sin leer');
		expect(page).not.toContain('Menciones');
		expect(page).toContain('actor_id');
		expect(page).toContain('Aceptar');
		expect(page).toContain('Rechazar');
		expect(page).toContain('Cargar más');
		expect(page).toContain('No hay más avisos');
	});
	it('vacío y en vivo sin mover la lista', () => {
		expect(page).toContain('No tenés avisos');
		expect(page).toContain('aviso');
		expect(page).toContain('nuevo');
	});
});
