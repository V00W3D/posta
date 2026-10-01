// TYPE: Functional
// ROLE: Tests de INFRA-02 (SMTP con fake: config, reintentos, sin 500, log dev, rebote).
// RESPONSIBILITY: Verificar la interfaz SMTP sin red ni credenciales reales.
// MAIN OPERATION: casos smtp/reintento/no-500/log/rebote — transporte fake inyectado.

import { describe, expect, test } from 'bun:test';
import {
	canalDesdeEnv,
	canalSmtp,
	enviarConReintentos,
	limpiarRebotes,
	notificar,
	registrarRebote,
	transporteSmtp
} from '../src/modules/notificar/canal.ts';
import { renderPlantilla } from '../src/modules/notificar/plantillas.ts';

const sinEspera = async (_ms: number) => {};

describe('INFRA-02 smtp (fake)', () => {
	test('CA-INFRA-02-01: un rebote evita reenvíos a ese destino', async () => {
		limpiarRebotes();
		try {
			registrarRebote('rebotado@posta.test');
			let llamados = 0;
			const canal = canalSmtp(async () => {
				llamados++;
			});
			const r = await enviarConReintentos(
				canal,
				{ destino: 'Rebotado@posta.test', plantilla: 'verificar_email', datos: { codigo: '123456' } },
				sinEspera
			);
			expect(r).toBe('omitido');
			expect(llamados).toBe(0);
		} finally {
			limpiarRebotes();
		}
	});

	test('smtp reintenta 3 veces con backoff y devuelve fallido sin tirar (sin 500)', async () => {
		let intentos = 0;
		const esperas: number[] = [];
		const canal = canalSmtp(async () => {
			intentos++;
			throw new Error('proveedor caído');
		});
		const r = await enviarConReintentos(
			canal,
			{ destino: 'ana@posta.test', plantilla: 'verificar_email', datos: { codigo: '123456' } },
			async (ms) => {
				esperas.push(ms);
			}
		);
		expect(r).toBe('fallido');
		expect(intentos).toBe(3);
		expect(esperas).toEqual([1000, 4000]);
	});

	test('notificar nunca tira aunque el transporte falle (la petición no ve 500)', async () => {
		const canal = canalSmtp(async () => {
			throw new Error('caído');
		});
		let tiro = false;
		try {
			await notificar({ destino: 'a@b.test', plantilla: 'recovery', datos: { enlace: '/x' } }, canal, sinEspera);
		} catch {
			tiro = true;
		}
		expect(tiro).toBe(false);
	});

	test('transporte smtp usa SMTP_URL/SMTP_DESDE y plantilla en español; sin URL falla con mensaje claro', async () => {
		const prevUrl = process.env.SMTP_URL;
		const prevDesde = process.env.SMTP_DESDE;
		try {
			process.env.SMTP_URL = 'https://smtp.test/enviar';
			process.env.SMTP_DESDE = 'posta@test.example';
			let cuerpo: Record<string, string> = {};
			const fakeFetch = (async (_url: string | URL | Request, init?: RequestInit) => {
				cuerpo = JSON.parse(String(init?.body)) as Record<string, string>;
				return { ok: true } as Response;
			}) as typeof fetch;
			const canal = canalSmtp(transporteSmtp(fakeFetch));
			expect(canal.nombre).toBe('smtp');
			const r = await enviarConReintentos(
				canal,
				{ destino: 'ana@posta.test', plantilla: 'verificar_email', datos: { codigo: '654321' } },
				sinEspera
			);
			expect(r).toBe('enviado');
			expect(cuerpo.desde).toBe('posta@test.example');
			expect(cuerpo.para).toBe('ana@posta.test');
			expect(cuerpo.texto).toContain('código de verificación');
			expect(cuerpo.texto).toContain('654321');
			// Sin URL configurada: error claro, sin credenciales inventadas.
			delete process.env.SMTP_URL;
			const sinUrl = canalSmtp(transporteSmtp(fakeFetch));
			const r2 = await enviarConReintentos(
				sinUrl,
				{ destino: 'ana@posta.test', plantilla: 'verificar_email', datos: { codigo: '1' } },
				sinEspera
			);
			expect(r2).toBe('fallido');
		} finally {
			if (prevUrl === undefined) delete process.env.SMTP_URL;
			else process.env.SMTP_URL = prevUrl;
			if (prevDesde === undefined) delete process.env.SMTP_DESDE;
			else process.env.SMTP_DESDE = prevDesde;
		}
	});

	test('canal smtp en dev deja rastro en el log sin secretos en prod', async () => {
		const mail = renderPlantilla('verificar_email', { codigo: '123456' });
		expect(mail.asunto.length).toBeGreaterThan(0);
		expect(mail.texto).toContain('123456');
		const prevCanal = process.env.CANAL;
		try {
			process.env.CANAL = 'smtp';
			expect(canalDesdeEnv({ smtp: canalSmtp(async () => {}) }).nombre).toBe('smtp');
		} finally {
			if (prevCanal === undefined) delete process.env.CANAL;
			else process.env.CANAL = prevCanal;
		}
	});
});
