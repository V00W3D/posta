// TYPE: Functional
// ROLE: Tests de aceptación SOC-12 contra DB real.
// RESPONSIBILITY: Verificar aceptar/rechazar solicitudes y tope de un mensaje.
// MAIN OPERATION: suite CA-SOC-12-01 (segundo envío 403; aceptar libera; rechazar descarta).
import { describe, test, expect } from 'bun:test';
import { HAS_DB, req, registrar, loguear, _resetRateLimits } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;
const ORIGIN = 'http://localhost:1420';

const enviar = async (c: { cookie: string }, destino: string, cuerpo: string) => {	_resetRateLimits();
	return req('/mensajes', {
		method: 'POST',
		headers: { 'content-type': 'application/json', cookie: c.cookie, origin: ORIGIN },
		body: JSON.stringify({ destinatario: destino, cuerpo })
	});
}

describe('SOC-12 solicitudes de mensaje (db)', () => {
	gate('CA-SOC-12-01: hasta aceptar, el remitente no puede escribir más de un mensaje', async () => {
		const a = `s12a_${Math.random().toString(36).slice(2, 7)}`;
		const b = `s12b_${Math.random().toString(36).slice(2, 7)}`;
		await registrar(a);
		await registrar(b);
		const ca = await loguear(a);
		const cb = await loguear(b);

		const r1 = await enviar(ca, b, 'hola, ¿cómo andás?');
		expect(r1.status).toBe(201);
		const conv = (r1.body as { conversacion_id: string }).conversacion_id;
		expect(typeof conv).toBe('string');

		const r2 = await enviar(ca, b, 'segundo mensaje antes de aceptar');
		expect(r2.status).toBe(403);

		// El destinatario acepta y el remitente puede volver a escribir.
		const ra = await req(`/mensajes/${conv}/aceptar`, {
			method: 'POST',
			headers: { cookie: cb.cookie, origin: ORIGIN }
		});
		expect(ra.status).toBe(200);
		const r3 = await enviar(ca, b, 'después de aceptar');
		expect(r3.status).toBe(201);
	});

	gate('CA-SOC-12-01b: rechazar descarta la solicitud y la oculta de la bandeja', async () => {
		const a = `s12c_${Math.random().toString(36).slice(2, 7)}`;
		const b = `s12d_${Math.random().toString(36).slice(2, 7)}`;
		await registrar(a);
		await registrar(b);
		const ca = await loguear(a);
		const cb = await loguear(b);

		const r1 = await enviar(ca, b, 'hola de nuevo');
		expect(r1.status).toBe(201);
		const conv = (r1.body as { conversacion_id: string }).conversacion_id;

		const rr = await req(`/mensajes/${conv}/rechazar`, {
			method: 'POST',
			headers: { cookie: cb.cookie, origin: ORIGIN }
		});
		expect(rr.status).toBe(204);

		const bandeja = await req('/mensajes', { headers: { cookie: cb.cookie } });
		const items = (bandeja.body as { conversaciones: Array<{ conversacion_id: string }> }).conversaciones ?? [];
		expect(items.some((x) => x.conversacion_id === conv)).toBe(false);
	});
});
