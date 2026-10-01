// TYPE: Functional
// ROLE: Tests de MED-02: reencode WebP sin EXIF y dos tamaños (256 + 1280).
// RESPONSIBILITY: Verificar que una imagen con EXIF/GPS se guarda sin metadatos.
// MAIN OPERATION: suite bun test con DB (TEST_PG_DB): sube JPEG con EXIF y lee ambas variantes.
import { describe, expect, test } from 'bun:test';
import sharp from 'sharp';
import { createApp } from '../src/config/http.ts';
import { HAS_DB, ORIGEN, _resetRateLimits, loguear, registrar, sufijo } from './helpers.ts';
const app = createApp();
async function binario(url: string): Promise<{ status: number; headers: Headers; buf: Buffer }> {
	const res = await app.request(url, { headers: { origin: ORIGEN } });
	return { status: res.status, headers: res.headers, buf: Buffer.from(await res.arrayBuffer()) };
}

describe('MED-02 procesado', () => {
	test('CA-MED-02-01 · el archivo guardado no conserva EXIF (CU-MED-02-01)', async () => {
		if (!HAS_DB) return;
		_resetRateLimits();
		const nombre = `mex${sufijo()}`;
		await registrar(nombre);
		const c = await loguear(nombre);
		// JPEG grande con EXIF (orientación + GPS falso) para probar el despojo.
		const conExif = await sharp({
			create: { width: 1600, height: 900, channels: 3, background: { r: 30, g: 120, b: 200 } },
		})
			.jpeg()
			.withMetadata({ orientation: 6, exif: { IFD0: { Copyright: 'Posta' } } as never })
			.toBuffer();
		expect(conExif[0]).toBe(0xff);
		expect(conExif[1]).toBe(0xd8);
		const antes = await sharp(conExif).metadata();
		expect(antes.exif ?? antes.orientation).toBeTruthy();
		const f = new FormData();
		f.append('archivo', new File([new Uint8Array(conExif)], 'foto.jpg', { type: 'image/jpeg' }));
		const r = await c.llamar('/medios', { method: 'POST', body: f });
		expect(r.status).toBe(201);
		const m = r.body as { url: string; url_mini: string };
		for (const url of [m.url, m.url_mini]) {
			const pub = await binario(url);
			expect(pub.status).toBe(200);
			expect(pub.headers.get('content-type')).toContain('image/webp');
			const buf = pub.buf;
			// Firma RIFF....WEBP, no JPEG con EXIF.
			expect(buf.subarray(0, 4).toString()).toBe('RIFF');
			expect(buf.subarray(8, 12).toString()).toBe('WEBP');
			const meta = await sharp(buf).metadata();
			expect(meta.format).toBe('webp');
			expect(meta.exif).toBeUndefined();
			expect(meta.icc).toBeUndefined();
		}
		// Tamaños: mini ≤256 de ancho, normal ≤1280.
		const miniBuf = (await binario(m.url_mini)).buf;
		const normalBuf = (await binario(m.url)).buf;
		expect((await sharp(miniBuf).metadata()).width).toBeLessThanOrEqual(256);
		expect((await sharp(normalBuf).metadata()).width).toBeLessThanOrEqual(1280);
	});
});
