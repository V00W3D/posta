// TYPE: Declarative/Data
// ROLE: Cifras medidas del repo — única fuente para números en la carpeta.
// RESPONSIBILITY: Centralizar cada cifra con su fecha de medición. Nada de
//                  números hardcodeados repetidos en las secciones.
//                  Endpoints = entradas de apiRoutes en backend/src/api/index.ts
//                  (156, medido por runtime el 09/10/2026; incluye HEAD / y el
//                  canal WebSocket; más /openapi.json y /api-openapi.json
//                  estáticas). El Anexo B se genera de ese registry
//                  (bun run carpeta:api) y hoy trae las mismas 156 rutas.
//                  Tablas = 33 exports pgTable en backend/src/schema/*.ts.
//                  Tests = casos test(/it( en backend/tests (9 archivos);
//                  el frontend verifica con check + lint + build, sin suite.
//                  Sin borradores ni voz (sin endpoints de borradores ni de voz).
// DEFINES: METRICAS y METRICAS_SISTEMA (medido el 09/10/2026).

/** Símbolo exportado `Metrica`. */
export type Metrica = { valor: number; etiqueta: string; unidad?: string };
/** Símbolo exportado `METRICAS_SISTEMA`. */
export const METRICAS_SISTEMA: Record<string, Metrica> = {
	testsFrontend: { valor: 0, etiqueta: 'Tests frontend', unidad: '' },
	testsFrontendArchivos: { valor: 0, etiqueta: 'Archivos de test FE' },
	endpoints: { valor: 156, etiqueta: 'Endpoints' },
	tablas: { valor: 33, etiqueta: 'Tablas' },
	vistas: { valor: 0, etiqueta: 'Vistas' },
	funcionesDb: { valor: 0, etiqueta: 'Funciones DB' },
	triggersDb: { valor: 0, etiqueta: 'Triggers' },
	testsBackend: { valor: 29, etiqueta: 'Tests backend' }
};

/** Cifras verificadas en el repo el 05/10/2026 (ver DOC-01). Si cambian, se cambian acá. */
// Backend: 29 casos en 9 archivos (*.test.ts) en backend/tests; frontend: 0
// archivos *.test.ts (verifica con check + lint + build). Rutas: 156 entradas
// en apiRoutes (verificado por runtime). Tablas: 33 exports pgTable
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
	fechaMedicion: '09/10/2026',
	testsFrontend: METRICAS_SISTEMA.testsFrontend.valor,
	testsFrontendArchivos: METRICAS_SISTEMA.testsFrontendArchivos.valor,
	testsBackend: METRICAS_SISTEMA.testsBackend.valor,
	endpoints: METRICAS_SISTEMA.endpoints.valor,
	tablas: METRICAS_SISTEMA.tablas.valor,
	vistas: METRICAS_SISTEMA.vistas.valor,
	funcionesDb: METRICAS_SISTEMA.funcionesDb.valor,
	triggersDb: METRICAS_SISTEMA.triggersDb.valor,
	horasTfiExigidas: 95,
	seguimientosMinimos: 3
} as const;
