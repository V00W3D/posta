// TYPE: Declarative/Data
// ROLE: Cifras medidas del repo — única fuente para números en la carpeta.
// RESPONSIBILITY: Centralizar cada cifra con su fecha de medición. Nada de
//                  números hardcodeados repetidos en las secciones.
//                  Endpoints = contratos registrados en backend/src/api/index.ts
//                  (medidos el 01/10/2026, ver DOC-01):
//                  160 en modules (admin 13 + auth 32 + eventos 1 + grupos 16
//                  + health 3 + legales 4 + medios 2 + postas 23 + social 38
//                  + world 28) + HEAD / = 161; + GET /openapi.json = 162.
//                  Rutas canónicas /auth/* (AUTH-01/02/05); /register y /login
//                  son alias de compat. Verify con código de 6 dígitos y TTL
//                  de 10 min (VERIFY_SECS = 600).
//                  Tablas = 30 exports pgTable en backend/src/schema.ts.
//                  Sin borradores ni voz (tablas de borradores eliminadas;
//                  sin endpoints de borradores ni de voz).
// DEFINES: METRICAS y METRICAS_SISTEMA (medido el 05/10/2026).

/** Símbolo exportado `Metrica`. */
export type Metrica = { valor: number; etiqueta: string; unidad?: string };
/** Símbolo exportado `METRICAS_SISTEMA`. */
export const METRICAS_SISTEMA: Record<string, Metrica> = {
	testsFrontend: { valor: 185, etiqueta: 'Tests frontend', unidad: '' },
	testsFrontendArchivos: { valor: 21, etiqueta: 'Archivos de test FE' },
	endpoints: { valor: 155, etiqueta: 'Endpoints' },
	tablas: { valor: 27, etiqueta: 'Tablas' },
	vistas: { valor: 0, etiqueta: 'Vistas' },
	funcionesDb: { valor: 0, etiqueta: 'Funciones DB' },
	triggersDb: { valor: 0, etiqueta: 'Triggers' },
	testsBackend: { valor: 534, etiqueta: 'Tests backend' }
};

/** Cifras verificadas en el repo el 05/10/2026 (ver DOC-01). Si cambian, se cambian acá. */
// Backend: 534 tests en 171 archivos (*.test.ts) en backend/tests; frontend: 52
// archivos *.test.ts en frontend/src. Conteo de rutas: 152 contratos
// registrados en backend/src/api/index.ts
// + HEAD / = 154 + GET /openapi.json = 155. Tablas: 27 exports pgTable
// en backend/src/schema.ts.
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
	fechaMedicion: '05/10/2026',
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
