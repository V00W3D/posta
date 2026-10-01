// TYPE: Functional
// ROLE: Tests de INFRA-01 (Canal log/smtp, plantillas, reintentos, prod sin secretos, rebotes).
// RESPONSIBILITY: Verificar el contrato del Canal sin DB ni red real.
// MAIN OPERATION: casos log/smtp/reintento/prod/rebote — puros con transportes inyectados.

import { describe, expect, test } from 'bun:test';
import {
	canalDesdeEnv,
	canalLog,
	canalSms,
	canalSmtp,
	enviarConReintentos,
	hayRebote,
	limpiarRebotes,
	notificar,
	registrarRebote
} from '../src/modules/notificar/canal.ts';
import { PLANTILLAS, renderPlantilla } from '../src/modules/notificar/plantillas.ts';

const sinEspera = async (_ms: number) => {};

describe('INFRA-01 canal', () => {
	test('log conserva el comportamiento: escribe destino enmascarado y código en no-prod', async () => {
		const lineas: string[] = [];
		const origOut = process.stdout.write.bind(process.stdout);
		(process.stdout as { write: unknown }).write = ((c: string) => {
			lineas.push(String(c));
			return true;
		}) as typeof process.stdout.write;
		try {
			const r = await enviarConReintentos(canalLog(), { destino: 'ana@posta.test', plantilla: 'verificar_email', datos: { codigo: '123456' } }, sinEspera);
			expect(r).toBe('enviado');
			expect(lineas.join('\n')).toContain('123456');
			expect(lineas.join('\n')).toContain('a***@posta.test');
		} finally {
			(process.stdout as { write: unknown }).write = origOut as unknown;
		}
	});

	test('falla smtp reintenta 3 veces y no tira (no 500 al usuario)', async () => {
		let intentos = 0;
		const canal = canalSmtp(async () => {
			intentos++;
			throw new Error('caído');
		});
		const r = await enviarConReintentos(canal, { destino: 'a@b.test', plantilla: 'verificar_email', datos: { codigo: '1' } }, sinEspera);
		expect(r).toBe('fallido');
		expect(intentos).toBe(3);
	});

	test('éxito al segundo intento cuenta como enviado', async () => {
		let n = 0;
		const canal = canalSmtp(async () => {
			n++;
			if (n < 2) throw new Error('x');
		});
		const r = await enviarConReintentos(canal, { destino: 'a@b.test', plantilla: 'recovery', datos: { enlace: '/x?token=t' } }, sinEspera);
		expect(r).toBe('enviado');
		expect(n).toBe(2);
	});

	test('en prod ni código ni enlace aparecen en los logs', async () => {
		const prevNode = process.env.NODE_ENV;
		process.env.NODE_ENV = 'production';
		const lineas: string[] = [];
		const origOut = process.stdout.write.bind(process.stdout);
		const origErr = process.stderr.write.bind(process.stderr);
		const capturo = (c: string) => {
			lineas.push(String(c));
			return true;
		};
		(process.stdout as { write: unknown }).write = capturo as typeof process.stdout.write;
		(process.stderr as { write: unknown }).write = capturo as typeof process.stderr.write;
		try {
			await enviarConReintentos(canalLog(), { destino: 'ana@posta.test', plantilla: 'verificar_email', datos: { codigo: '999999' } }, sinEspera);
			await enviarConReintentos(canalLog(), { destino: 'ana@posta.test', plantilla: 'recovery', datos: { enlace: '/account-recovery/reset?token=SECRETO123' } }, sinEspera);
			const todo = lineas.join('\n');
			expect(todo).not.toContain('999999');
			expect(todo).not.toContain('SECRETO123');
		} finally {
			(process.stdout as { write: unknown }).write = origOut as unknown;
			(process.stderr as { write: unknown }).write = origErr as unknown;
			process.env.NODE_ENV = prevNode;
		}
	});

	test('rebote registrado no se reenvía', async () => {
		limpiarRebotes();
		registrarRebote('rebotado@posta.test');
		expect(hayRebote('Rebotado@posta.test')).toBe(true);
		let llamados = 0;
		const canal = canalSmtp(async () => {
			llamados++;
		});
		const r = await enviarConReintentos(canal, { destino: 'rebotado@posta.test', plantilla: 'recovery', datos: { enlace: '/x' } }, sinEspera);
		expect(r).toBe('omitido');
		expect(llamados).toBe(0);
		limpiarRebotes();
	});

	test('plantillas en español, misma redacción email/sms, y canal por entorno', () => {
		const mail = renderPlantilla('verificar_email', { codigo: '1' });
		const sms = renderPlantilla('verificar_telefono', { codigo: '1' });
		expect(mail.texto).toContain('código de verificación');
		expect(sms.texto).toContain('código de verificación');
		expect(Object.keys(PLANTILLAS).sort().join(',')).toContain('recovery');
		const prev = process.env.CANAL;
		process.env.CANAL = 'sms';
		expect(canalDesdeEnv({ sms: canalSms(async () => {}) }).nombre).toBe('sms');
		process.env.CANAL = 'smtp';
		expect(canalDesdeEnv({ smtp: canalSmtp(async () => {}) }).nombre).toBe('smtp');
		delete process.env.CANAL;
		expect(canalDesdeEnv().nombre).toBe('log');
		process.env.CANAL = prev;
	});

	test('notificar nunca tira aunque el proveedor falle', async () => {
		const canal = canalSmtp(async () => {
			throw new Error('caído');
		});
		const r = await notificar({ destino: 'a@b.test', plantilla: 'recovery', datos: { enlace: '/x' } }, canal, sinEspera);
		expect(['fallido', 'enviado', 'omitido']).toContain(r);
	});
});
