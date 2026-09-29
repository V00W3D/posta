// TYPE: Functional
// ROLE: Métricas en proceso del backend (ruta×status, latencia, 5xx, pool).
// RESPONSIBILITY: Registrar cada respuesta y exponer el snapshot para GET /metricas.
// MAIN OPERATION: registrar/p snapshot — agrega duracion_ms; falla si (nunca tira).

// Métricas mínimas de INFRA-06, en proceso y sin servicio externo.
// Alertas (documentadas, sin paginador externo): el snapshot trae `alertas`
// con dos señales calculadas sobre la ventana en memoria:
// - tasa_5xx_alta: se activa si 5xx / total >= 0.05 con al menos 20 peticiones.
// - db_no_disponible: la informa GET /lista (readiness), no este módulo.
// Umbrales: TASA_5XX_UMBRAL = 0.05, TASA_5XX_MIN_MUESTRAS = 20.

export const TASA_5XX_UMBRAL = 0.05;
export const TASA_5XX_MIN_MUESTRAS = 20;

type Celda = { total: number; msTotal: number; msMax: number; porStatus: Record<string, number> };

const celdas = new Map<string, Celda>();
let cincoxx = 0;
let total = 0;

function clave(ruta: string, metodo: string): string {
	return `${metodo} ${ruta}`;
}

// Propósito: anotar una respuesta; la latencia la mide el middleware de http.ts.
// Qué falla si: nunca tira; una ruta ausente se agrupa como 'desconocida'.
export function registrar(ruta: string, metodo: string, status: number, duracionMs: number): void {
	try {
		const k = clave(ruta || 'desconocida', metodo || '?');
		let c = celdas.get(k);
		if (!c) {
			c = { total: 0, msTotal: 0, msMax: 0, porStatus: {} };
			celdas.set(k, c);
		}
		c.total += 1;
		c.msTotal += duracionMs;
		if (duracionMs > c.msMax) c.msMax = duracionMs;
		const s = String(status);
		c.porStatus[s] = (c.porStatus[s] ?? 0) + 1;
		total += 1;
		if (status >= 500) cincoxx += 1;
	} catch {
		// Medir jamás rompe la petición.
	}
}

export type Snapshot = {
	total: number;
	cincoxx: number;
	tasa5xx: number;
	porRuta: Record<string, { total: number; latenciaMediaMs: number; latenciaMaxMs: number; porStatus: Record<string, number> }>;
	pool: { max: number };
	alertas: { tasa5xxAlta: boolean; umbral5xx: number; muestrasMinimas: number };
};

// Propósito: foto actual para GET /metricas, con la señal de alerta calculada.
// Qué falla si: nunca tira; con cero peticiones la tasa es 0.
export function snapshot(poolMax: number): Snapshot {
	const porRuta: Snapshot['porRuta'] = {};
	for (const [k, c] of celdas) {
		porRuta[k] = {
			total: c.total,
			latenciaMediaMs: c.total ? Math.round((c.msTotal / c.total) * 10) / 10 : 0,
			latenciaMaxMs: c.msMax,
			porStatus: { ...c.porStatus }
		};
	}
	const tasa = total ? cincoxx / total : 0;
	return {
		total,
		cincoxx,
		tasa5xx: Math.round(tasa * 10000) / 10000,
		porRuta,
		pool: { max: poolMax },
		alertas: {
			tasa5xxAlta: total >= TASA_5XX_MIN_MUESTRAS && tasa >= TASA_5XX_UMBRAL,
			umbral5xx: TASA_5XX_UMBRAL,
			muestrasMinimas: TASA_5XX_MIN_MUESTRAS
		}
	};
}

// Solo tests: vacía la ventana en memoria.
export function limpiarMetricas(): void {
	celdas.clear();
	cincoxx = 0;
	total = 0;
}
