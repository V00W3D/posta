// TYPE: Functional
// ROLE: Tests de INFRA-03 (SMS con fake: plantilla corta, reintentos, sin 500).
// RESPONSIBILITY: Verificar la interfaz SMS sin red ni proveedor real.
// MAIN OPERATION: casos sms/largo/sin-sensible/reintento/no-500 — transporte fake inyectado.

import { describe, expect, test } from 'bun:test';
import {
	canalDesdeEnv,
	canalSms,
	enviarConReintentos,
	notificar,
	transporteSms
} from '../src/modules/notificar/canal.ts';
import { renderPlantilla } from '../src/modules/notificar/plantillas.ts';

const sinEspera = async (_ms: number) => {};

describe('INFRA-03 sms (fake)', () => {
	test('CA-INFRA-03-01: el mensaje cabe en un SMS y no incluye datos sensibles además del código', async () => {
		const sms = renderPlantilla('verificar_telefono', { codigo: '123456' });
		// Un SMS GSM-7: 160 caracteres.
		expect(sms.texto.length).toBeLessThanOrEqual(160);
		expect(sms.texto).toContain('123456');
		// Sin datos sensibles además del código: sin enlace, sin email, sin contraseña ni token.
		expect(sms.texto).not.toMatch(/https?:\/\/|@|contrase|token|pass/i);
	});

	test('sms reintenta 3 veces con backoff y devuelve fallido sin tirar (sin 500)', async () => {
		let intentos = 0;
		const esperas: number[] = [];
		const canal = canalSms(async () => {
			intentos++;
			throw new Error('proveedor caído');
		});
		const r = await enviarConReintentos(
			canal,
			{ destino: '+5493810000000', plantilla: 'verificar_telefono', datos: { codigo: '123456' } },
			async (ms) => {
				esperas.push(ms);
			}
		);
		expect(r).toBe('fallido');
		expect(intentos).toBe(3);
		expect(esperas).toEqual([1000, 4000]);
	});

	test('notificar por sms nunca tira aunque el transporte falle (la petición no ve 500)', async () => {
		const canal = canalSms(async () => {
			throw new Error('caído');
		});
		let tiro = false;
		try {
			await notificar({ destino: '+5493810000000', plantilla: 'verificar_telefono', datos: { codigo: '1' } }, canal, sinEspera);
		} catch {
			tiro = true;
		}
		expect(tiro).toBe(false);
	});

	test('transporte sms usa SMS_URL/SMS_DESDE y texto corto; sin URL falla con mensaje claro', async () => {
		const prevUrl = process.env.SMS_URL;
		const prevDesde = process.env.SMS_DESDE;
		try {
			process.env.SMS_URL = 'https://sms.test/enviar';
			process.env.SMS_DESDE = 'Posta';
			let cuerpo: Record<string, string> = {};
			const fakeFetch = (async (_url: string | URL | Request, init?: RequestInit) => {
				cuerpo = JSON.parse(String(init?.body)) as Record<string, string>;
				return { ok: true } as Response;
			}) as typeof fetch;
			const canal = canalSms(transporteSms(fakeFetch));
			expect(canal.nombre).toBe('sms');
			const r = await enviarConReintentos(
				canal,
				{ destino: '+5493810000000', plantilla: 'verificar_telefono', datos: { codigo: '654321' } },
				sinEspera
			);
			expect(r).toBe('enviado');
			expect(cuerpo.desde).toBe('Posta');
			expect(cuerpo.para).toBe('+5493810000000');
			expect(cuerpo.texto).toContain('654321');
			expect(cuerpo.texto.length).toBeLessThanOrEqual(160);
			// Sin URL configurada: error claro, sin proveedor inventado.
			delete process.env.SMS_URL;
			const sinUrl = canalSms(transporteSms(fakeFetch));
			const r2 = await enviarConReintentos(
				sinUrl,
				{ destino: '+5493810000000', plantilla: 'verificar_telefono', datos: { codigo: '1' } },
				sinEspera
			);
			expect(r2).toBe('fallido');
			const prevCanal = process.env.CANAL;
			try {
				process.env.CANAL = 'sms';
				expect(canalDesdeEnv({ sms: canalSms(async () => {}) }).nombre).toBe('sms');
			} finally {
				if (prevCanal === undefined) delete process.env.CANAL;
				else process.env.CANAL = prevCanal;
			}
		} finally {
			if (prevUrl === undefined) delete process.env.SMS_URL;
			else process.env.SMS_URL = prevUrl;
			if (prevDesde === undefined) delete process.env.SMS_DESDE;
			else process.env.SMS_DESDE = prevDesde;
		}
	});
});
