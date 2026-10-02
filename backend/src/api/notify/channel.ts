// TYPE: Functional
// ROLE: Interfaz Canal de notificaciones (log/smtp/sms) con cola, reintentos y rebotes.
// RESPONSIBILITY: Enviar por plantilla sin romper la petición, con backoff en proceso y sin secretos en logs prod.
// MAIN OPERATION: enviar/notificar — encola con reintentos; falla si (destino vacío o rebotado se omite).

// PENDIENTE proveedor/dominio/SPF: sin credenciales reales.
// Elegir proveedor de email y SMS y dominio remitente con SPF/DKIM;
// completar SMTP_URL/SMTP_DESDE/SMS_URL/SMS_DESDE por entorno (ver .env.example).

import { log } from '../../config/logger.ts';
import { enmascarar } from '../../modules/auth/services/codigos.ts';
import { PLANTILLAS, renderPlantilla, type PlantillaClave, type PlantillaDatos } from './templates.ts';

/** Pedido de envío: destino + plantilla con sus datos. */
export type Envio = { destino: string; plantilla: PlantillaClave; datos: PlantillaDatos };

export type Canal = {
	readonly nombre: 'log' | 'smtp' | 'sms';
	enviar: (e: Envio) => Promise<void>;
};

export type Transporte = (e: Envio & { asunto: string; texto: string }) => Promise<void>;

const esProd = (): boolean => {
	return process.env.NODE_ENV === 'production' || process.env.BUN_MODE === 'prod';
};

const secretoDe = (e: Envio): string | null => {
	const p = PLANTILLAS[e.plantilla];
	if (p?.secreto === 'codigo') return e.datos.codigo ?? null;
	if (p?.secreto === 'enlace') return e.datos.enlace ?? null;
	return null;
};

/** Canal log: conserva el comportamiento actual (código al log) salvo en prod. */
export const canalLog = (): Canal => {
	return {
		nombre: 'log',
		async enviar(e) {
			if (esProd()) {
				log.info(JSON.stringify({ evento: 'notificación', destino: enmascarar(e.destino), plantilla: e.plantilla }));
				return;
			}
			const { asunto, texto } = renderPlantilla(e.plantilla, e.datos);
			// Excepcion FUND-01: sin SMTP/SMS real, el codigo viaja al log en no-prod.
			log.canal('notificacion', { destino: enmascarar(e.destino), plantilla: e.plantilla, asunto, texto });
		}
	};
};

const canalConTransporte = (nombre: 'smtp' | 'sms', transportar: Transporte): Canal => {
	return {
		nombre,
		async enviar(e) {
			const { asunto, texto } = renderPlantilla(e.plantilla, e.datos);
			await transportar({ ...e, asunto, texto });
			if (!esProd()) log.info(JSON.stringify({ evento: `notificación ${nombre}`, destino: enmascarar(e.destino), plantilla: e.plantilla }));
			else log.info(JSON.stringify({ evento: `notificación ${nombre}`, destino: enmascarar(e.destino), plantilla: e.plantilla }));
		}
	};
};

/** Transporte SMTP por entorno (sin credenciales reales): POST a SMTP_URL con el mensaje. */
export const transporteSmtp = (fetchFn: typeof fetch = fetch): Transporte => {
	return async (e) => {
		const url = process.env.SMTP_URL ?? '';
		if (!url) throw new Error('SMTP_URL no configurada (PENDIENTE proveedor/dominio/SPF)');
		const r = await fetchFn(url, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ desde: process.env.SMTP_DESDE ?? 'posta@localhost', para: e.destino, asunto: e.asunto, texto: e.texto })
		});
		if (!r.ok) throw new Error(`SMTP falló: ${r.status}`);
	};
};

/** Transporte SMS por entorno (sin credenciales reales): POST a SMS_URL con el mensaje. */
export const transporteSms = (fetchFn: typeof fetch = fetch): Transporte => {
	return async (e) => {
		const url = process.env.SMS_URL ?? '';
		if (!url) throw new Error('SMS_URL no configurada (PENDIENTE proveedor)');
		const r = await fetchFn(url, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ desde: process.env.SMS_DESDE ?? 'Posta', para: e.destino, texto: e.texto })
		});
		if (!r.ok) throw new Error(`SMS falló: ${r.status}`);
	};
};

export const canalSmtp = (t: Transporte = transporteSmtp()): Canal => {
	return canalConTransporte('smtp', t);
};

export const canalSms = (t: Transporte = transporteSms()): Canal => {
	return canalConTransporte('sms', t);
};

/** Elige por entorno: CANAL=email|sms; sin CANAL o en test/dev, log. Acepta canal ya armado o transporte. */
export const canalDesdeEnv = (o: { smtp?: Canal | Transporte; sms?: Canal | Transporte } = {}): Canal => {
	const c = (process.env.CANAL ?? '').trim().toLowerCase();
	const como = (x: Canal | Transporte | undefined, nombre: 'smtp' | 'sms'): Canal | null => {
		if (!x) return null;
		if (typeof (x as Canal).enviar === 'function') return x as Canal;
		return canalConTransporte(nombre, x as Transporte);
	};
	if (c === 'smtp' || c === 'email') return como(o.smtp, 'smtp') ?? canalSmtp();
	if (c === 'sms') return como(o.sms, 'sms') ?? canalSms();
	return canalLog();
};

// Rebotes: destinos que rebotaron no se reenvían (en proceso; sin servicio externo).
const rebotes = new Set<string>();

/** Registra un rebote o queja para no reenviar a ese destino. */
export const registrarRebote = (destino: string): void => {
	rebotes.add(destino.trim().toLowerCase());
};

export const hayRebote = (destino: string): boolean => {
	return rebotes.has(destino.trim().toLowerCase());
};

/** Solo tests: limpia el registro en proceso. */
export const limpiarRebotes = (): void => {
	rebotes.clear();
};

const ESPERAS_MS = [0, 1000, 4000];
const MAX_INTENTOS = ESPERAS_MS.length;

/** Envía con reintentos y espera creciente; nunca tira (no rompe la petición). */
export const enviarConReintentos = async (canal: Canal, e: Envio, espera: (ms: number) => Promise<void> = Bun.sleep): Promise<'enviado' | 'omitido' | 'fallido'> => {
	if (!e.destino.trim()) return 'omitido';
	if (hayRebote(e.destino)) {
		log.info(JSON.stringify({ evento: 'notificación omitida por rebote', destino: enmascarar(e.destino) }));
		return 'omitido';
	}
	for (let i = 0; i < MAX_INTENTOS; i++) {
		if (ESPERAS_MS[i]! > 0) await espera(ESPERAS_MS[i]!);
		try {
			await canal.enviar(e);
			return 'enviado';
		} catch (err) {
			log.warn(JSON.stringify({ evento: 'reintento de notificación', intento: i + 1, plantilla: e.plantilla, error: err instanceof Error ? err.message : String(err) }));
		}
	}
	return 'fallido';
};

/**
 * Punto único de envío; encola en proceso sin bloquear ni tirar.
 * Falla si: nunca tira; una falla del proveedor queda en warn y devuelve 'fallido'.
 */
export const notificar = (e: Envio, canal: Canal = canalDesdeEnv(), espera?: (ms: number) => Promise<void>): Promise<'enviado' | 'omitido' | 'fallido'> => {
	const p = enviarConReintentos(canal, e, espera);
	// Sin romper la petición: el llamante no espera al proveedor.
	void p.catch(() => {});
	return p;
};

export { secretoDe };
