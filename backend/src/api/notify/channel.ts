// TYPE: Functional
// ROLE: Interfaz Channel de notifications (log/smtp/sms) con cola, reintentos y bounces.
// RESPONSIBILITY: Enviar por template sin romper la petición, con backoff en proceso y sin secretos en logs prod.
// MAIN OPERATION: send/notify — encola con reintentos; falla si (destino vacío o rebotado se omite).

// El correo sale por SMTP real (nodemailer). El SMS queda como canal previsto,
// sin proveedor: su transporte espera SMS_URL por entorno (ver .env.example).

import { log } from '../../api/telemetry.ts';
import { mask } from '../modules/auth/session.ts';
import { PLANTILLAS, renderPlantilla, type PlantillaKey, type PlantillaDatos } from './templates.ts';

/** Pedido de envío: to + template con sus data. */
export type Delivery = { to: string; template: PlantillaKey; data: PlantillaDatos };

/** Canal de envío (log, smtp o sms) con su nombre y función de envío. */
export type Channel = {
	readonly name: 'log' | 'smtp' | 'sms' | 'brevo';
	send: (e: Delivery) => Promise<void>;
};

/** Transporte crudo: envía asunto, texto y HTML ya renderizados. */
export type Transport = (e: Delivery & { subject: string; text: string; html: string }) => Promise<void>;

const isProd = (): boolean => {
	return process.env.NODE_ENV === 'production' || process.env.BUN_MODE === 'prod';
};

/** Channel log: conserva el comportamiento actual (código al log) salvo en prod. */
export const logChannel = (): Channel => {
	return {
		name: 'log',
		send: async (e) => {
			if (isProd()) {
				log.info(JSON.stringify({ evento: 'notificación', destino: mask(e.to), plantilla: e.template }));
				return;
			}
			const { asunto: subject, text } = renderPlantilla(e.template, e.data);
			// Excepcion FUND-01: sin SMTP/SMS real, el codigo viaja al log en no-prod.
			log.canal('notificacion', { destino: mask(e.to), plantilla: e.template, asunto: subject, text });
		}
	};
};

const channelWithTransport = (name: 'smtp' | 'sms' | 'brevo', transport: Transport): Channel => {
	return {
		name,
		send: async (e) => {
			const { asunto: subject, text, html } = renderPlantilla(e.template, e.data);
			await transport({ ...e, subject, text, html });
			if (!isProd()) log.info(JSON.stringify({ evento: `notificación ${name}`, destino: mask(e.to), plantilla: e.template }));
			else log.info(JSON.stringify({ evento: `notificación ${name}`, destino: mask(e.to), plantilla: e.template }));
		}
	};
};

/** Transport de correo por SMTP real (nodemailer); acepta un inyector para pruebas. */
export const smtpTransport = (
	crearEnvio?: (e: { subject: string; text: string; html: string }) => Promise<void>
): Transport => {
	return async (e) => {
		// El inyector va primero: permite probar el canal sin credenciales.
		if (crearEnvio) return crearEnvio({ subject: e.subject, text: e.text, html: e.html });
		const user = process.env.SMTP_USER ?? '';
		const clave = process.env.SMTP_CLAVE ?? '';
		if (!user || !clave) throw new Error('SMTP_USER/SMTP_CLAVE no configuradas (falta cuenta de correo)');
		const { createTransport } = await import('nodemailer');
		const transporte = createTransport({
			host: process.env.SMTP_HOST ?? 'smtp.gmail.com',
			port: Number(process.env.SMTP_PORT ?? 587),
			secure: false,
			auth: { user, pass: clave }
		});
		await transporte.sendMail({
			from: process.env.SMTP_DESDE ?? `Posta <${user}>`,
			to: e.to,
			subject: e.subject,
			text: e.text,
			html: e.html
		});
	};
};

/**
 * Transport por HTTPS (Brevo): los planes gratuitos de PaaS bloquean el SMTP
 * saliente, así que el correo sale por API. La clave va en BREVO_CLAVE.
 */
export const brevoTransport = (fetchFn: typeof fetch = fetch): Transport => {
	return async (e) => {
		const clave = process.env.BREVO_CLAVE ?? '';
		if (!clave) throw new Error('BREVO_CLAVE no configurada (falta la clave de la API)');
		const remitente = process.env.SMTP_DESDE ?? process.env.SMTP_USER ?? '';
		const correo = (remitente.match(/<([^>]+)>/)?.[1] ?? remitente).trim();
		const r = await fetchFn('https://api.brevo.com/v3/smtp/email', {
			method: 'POST',
			headers: { 'content-type': 'application/json', 'api-key': clave },
			body: JSON.stringify({
				sender: { email: correo, name: 'Posta' },
				to: [{ email: e.to }],
				subject: e.subject,
				htmlContent: e.html,
				textContent: e.text
			})
		});
		if (!r.ok) throw new Error(`Brevo falló: ${r.status} ${(await r.text()).slice(0, 200)}`);
	};
};

