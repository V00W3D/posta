// TYPE: Declarative/Data
// ROLE: Cifras del proyecto — única fuente para números en la carpeta.
// RESPONSIBILITY: Centralizar cada cifra. Nada de números repetidos en las secciones.
// DEFINES: METRICAS y METRICAS_SISTEMA.

/** Símbolo exportado `Metrica`. */
export type Metrica = { valor: number; etiqueta: string; unidad?: string };
/** Símbolo exportado `METRICAS_SISTEMA`. */
export const METRICAS_SISTEMA: Record<string, Metrica> = {
	historias: { valor: 12, etiqueta: 'Historias de usuario' },
	canales: { valor: 4, etiqueta: 'Canales fijos' },
	tablas: { valor: 36, etiqueta: 'Tablas del modelo' },
	horas: { valor: 95, etiqueta: 'Horas de trabajo', unidad: ' h' }
};

/** Cifras del proyecto al cierre. Si cambian, se cambian acá. */
// en backend/src/schema/*.ts.
/** Estimación GDS (Politi, 2025): parámetros de cátedra y conteos del autor.
 * Tarifa 8 USD/h (C15 §4); 40 USD por PF y 10 PF por mes y desarrollador
 * (C16 §6); mes de 176 h (8 h por día, 22 días); perfil Mid con 2,0 h por
 * punto (C15 §2). Conteos propios: 66 puntos de historia (§7), 180 PF (§7),
 * PERT 99,1 h (§7) y análoga 100 h sobre FLUXX 95 h (§7). */
/** Símbolo exportado `ESTIMACION`. */
export const ESTIMACION = {
	tarifaHoraUsd: 8,
	costPerPfUsd: 40,
	pfPerMonth: 10,
	hoursPerMonth: 176,
	hoursPerPoint: 2.0,
	puntosHistoria: 66,
	horasPlanningPoker: 152,
	puntosFuncion: 180,
	horasPuntosFuncion: 3168,
	horasPert: 99,
	horasAnaloga: 100
} as const;

/** Símbolo exportado `METRICAS`. */
export const METRICAS = {
	fechaMedicion: '15/10/2026',
	historias: METRICAS_SISTEMA.historias.valor,
	canales: METRICAS_SISTEMA.canales.valor,
	tablas: METRICAS_SISTEMA.tablas.valor,
	horas: METRICAS_SISTEMA.horas.valor,
	horasTfiExigidas: 95
} as const;

