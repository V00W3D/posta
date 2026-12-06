// TYPE: Functional
// ROLE: Destino seguro para pedidos salientes del servidor.
// RESPONSIBILITY: Resolver el host y rechazar direcciones internas, seguir
//                 saltos revalidando cada uno y devolver el HTML del destino.
// MAIN OPERATION: traerHtml(url) valida, pide y devuelve el cuerpo; un destino
//                 prohibido lanza 400 sin abrir conexión.
//
// El unfurl pedía lo que viniera: con `http://127.0.0.1:10000/` devolvía la
// tarjeta de un servicio interno, y con la IP de metadatos el pedido quedaba
// colgado. La lista de rangos es la de bucle local, redes privadas y enlace
// local, en IPv4 e IPv6, porque `nip.io` resuelve el literal igual.
import { lookup } from 'node:dns/promises';

/** Milisegundos que puede tardar el destino. */
const LIMITE_MS = 6000;
/** Saltos que se siguen; cada uno se valida de nuevo. */
const SALTOS = 3;
/** Tope del cuerpo que se lee. */
const TOPE_BYTES = 1_000_000;

/** true si la IPv4 cae en un rango que no se debe alcanzar desde el servidor. */
const ipv4Interna = (ip: string): boolean => {
	const p = ip.split('.').map(Number);
	if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
	const [a, b] = p as [number, number, number, number];
	if (a === 0 || a === 10 || a === 127) return true;
	if (a === 100 && b >= 64 && b <= 127) return true;
	if (a === 169 && b === 254) return true;
	if (a === 172 && b >= 16 && b <= 31) return true;
	if (a === 192 && b === 168) return true;
	if (a === 192 && b === 0) return true;
	if (a === 198 && (b === 18 || b === 19)) return true;
	if (a >= 224) return true;
	return false;
};

/** true si la IPv6 es de bucle, privada, enlace local o multicast. */
const ipv6Interna = (ip: string): boolean => {
	const d = ip.toLowerCase().split('%')[0] ?? '';
	if (d === '::' || d === '::1') return true;
	// IPv4 mapeada: se juzga la parte IPv4.
	const mapeada = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(d);
	if (mapeada?.[1]) return ipv4Interna(mapeada[1]);
	if (/^f[cd]/.test(d)) return true;
	if (/^fe[89ab]/.test(d)) return true;
	if (/^ff/.test(d)) return true;
	return false;
};

/** Nombres que nunca salen a internet aunque resuelvan. */
const nombreProhibido = (host: string): boolean =>
	/^(localhost|.*\.localhost|.*\.local|.*\.internal|.*\.home\.arpa)$/i.test(host);

/**
 * Valida el destino y devuelve la URL normalizada.
 * @param crudo URL pedida por el cliente.
 * @returns URL segura para pedir.
 * @throws HTTPException 400 si el destino es interno o no es http(s).
 */
/** Valida y normaliza un destino; exportada para el pedido del favicon. */
export const urlSegura = async (crudo: string): Promise<URL> => {
	let url: URL;
	try {
		url = new URL(crudo);
	} catch {
		throw new Error('url: no es una URL válida');
	}
	if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('url: solo http(s)');
	if (url.port && url.port !== '80' && url.port !== '443') throw new Error('url: puerto no permitido');
	if (nombreProhibido(url.hostname)) throw new Error('url: destino no permitido');
	// El host puede ser un literal: se valida sin preguntar al DNS.
	const literal = /^\[?([0-9a-f:.]+)\]?$/i.exec(url.hostname)?.[1];
	if (literal && (literal.includes(':') ? ipv6Interna(literal) : ipv4Interna(literal))) {
		throw new Error('url: destino no permitido');
	}
	// Y si es un nombre, todas sus direcciones tienen que ser públicas: `nip.io`
	// y compañía resuelven `127.0.0.1.x` a bucle local.
	let direcciones: { address: string; family: number }[] = [];
	try {
		direcciones = await lookup(url.hostname, { all: true });
	} catch {
		throw new Error('url: no se pudo resolver el destino');
	}
	if (direcciones.length === 0) throw new Error('url: no se pudo resolver el destino');
	for (const d of direcciones) {
		if (d.family === 4 ? ipv4Interna(d.address) : ipv6Interna(d.address)) {
			throw new Error('url: destino no permitido');
		}
	}
	return url;
};

/** Lee hasta el tope y devuelve el texto. */
const leer = async (res: Response): Promise<string> => {
	const reader = res.body?.getReader();
	if (!reader) return '';
	const trozos: Uint8Array[] = [];
	let total = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done || !value) break;
		trozos.push(value);
		total += value.length;
		if (total >= TOPE_BYTES) break;
	}
	void reader.cancel().catch(() => {});
	const bytes = new Uint8Array(total);
	let at = 0;
	for (const t of trozos) {
		bytes.set(t, at);
		at += t.length;
	}
	return Buffer.from(bytes).toString('utf8');
};

/** Pide el HTML del destino siguiendo saltos ya validados. */
export const traerHtml = async (crudo: string): Promise<{ html: string; final: URL }> => {
	let actual = await urlSegura(crudo);
	for (let salto = 0; salto <= SALTOS; salto++) {
		const res = await fetch(actual, {
			// El salto se sigue a mano: con `follow` un 302 a la red interna
			// pasaría sin volver a mirar el destino.
			redirect: 'manual',
			signal: AbortSignal.timeout(LIMITE_MS),
			headers: { 'user-agent': 'posta-linkbot/1.0', accept: 'text/html' }
		});
		if ([301, 302, 303, 307, 308].includes(res.status)) {
			const siguiente = res.headers.get('location');
			if (!siguiente) throw new Error('url: el destino redirige sin destino');
			actual = await urlSegura(new URL(siguiente, actual).toString());
			continue;
		}
		const tipo = res.headers.get('content-type') ?? '';
		if (tipo && !/text\/html|application\/xhtml/i.test(tipo)) {
			throw new Error('url: el destino no es una página');
		}
		return { html: await leer(res), final: actual };
	}
	throw new Error('url: demasiadas redirecciones');
};