/** Transport SMS por entorno (sin credenciales reales): POST a SMS_URL con el mensaje. */
export const smsTransport = (fetchFn: typeof fetch = fetch): Transport => {
	return async (e) => {
		const url = process.env.SMS_URL ?? '';
		if (!url) throw new Error('SMS_URL no configurada (PENDIENTE proveedor)');
		const r = await fetchFn(url, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ desde: process.env.SMS_DESDE ?? 'Posta', para: e.to, texto: e.text })
		});
		if (!r.ok) throw new Error(`SMS falló: ${r.status}`);
	};
};

/**
 * Arma un canal SMTP sobre un transporte dado.
 * @param t Transporte a usar (por defecto el de entorno). @returns Canal smtp.
 */
export const smtpChannel = (t: Transport = smtpTransport()): Channel => {
	return channelWithTransport('smtp', t);
};

/**
 * Arma un canal SMS sobre un transporte dado.
 * @param t Transporte a usar (por defecto el de entorno). @returns Canal sms.
 */
export const smsChannel = (t: Transport = smsTransport()): Channel => {
	return channelWithTransport('sms', t);
};

/** Canal HTTP (Brevo) sobre un transporte dado. */
export const brevoChannel = (t: Transport = brevoTransport()): Channel => channelWithTransport('brevo', t);

/** Elige por entorno: CANAL=email|brevo|sms; sin CANAL o en test/dev, log. Acepta canal ya armado o transporte. */
export const channelFromEnv = (o: { smtp?: Channel | Transport; sms?: Channel | Transport; brevo?: Channel | Transport } = {}): Channel => {
	const c = (process.env.CANAL ?? '').trim().toLowerCase();
	const wrapChannel = (x: Channel | Transport | undefined, name: 'smtp' | 'sms' | 'brevo'): Channel | null => {
		if (!x) return null;
		if (typeof (x as Channel).send === 'function') return x as Channel;
		return channelWithTransport(name, x as Transport);
	};
	if (c === 'smtp' || c === 'email') return wrapChannel(o.smtp, 'smtp') ?? smtpChannel();
	if (c === 'sms') return wrapChannel(o.sms, 'sms') ?? smsChannel();
	if (c === 'brevo') return wrapChannel(o.brevo, 'brevo') ?? brevoChannel();
	return logChannel();
};

// Rebotes: destinos que rebotaron no se reenvían (en proceso; sin servicio externo).
const bounces = new Set<string>();

/**
 * Dice si el destino rebotó (para no reenviarle).
 * @param to Destino a consultar. @returns True si tiene rebote registrado.
 */
export const hasBounce = (to: string): boolean => {
	return bounces.has(to.trim().toLowerCase());
};

const BACKOFF_MS = [0, 1000, 4000];
const MAX_ATTEMPTS = BACKOFF_MS.length;

/** Envía con reintentos y espera creciente; nunca tira (no rompe la petición). */
export const sendWithRetries = async (channel: Channel, e: Delivery, wait: (ms: number) => Promise<void> = Bun.sleep): Promise<'sent' | 'skipped' | 'failed'> => {
	if (!e.to.trim()) return 'skipped';
	if (hasBounce(e.to)) {
		log.info(JSON.stringify({ evento: 'notificación omitida por rebote', destino: mask(e.to) }));
		return 'skipped';
	}
	for (let i = 0; i < MAX_ATTEMPTS; i++) {
		if (BACKOFF_MS[i]! > 0) await wait(BACKOFF_MS[i]!);
		try {
			await channel.send(e);
			return 'sent';
		} catch (err) {
			// Muchos fallos de SMTP traen mensaje vacío y el dato útil está en
			// `code` (ETIMEDOUT, ECONNECTION, EAUTH): sin eso no se diagnostica.
			const fallo = err as { message?: string; code?: string; errno?: number };
			const causa = [fallo?.code, fallo?.message || '(sin mensaje)'].filter(Boolean).join(': ');
			log.warn(JSON.stringify({ evento: 'reintento de notificación', intento: i + 1, plantilla: e.template, error: causa }));
		}
	}
	return 'failed';
};

/**
 * Punto único de envío; encola en proceso sin bloquear ni tirar.
 * Falla si: nunca tira; una falla del proveedor queda en warn y devuelve 'failed'.
 */
export const notify = (e: Delivery, channel: Channel = channelFromEnv(), wait?: (ms: number) => Promise<void>): Promise<'sent' | 'skipped' | 'failed'> => {
	const p = sendWithRetries(channel, e, wait);
	// Sin romper la petición: el llamante no espera al proveedor.
	void p.catch(() => {});
	return p;
}
