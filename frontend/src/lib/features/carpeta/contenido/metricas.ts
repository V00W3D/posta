// TYPE: Declarative/Data
// ROLE: Cifras medidas del repo — única fuente para números en la carpeta.
// RESPONSIBILITY: Centralizar cada cifra con su fecha de medición. Nada de
//                  números hardcodeados repetidos en las secciones.
//                  Endpoints = registros únicos de ruta método+path en
//                  backend/src/modules/*/routes.ts + backend/src/config/http.ts
//                  (medidos el 30/09/2026 con awk sobre app.get/post/patch/
//                  put/delete, incluyendo multilínea):
//                  128 = 22 auth + 23 postas + 14 grupos + 28 social +
//                  18 mundo + 12 admin + 2 medios + 4 legales + 1 eventos +
//                  3 salud + 1 openapi; más HEAD / = 129 endpoints.
//                  El OpenAPI los cubre a todos (124 en RUTAS + /, /lista,
//                  /metricas y /openapi.json base).
//                  Tablas = 30 exports pgTable en backend/src/schema.ts.
//                  Sin borradores ni voz (tablas de borradores eliminadas
//                  en FUND-07; interacciones unificadas en FUND-08).
// DEFINES: METRICAS y METRICAS_SISTEMA (medido el 30/09/2026).

export type Metrica = { valor: number; etiqueta: string; unidad?: string };
export const METRICAS_SISTEMA: Record<string, Metrica> = {
	testsFrontend: { valor: 185, etiqueta: 'Tests frontend', unidad: '' },
	testsFrontendArchivos: { valor: 21, etiqueta: 'Archivos de test FE' },
	endpoints: { valor: 129, etiqueta: 'Endpoints' },
	tablas: { valor: 30, etiqueta: 'Tablas' },
	vistas: { valor: 0, etiqueta: 'Vistas' },
	funcionesDb: { valor: 0, etiqueta: 'Funciones DB' },
	triggersDb: { valor: 0, etiqueta: 'Triggers' },
	testsBackend: { valor: 66, etiqueta: 'Tests backend' }
};

/** Cifras verificadas en el repo el 30/09/2026. Si cambian, se cambian acá. */
// Backend: 66 archivos de test (*.test.ts) en backend/tests; frontend: 52
// archivos *.test.ts en frontend/src. Conteo de rutas: 128 registros
// únicos método+path en backend/src/modules/*/routes.ts + http.ts
// (incluye GET /openapi.json) + HEAD / = 129. Tablas: 30 exports pgTable
// en backend/src/schema.ts.
export const METRICAS = {
	fechaMedicion: '30/09/2026',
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
