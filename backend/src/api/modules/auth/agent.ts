/**
 * Lectura del user-agent.
 *
 * No hay librería: son unos pocos fragmentos que importan y así se puede
 * explicar en la defensa. Devuelve qué navegador, sobre qué sistema, en qué
 * forma (escritorio, teléfono, tablet) y si es un navegador, la app o un
 * programa. La etiqueta es la que se le muestra a la persona.
 */

/** Sistema operativo reconocido. */
export type Plataforma = 'windows' | 'macos' | 'linux' | 'android' | 'ios' | 'chromeos' | 'desconocido';
/** Forma del dispositivo. */
export type Forma = 'escritorio' | 'movil' | 'tablet' | 'desconocido';
/** Qué clase de cliente abrió la sesión. */
export type Cliente = 'navegador' | 'app' | 'programa' | 'desconocido';

/** Lo que se puede decir del cliente que abrió una sesión. */
export type Agente = {
	navegador: string;
	sistema: string;
	plataforma: Plataforma;
	forma: Forma;
	cliente: Cliente;
	modelo: string | null;
	/** «Chrome en Linux», «App en Android». */
	etiqueta: string;
};

/** Un modelo de teléfono entra en un renglón; más largo es basura del UA. */
const LARGO_MODELO = 40;

const SISTEMAS: Record<Plataforma, string> = {
	windows: 'Windows',
	macos: 'macOS',
	linux: 'Linux',
	android: 'Android',
	ios: 'iOS',
	chromeos: 'ChromeOS',
	desconocido: 'Sistema desconocido'
};

/** Primer token que coincide, en orden: el más específico primero. */
const primerMatch = (s: string, reglas: [RegExp, string][]): string | null => {
	for (const [re, valor] of reglas) if (re.test(s)) return valor;
	return null;
};

/** La app propia se anuncia en el UA; si no, se reconoce por el programa. */
const clienteDe = (ua: string, s: string): Cliente => {
	if (/\bposta\//i.test(ua) || /\bpostaapp\b/i.test(ua)) return 'app';
	if (!/^mozilla\//i.test(s)) return 'programa';
	return 'navegador';
};

const formaDe = (s: string, plataforma: Plataforma, cliente: Cliente): Forma => {
	if (/ipad|tablet/i.test(s)) return 'tablet';
	if (/mobile|android|iphone/i.test(s)) return 'movil';
	if (cliente === 'app') return plataforma === 'ios' || plataforma === 'android' ? 'movil' : 'escritorio';
	if (plataforma === 'desconocido') return 'desconocido';
	return 'escritorio';
};

/** Lee el user-agent y devuelve lo que se puede afirmar, sin adivinar de más. */
export const parseAgent = (ua: string | null): Agente => {
	const s = (ua ?? '').trim();

	const plataforma = ((): Plataforma => {
		if (/windows/i.test(s)) return 'windows';
		if (/cros/i.test(s)) return 'chromeos';
		if (/android/i.test(s)) return 'android';
		if (/iphone|ipad|ipod/i.test(s)) return 'ios';
		if (/mac os|macintosh/i.test(s)) return 'macos';
		if (/linux|x11/i.test(s)) return 'linux';
		return 'desconocido';
	})();

	const navegador =
		primerMatch(s, [
			[/edg\//i, 'Edge'],
			[/opr\/|opera/i, 'Opera'],
			[/samsungbrowser/i, 'Samsung Internet'],
			[/firefox|fxios/i, 'Firefox'],
			[/crios|chrom(e|ium)|headlesschrome/i, 'Chrome'],
			[/safari/i, 'Safari'],
			[/curl/i, 'curl'],
			[/undici/i, 'undici'],
			[/bun\//i, 'Bun']
		]) ?? 'Navegador desconocido';

	const cliente = clienteDe(ua ?? '', s);
	const forma = formaDe(s, plataforma, cliente);

	// Modelo en Android: «; Pixel 7 Build/» o «; SM-G991B)».
	const modelo =
		/;\s*([^;()]+?)\s+Build\//i.exec(s)?.[1] ??
		(/iphone/i.test(s) ? 'iPhone' : /ipad/i.test(s) ? 'iPad' : null);

	const quien = cliente === 'app' ? 'App' : cliente === 'programa' ? navegador : navegador;

	return {
		navegador,
		sistema: SISTEMAS[plataforma],
		plataforma,
		forma,
		cliente,
		modelo: modelo && modelo.length <= LARGO_MODELO ? modelo : null,
		etiqueta: `${quien} en ${SISTEMAS[plataforma]}`
	};
};

/** Clave estable para agrupar sesiones del mismo dispositivo (sin versión). */
export const claveDispositivo = (agente: Agente): string =>
	[agente.cliente, agente.plataforma, agente.forma, agente.navegador, agente.modelo ?? ''].join('|');
